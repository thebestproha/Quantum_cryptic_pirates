import { describe, expect, it, vi } from "vitest";
import { applyCnotToBasisIndex } from "../../engine";
import type {
  Circuit,
  ComplexNumber,
  QuantumSimulator,
  QuantumState,
} from "../../types";
import {
  CHALLENGE_CATALOG,
  compareQuantumStatesUpToGlobalPhase,
  validateChallengeCircuitConstraints,
  verifyCircuitChallenge,
  verifyReasoningChallenge,
  type MeasurementSampler,
} from "./index";

/**
 * Test-only statevector stub used solely inside unit tests to feed realistic
 * `SimulationResponse` objects into challenge grading logic.
 */
function createTestStubSimulator(): QuantumSimulator {
  return {
    simulate({ circuit, initialState }) {
      const dim = 2 ** circuit.qubitCount;
      let amps: ComplexNumber[] = initialState
        ? initialState.amplitudes.map((c) => ({ ...c }))
        : Array.from({ length: dim }, (_, idx) =>
            idx === 0 ? { real: 1, imaginary: 0 } : { real: 0, imaginary: 0 },
          );

      const stepStates: QuantumState[] = [];

      for (const { gate } of circuit.operations) {
        const next = amps.map(() => ({ real: 0, imaginary: 0 }));

        if (gate.type === "CNOT") {
          for (let idx = 0; idx < dim; idx += 1) {
            const targetIdx = applyCnotToBasisIndex(
              idx,
              gate.controlQubit,
              gate.targetQubit,
              circuit.qubitCount,
            );
            next[targetIdx] = { ...amps[idx] };
          }
        } else {
          const stride = 2 ** gate.qubit;
          const invSqrt2 = Math.SQRT1_2;
          for (let idx = 0; idx < dim; idx += 1) {
            if (Math.floor(idx / stride) % 2 !== 0) {
              continue;
            }
            const idx0 = idx;
            const idx1 = idx + stride;
            const a0 = amps[idx0];
            const a1 = amps[idx1];

            if (gate.type === "H") {
              next[idx0] = {
                real: (a0.real + a1.real) * invSqrt2,
                imaginary: (a0.imaginary + a1.imaginary) * invSqrt2,
              };
              next[idx1] = {
                real: (a0.real - a1.real) * invSqrt2,
                imaginary: (a0.imaginary - a1.imaginary) * invSqrt2,
              };
            } else if (gate.type === "X") {
              next[idx0] = { ...a1 };
              next[idx1] = { ...a0 };
            } else if (gate.type === "Z") {
              next[idx0] = { ...a0 };
              next[idx1] = { real: -a1.real, imaginary: -a1.imaginary };
            } else {
              return {
                ok: false,
                error: {
                  code: "UNSUPPORTED_OPERATION",
                  message: `Unsupported test gate ${gate.type}`,
                },
              };
            }
          }
        }

        amps = next;
        stepStates.push({ qubitCount: circuit.qubitCount, amplitudes: amps });
      }

      return {
        ok: true,
        result: {
          state: { qubitCount: circuit.qubitCount, amplitudes: amps },
          stepStates,
        },
      };
    },
  };
}

