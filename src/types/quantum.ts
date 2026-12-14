export interface ComplexNumber {
  readonly real: number;
  readonly imaginary: number;
}

export interface QuantumState {
  readonly qubitCount: number;
  /** Amplitudes are indexed by the little-endian computational basis index. */
  readonly amplitudes: readonly ComplexNumber[];
}

export type FixedGateType = "H" | "X" | "Y" | "Z";
export type RotationGateType = "RX" | "RY" | "RZ";

export interface SingleQubitGate {
  readonly type: FixedGateType;
  readonly qubit: number;
}

export interface RotationGate {
  readonly type: RotationGateType;
  readonly qubit: number;
  readonly angleRadians: number;
}

export interface CnotGate {
  readonly type: "CNOT";
  readonly controlQubit: number;
  readonly targetQubit: number;
}

export type QuantumGate = SingleQubitGate | RotationGate | CnotGate;

export interface CircuitOperation {
  readonly gate: QuantumGate;
}

export interface Circuit {
  readonly qubitCount: number;
  readonly operations: readonly CircuitOperation[];
}

export interface SimulationResult {
  readonly state: QuantumState;
  readonly stepStates: readonly QuantumState[];
}

export interface MeasurementResult {
  readonly shotCount: number;
  /** Keys use display order |q(n-1)...q0>; counts are non-negative integers. */
  readonly counts: Readonly<Record<string, number>>;
  readonly probabilities: Readonly<Record<string, number>>;
}

export interface BlochCoordinates {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export interface UnitaryMatrix {
  readonly qubitCount: number;
  /** Square matrix in row-major storage; statevectors are column vectors. */
  readonly entries: readonly (readonly ComplexNumber[])[];
}

export interface DecompositionResult {
  readonly source: UnitaryMatrix;
  readonly operations: readonly QuantumGate[];
  readonly equivalentUpToGlobalPhase: boolean;
  readonly globalPhase: ComplexNumber | null;
}
