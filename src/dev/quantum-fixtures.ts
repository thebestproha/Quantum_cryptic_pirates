import type {
  Circuit,
  MeasurementResult,
  QuantumState,
  SimulationRequest,
  SimulationResponse,
} from "../types";

if (!import.meta.env.DEV) {
  throw new Error(
    "Quantum development fixtures must never be imported by a production build.",
  );
}

export interface DevelopmentFixture<T> {
  readonly kind: "development-fixture";
  readonly label: string;
  readonly value: T;
}

export interface FixtureSimulatorAdapter {
  readonly kind: "development-fixture-adapter";
  simulate(request: SimulationRequest): DevelopmentFixture<SimulationResponse>;
}

function fixture<T>(label: string, value: T): DevelopmentFixture<T> {
  return Object.freeze({
    kind: "development-fixture",
    label: `DEVELOPMENT FIXTURE — NOT SIMULATED: ${label}`,
    value,
  });
}

const zero = { real: 0, imaginary: 0 } as const;
const one = { real: 1, imaginary: 0 } as const;
const inverseSqrtTwo = Math.SQRT1_2;
const halfAmplitude = { real: inverseSqrtTwo, imaginary: 0 } as const;
const negativeHalfAmplitude = { real: -inverseSqrtTwo, imaginary: 0 } as const;

const twoQubitZero: QuantumState = {
  qubitCount: 2,
  amplitudes: [one, zero, zero, zero],
};

const hadamardOnQubitZero: QuantumState = {
  qubitCount: 2,
  amplitudes: [halfAmplitude, halfAmplitude, zero, zero],
};

export const quantumStateFixtures = {
  zero: fixture<QuantumState>("single-qubit |0> state", {
    qubitCount: 1,
    amplitudes: [one, zero],
  }),
  one: fixture<QuantumState>("single-qubit |1> state", {
    qubitCount: 1,
    amplitudes: [zero, one],
  }),
  plus: fixture<QuantumState>("single-qubit |+> state", {
    qubitCount: 1,
    amplitudes: [halfAmplitude, halfAmplitude],
  }),
  minus: fixture<QuantumState>("single-qubit |-> state", {
    qubitCount: 1,
    amplitudes: [halfAmplitude, negativeHalfAmplitude],
  }),
  twoQubitZero: fixture("two-qubit |00> initial state", twoQubitZero),
  bell: fixture<QuantumState>("two-qubit Bell state", {
    qubitCount: 2,
    amplitudes: [halfAmplitude, zero, zero, halfAmplitude],
  }),
} as const;

export const exampleOneQubitCircuit = fixture<Circuit>("one-qubit Hadamard circuit", {
  qubitCount: 1,
  operations: [{ gate: { type: "H", qubit: 0 } }],
});

export const exampleTwoQubitCircuit = fixture<Circuit>(
  "Bell preparation: H(q0), then CNOT(control=q0, target=q1)",
  {
    qubitCount: 2,
    operations: [
      { gate: { type: "H", qubit: 0 } },
      { gate: { type: "CNOT", controlQubit: 0, targetQubit: 1 } },
    ],
  },
);

export const exampleSimulatorOutput = fixture<SimulationResponse>(
  "canned Bell preparation output; no circuit was executed",
  {
    ok: true,
    result: {
      state: quantumStateFixtures.bell.value,
      stepStates: [hadamardOnQubitZero, quantumStateFixtures.bell.value],
    },
  },
);

export const exampleMeasurementProbabilities = fixture<MeasurementResult>(
  "Bell-state measurement example",
  {
    shotCount: 100,
    counts: { "00": 50, "11": 50 },
    probabilities: { "00": 0.5, "11": 0.5 },
  },
);

export const fixtureSimulatorAdapter: FixtureSimulatorAdapter = Object.freeze({
  kind: "development-fixture-adapter",
  simulate: () => exampleSimulatorOutput,
});
