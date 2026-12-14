import { formatBasisBitstring } from "../../engine";
import type {
  Circuit,
  ComplexNumber,
  MeasurementRequest,
  MeasurementResult,
  QuantumSimulator,
  QuantumState,
  SimulationError,
  SimulationResult,
} from "../../types";
import type {
  ChallengeVerificationResult,
  CircuitChallenge,
  ReasoningChallenge,
} from "./types";

function getThrownErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "An unexpected error was thrown.";
}

function createSimulationError(message: string): SimulationError {
  return {
    code: "NUMERICAL_FAILURE",
    message,
  };
}

function conjugate(c: ComplexNumber): ComplexNumber {
  return { real: c.real, imaginary: -c.imaginary };
}

function multiplyComplex(a: ComplexNumber, b: ComplexNumber): ComplexNumber {
  return {
    real: a.real * b.real - a.imaginary * b.imaginary,
    imaginary: a.real * b.imaginary + a.imaginary * b.real,
  };
}

function subtractComplex(a: ComplexNumber, b: ComplexNumber): ComplexNumber {
  return { real: a.real - b.real, imaginary: a.imaginary - b.imaginary };
}

function formatStateSummary(state: QuantumState): string {
  const nonZeroTerms: string[] = [];
  for (let i = 0; i < state.amplitudes.length; i += 1) {
    const amp = state.amplitudes[i];
    const prob = amp.real * amp.real + amp.imaginary * amp.imaginary;
    if (prob > 1e-6) {
      const ket = `|${formatBasisBitstring(i, state.qubitCount)}>`;
      nonZeroTerms.push(`${ket} (${(prob * 100).toFixed(1)}%)`);
    }
  }
  return nonZeroTerms.length > 0 ? nonZeroTerms.join(", ") : "no non-zero amplitudes";
}

/**
 * Compares two `QuantumState` vectors up to one unit-magnitude global phase.
 * Orientation: solves `actual ≈ globalPhase * expected`.
 */
export function compareQuantumStatesUpToGlobalPhase(
  expected: QuantumState,
  actual: QuantumState,
  tolerance: number,
): {
  readonly matches: boolean;
  readonly maxAmplitudeError: number;
  readonly fidelity: number;
  readonly globalPhase: ComplexNumber;
} {
  if (
    expected.qubitCount !== actual.qubitCount ||
    expected.amplitudes.length !== actual.amplitudes.length
  ) {
    return {
      matches: false,
      maxAmplitudeError: Number.POSITIVE_INFINITY,
      fidelity: 0,
      globalPhase: { real: 1, imaginary: 0 },
    };
  }

  let innerReal = 0;
  let innerImag = 0;
  for (let i = 0; i < expected.amplitudes.length; i += 1) {
    const prod = multiplyComplex(
      conjugate(expected.amplitudes[i]),
      actual.amplitudes[i],
    );
    innerReal += prod.real;
    innerImag += prod.imaginary;
  }

  const innerMag = Math.hypot(innerReal, innerImag);
  const fidelity = innerMag * innerMag;
  const globalPhase: ComplexNumber =
    innerMag > 0
      ? { real: innerReal / innerMag, imaginary: innerImag / innerMag }
      : { real: 1, imaginary: 0 };

  let maxAmplitudeError = 0;
  for (let i = 0; i < expected.amplitudes.length; i += 1) {
    const alignedExpected = multiplyComplex(globalPhase, expected.amplitudes[i]);
    const diff = subtractComplex(actual.amplitudes[i], alignedExpected);
    const err = Math.hypot(diff.real, diff.imaginary);
    if (err > maxAmplitudeError) {
      maxAmplitudeError = err;
    }
  }

  return {
    matches: maxAmplitudeError <= tolerance,
    maxAmplitudeError,
    fidelity,
    globalPhase,
  };
}

export function validateChallengeCircuitConstraints(
  challenge: CircuitChallenge,
  circuit: Circuit,
): { readonly valid: true } | { readonly valid: false; readonly reason: string } {
  if (circuit.qubitCount !== challenge.qubitCount) {
    return {
      valid: false,
      reason: `Expected a ${challenge.qubitCount}-qubit circuit, received ${circuit.qubitCount} qubits.`,
    };
  }

  if (
    challenge.minOperations !== undefined &&
    circuit.operations.length < challenge.minOperations
  ) {
    return {
      valid: false,
      reason: `Circuit must contain at least ${challenge.minOperations} gate(s); currently has ${circuit.operations.length}.`,
    };
  }

  if (
    challenge.maxOperations !== undefined &&
    circuit.operations.length > challenge.maxOperations
  ) {
    return {
      valid: false,
      reason: `Circuit exceeds the maximum of ${challenge.maxOperations} gate(s); currently has ${circuit.operations.length}.`,
    };
  }

  for (let i = 0; i < circuit.operations.length; i += 1) {
    const { gate } = circuit.operations[i];
    if (!challenge.allowedGateTypes.includes(gate.type)) {
      return {
        valid: false,
        reason: `Gate #${i + 1} (${gate.type}) is not allowed for this challenge. Allowed gates: ${challenge.allowedGateTypes.join(", ")}.`,
      };
    }

    if (gate.type === "CNOT") {
      if (
        gate.controlQubit < 0 ||
        gate.controlQubit >= circuit.qubitCount ||
        gate.targetQubit < 0 ||
        gate.targetQubit >= circuit.qubitCount
      ) {
        return {
          valid: false,
          reason: `CNOT at gate #${i + 1} targets an out-of-range qubit index.`,
        };
      }
      if (gate.controlQubit === gate.targetQubit) {
        return {
          valid: false,
          reason: `CNOT at gate #${i + 1} must use different control and target qubits.`,
        };
      }
    } else if (gate.qubit < 0 || gate.qubit >= circuit.qubitCount) {
      return {
        valid: false,
        reason: `Gate #${i + 1} (${gate.type}) targets out-of-range qubit q${gate.qubit}.`,
      };
    }
  }

  return { valid: true };
}