describe("challenges catalog and verification", () => {
  it("covers all five required challenge categories", () => {
    const categories = new Set(CHALLENGE_CATALOG.map((c) => c.category));
    expect(categories).toEqual(
      new Set([
        "predict-outcome",
        "gate-identification",
        "build-state",
        "bell-state",
        "circuit-construction",
      ]),
    );
  });

  it("verifies predict-outcome and gate-identification reasoning challenges", () => {
    const sim = createTestStubSimulator();
    const predictChallenge = CHALLENGE_CATALOG.find(
      (c) => c.id === "predict-hz-h-outcome",
    );
    expect(predictChallenge?.kind).toBe("reasoning");
    if (predictChallenge?.kind === "reasoning") {
      const wrong = verifyReasoningChallenge(predictChallenge, "b", sim);
      expect(wrong.status).toBe("failed");

      const right = verifyReasoningChallenge(predictChallenge, "a", sim);
      expect(right.status).toBe("passed");
      expect(right.simulatedResult?.state.amplitudes[1].real).toBeCloseTo(1, 12);
    }

    const idChallenge = CHALLENGE_CATALOG.find((c) => c.id === "identify-pauli-z");
    expect(idChallenge?.kind).toBe("reasoning");
    if (idChallenge?.kind === "reasoning") {
      expect(verifyReasoningChallenge(idChallenge, "x").status).toBe("failed");
      expect(verifyReasoningChallenge(idChallenge, "z").status).toBe("passed");
    }
  });

  it("enforces little-endian conventions in build-state challenges", () => {
    const sim = createTestStubSimulator();
    const ket01Challenge = CHALLENGE_CATALOG.find(
      (c) => c.id === "build-target-01-little-endian",
    );
    expect(ket01Challenge?.kind).toBe("circuit");
    if (ket01Challenge?.kind === "circuit") {
      // X(q1) prepares |10>, NOT |01>
      const wrongQubitRes = verifyCircuitChallenge(
        ket01Challenge,
        { qubitCount: 2, operations: [{ gate: { type: "X", qubit: 1 } }] },
        sim,
      );
      expect(wrongQubitRes.status).toBe("failed");

      // X(q0) prepares |01>
      const rightRes = verifyCircuitChallenge(
        ket01Challenge,
        { qubitCount: 2, operations: [{ gate: { type: "X", qubit: 0 } }] },
        sim,
      );
      expect(rightRes.status).toBe("passed");
    }
  });

  it("verifies Bell-state challenges with QuantumSimulator and optional MeasurementSampler", () => {
    const sim = createTestStubSimulator();
    const phiPlusChallenge = CHALLENGE_CATALOG.find((c) => c.id === "bell-phi-plus");
    const psiPlusChallenge = CHALLENGE_CATALOG.find((c) => c.id === "bell-psi-plus");
    expect(phiPlusChallenge?.kind).toBe("circuit");
    expect(psiPlusChallenge?.kind).toBe("circuit");

    const bellSampler: MeasurementSampler = vi.fn().mockReturnValue({
      shotCount: 200,
      counts: { "00": 102, "11": 98 },
      probabilities: { "00": 0.51, "11": 0.49 },
    });

    if (phiPlusChallenge?.kind === "circuit") {
      const phiCircuit: Circuit = {
        qubitCount: 2,
        operations: [
          { gate: { type: "H", qubit: 0 } },
          { gate: { type: "CNOT", controlQubit: 0, targetQubit: 1 } },
        ],
      };
      const res = verifyCircuitChallenge(
        phiPlusChallenge,
        phiCircuit,
        sim,
        bellSampler,
      );
      expect(res.status).toBe("passed");
      expect(res.measurementResult?.counts).toEqual({ "00": 102, "11": 98 });

      // Unexpected outcome key in measurement sampler causes failure
      const badSampler: MeasurementSampler = () => ({
        shotCount: 200,
        counts: { "00": 100, "01": 100 },
        probabilities: { "00": 0.5, "01": 0.5 },
      });
      const badRes = verifyCircuitChallenge(
        phiPlusChallenge,
        phiCircuit,
        sim,
        badSampler,
      );
      expect(badRes.status).toBe("failed");
    }

    if (psiPlusChallenge?.kind === "circuit") {
      const psiCircuit: Circuit = {
        qubitCount: 2,
        operations: [
          { gate: { type: "H", qubit: 0 } },
          { gate: { type: "CNOT", controlQubit: 0, targetQubit: 1 } },
          { gate: { type: "X", qubit: 1 } },
        ],
      };
      const res = verifyCircuitChallenge(psiPlusChallenge, psiCircuit, sim);
      expect(res.status).toBe("passed");
    }
  });

  it("returns a structured error when a reasoning reference simulator throws", () => {
    const challenge = CHALLENGE_CATALOG.find((c) => c.id === "predict-hz-h-outcome");
    expect(challenge?.kind).toBe("reasoning");

    if (challenge?.kind === "reasoning") {
      const throwingSimulator: QuantumSimulator = {
        simulate: () => {
          throw new Error("Reference simulation failed");
        },
      };

      const result = verifyReasoningChallenge(
        challenge,
        challenge.correctOptionId,
        throwingSimulator,
      );

      expect(result.status).toBe("error");
      expect(result.simulationError?.code).toBe("NUMERICAL_FAILURE");
      expect(result.simulationError?.message).toBe("Reference simulation failed");
    }
  });

  it("returns a structured error when a circuit simulator throws", () => {
    const challenge = CHALLENGE_CATALOG.find((c) => c.id === "bell-phi-plus");
    expect(challenge?.kind).toBe("circuit");

    if (challenge?.kind === "circuit") {
      const bellCircuit: Circuit = {
        qubitCount: 2,
        operations: [
          { gate: { type: "H", qubit: 0 } },
          { gate: { type: "CNOT", controlQubit: 0, targetQubit: 1 } },
        ],
      };
      const throwingSimulator: QuantumSimulator = {
        simulate: () => {
          throw new Error("Circuit simulation failed");
        },
      };

      const result = verifyCircuitChallenge(challenge, bellCircuit, throwingSimulator);

      expect(result.status).toBe("error");
      expect(result.simulationError?.code).toBe("NUMERICAL_FAILURE");
      expect(result.simulationError?.message).toBe("Circuit simulation failed");

      const nonErrorThrowingSimulator: QuantumSimulator = {
        simulate: () => {
          throw "unexpected";
        },
      };
      const nonErrorResult = verifyCircuitChallenge(
        challenge,
        bellCircuit,
        nonErrorThrowingSimulator,
      );
      expect(nonErrorResult.status).toBe("error");
      expect(nonErrorResult.simulationError?.message).toBe(
        "An unexpected error was thrown.",
      );
    }
  });

  it("preserves a successful simulated result when measurement sampling throws", () => {
    const challenge = CHALLENGE_CATALOG.find((c) => c.id === "bell-phi-plus");
    expect(challenge?.kind).toBe("circuit");

    if (challenge?.kind === "circuit") {
      const bellCircuit: Circuit = {
        qubitCount: 2,
        operations: [
          { gate: { type: "H", qubit: 0 } },
          { gate: { type: "CNOT", controlQubit: 0, targetQubit: 1 } },
        ],
      };
      const throwingSampler: MeasurementSampler = () => {
        throw new Error("Measurement sampling failed");
      };

      const result = verifyCircuitChallenge(
        challenge,
        bellCircuit,
        createTestStubSimulator(),
        throwingSampler,
      );

      expect(result.status).toBe("error");
      expect(result.summary).toContain("Measurement sampling failed");
      expect(result.simulatedResult?.state).toBeDefined();
      expect(result.simulatedResult?.state.qubitCount).toBe(2);
      expect(result.measurementResult).toBeUndefined();
    }
  });

  it("verifies circuit-construction challenges across multiple input states and gate constraints", () => {
    const sim = createTestStubSimulator();
    const constructX = CHALLENGE_CATALOG.find((c) => c.id === "construct-x-via-hz");
    expect(constructX?.kind).toBe("circuit");
    if (constructX?.kind === "circuit") {
      // Disallowed X gate
      const disallowedCheck = validateChallengeCircuitConstraints(constructX, {
        qubitCount: 1,
        operations: [{ gate: { type: "X", qubit: 0 } }],
      });
      expect(disallowedCheck.valid).toBe(false);

      // Valid H -> Z -> H construction passes both |0> -> |1> and |1> -> |0>
      const validHZH: Circuit = {
        qubitCount: 1,
        operations: [
          { gate: { type: "H", qubit: 0 } },
          { gate: { type: "Z", qubit: 0 } },
          { gate: { type: "H", qubit: 0 } },
        ],
      };
      const passRes = verifyCircuitChallenge(constructX, validHZH, sim);
      expect(passRes.status).toBe("passed");
      expect(passRes.details.some((d) => d.includes("Input |0> -> |1>"))).toBe(true);
      expect(passRes.details.some((d) => d.includes("Input |1> -> |0>"))).toBe(true);
    }
  });

  it("handles unconnected and erroring simulators honestly and compares states up to global phase", () => {
    const challenge = CHALLENGE_CATALOG.find((c) => c.id === "bell-phi-plus");
    expect(challenge?.kind).toBe("circuit");
    if (challenge?.kind === "circuit") {
      const circuit: Circuit = {
        qubitCount: 2,
        operations: [
          { gate: { type: "H", qubit: 0 } },
          { gate: { type: "CNOT", controlQubit: 0, targetQubit: 1 } },
        ],
      };

      expect(verifyCircuitChallenge(challenge, circuit, undefined).status).toBe(
        "unconnected",
      );

      const errorSim: QuantumSimulator = {
        simulate: () => ({
          ok: false,
          error: {
            code: "INVALID_STATE",
            message: "State is not normalized.",
          },
        }),
      };
      const errorRes = verifyCircuitChallenge(challenge, circuit, errorSim);
      expect(errorRes.status).toBe("error");
      expect(errorRes.simulationError?.code).toBe("INVALID_STATE");
    }

    const expected: QuantumState = {
      qubitCount: 1,
      amplitudes: [
        { real: Math.SQRT1_2, imaginary: 0 },
        { real: -Math.SQRT1_2, imaginary: 0 },
      ],
    };
    const phasedActual: QuantumState = {
      qubitCount: 1,
      amplitudes: [
        { real: 0, imaginary: Math.SQRT1_2 },
        { real: 0, imaginary: -Math.SQRT1_2 },
      ],
    };
    const comparison = compareQuantumStatesUpToGlobalPhase(
      expected,
      phasedActual,
      1e-9,
    );
    expect(comparison.matches).toBe(true);
    expect(comparison.fidelity).toBeCloseTo(1, 12);
    expect(comparison.globalPhase.imaginary).toBeCloseTo(1, 12);
  });
});