export function verifyReasoningChallenge(
  challenge: ReasoningChallenge,
  selectedOptionId: string,
  simulator?: QuantumSimulator,
): ChallengeVerificationResult {
  const isCorrect = selectedOptionId === challenge.correctOptionId;
  const details: string[] = [isCorrect ? challenge.explanation : challenge.hint];

  let simulatedResult: SimulationResult | undefined;

  if (challenge.referenceCircuit && simulator) {
    let simResponse: ReturnType<QuantumSimulator["simulate"]>;

    try {
      simResponse = simulator.simulate({
        circuit: challenge.referenceCircuit,
      });
    } catch (error) {
      const simulationError = createSimulationError(getThrownErrorMessage(error));

      return {
        status: "error",
        summary: "Simulator threw an error while verifying the reference circuit.",
        details: [...details, `${simulationError.code}: ${simulationError.message}`],
        simulationError,
      };
    }

    if (!simResponse.ok) {
      return {
        status: "error",
        summary: "Simulator check failed while verifying the reference circuit.",
        details: [
          ...details,
          `${simResponse.error.code}: ${simResponse.error.message}`,
        ],
        simulationError: simResponse.error,
      };
    }

    simulatedResult = simResponse.result;
    details.push(
      `Simulator reference state: ${formatStateSummary(simResponse.result.state)}.`,
    );
  }

  return {
    status: isCorrect ? "passed" : "failed",
    summary: isCorrect
      ? "Correct reasoning!"
      : "Not quite — review the hint and try again.",
    details,
    simulatedResult,
  };
}

export type MeasurementSampler = (request: MeasurementRequest) => MeasurementResult;

export function verifyCircuitChallenge(
  challenge: CircuitChallenge,
  circuit: Circuit,
  simulator?: QuantumSimulator,
  measureState?: MeasurementSampler,
): ChallengeVerificationResult {
  const constraintCheck = validateChallengeCircuitConstraints(challenge, circuit);

  if (!constraintCheck.valid) {
    return {
      status: "failed",
      summary: "Circuit constraints not met.",
      details: [constraintCheck.reason],
    };
  }

  if (!simulator) {
    return {
      status: "unconnected",
      summary: "QuantumSimulator is not connected.",
      details: [
        "Your circuit satisfies structural rules, but a live QuantumSimulator is required to execute and grade the final quantum state.",
      ],
    };
  }

  const details: string[] = [];
  let lastSimulatedResult: SimulationResult | undefined;
  let lastMeasurementResult: MeasurementResult | undefined;

  for (const testCase of challenge.testCases) {
    let response: ReturnType<QuantumSimulator["simulate"]>;

    try {
      response = simulator.simulate({
        circuit,
        initialState: testCase.initialState,
      });
    } catch (error) {
      const simulationError = createSimulationError(getThrownErrorMessage(error));

      return {
        status: "error",
        summary: `Simulator threw an error during "${testCase.label}".`,
        details: [...details, `${simulationError.code}: ${simulationError.message}`],
        simulationError,
      };
    }

    if (!response.ok) {
      return {
        status: "error",
        summary: `Simulation error during "${testCase.label}".`,
        details: [...details, `${response.error.code}: ${response.error.message}`],
        simulationError: response.error,
      };
    }

    lastSimulatedResult = response.result;

    const comparison = compareQuantumStatesUpToGlobalPhase(
      testCase.expectedState,
      response.result.state,
      challenge.tolerance,
    );

    if (!comparison.matches) {
      details.push(
        `Failed "${testCase.label}": expected ${formatStateSummary(testCase.expectedState)}, simulated ${formatStateSummary(response.result.state)} (max amplitude error ${comparison.maxAmplitudeError.toExponential(2)} > tolerance ${challenge.tolerance.toExponential(1)}).`,
      );

      return {
        status: "failed",
        summary: `Output state did not match target for "${testCase.label}".`,
        details,
        simulatedResult: response.result,
      };
    }

    details.push(
      `Passed "${testCase.label}": ${formatStateSummary(response.result.state)} (fidelity ${(comparison.fidelity * 100).toFixed(2)}%).`,
    );

    if (measureState) {
      let measurement: MeasurementResult;

      try {
        measurement = measureState({
          state: response.result.state,
          shots: 200,
        });
      } catch (error) {
        return {
          status: "error",
          summary: `Measurement sampling failed during "${testCase.label}".`,
          details: [...details, `Measurement error: ${getThrownErrorMessage(error)}`],
          simulatedResult: response.result,
        };
      }

      lastMeasurementResult = measurement;

      if (testCase.expectedMeasurementKeys) {
        const expectedKeys = new Set(testCase.expectedMeasurementKeys);
        const unexpectedObserved = Object.entries(measurement.counts)
          .filter(([key, count]) => count > 0 && !expectedKeys.has(key))
          .map(([key]) => key);

        if (unexpectedObserved.length > 0) {
          return {
            status: "failed",
            summary: "Measurement sampling produced unexpected basis outcomes.",
            details: [
              ...details,
              `Unexpected outcome key(s): ${unexpectedObserved.join(", ")}.`,
            ],
            simulatedResult: response.result,
            measurementResult: measurement,
          };
        }
      }
    }
  }

  details.push(challenge.explanation);

  return {
    status: "passed",
    summary: "Challenge passed and verified by QuantumSimulator!",
    details,
    simulatedResult: lastSimulatedResult,
    measurementResult: lastMeasurementResult,
  };
}
