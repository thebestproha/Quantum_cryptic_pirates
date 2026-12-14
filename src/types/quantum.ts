export interface ComplexNumber {
  readonly real: number;
  readonly imaginary: number;
}

export interface QuantumState {
  readonly qubitCount: number;
  /** Amplitudes are indexed by the little-endian computational basis index. */
  readonly amplitudes: readonly ComplexNumber[];
}

export interface ComplexMatrix {
  readonly rows: number;
  readonly columns: number;
  /** Row-major storage; matrix-vector operations treat vectors as columns. */
  readonly entries: readonly (readonly ComplexNumber[])[];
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
  /** One state after each circuit operation, in circuit order. */
  readonly stepStates: readonly QuantumState[];
}

export interface SimulationRequest {
  readonly circuit: Circuit;
  /** Defaults to the all-zero computational basis state when omitted. */
  readonly initialState?: QuantumState;
}

export type SimulationErrorCode =
  "INVALID_STATE" | "INVALID_CIRCUIT" | "UNSUPPORTED_OPERATION" | "NUMERICAL_FAILURE";

export interface SimulationError {
  readonly code: SimulationErrorCode;
  readonly message: string;
  readonly operationIndex?: number;
}

export type SimulationResponse =
  | { readonly ok: true; readonly result: SimulationResult }
  | { readonly ok: false; readonly error: SimulationError };

export interface QuantumSimulator {
  simulate(request: SimulationRequest): SimulationResponse;
}

export interface MeasurementRequest {
  readonly state: QuantumState;
  readonly shots: number;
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

export interface BlochSphereInput {
  readonly qubitIndex: number;
  readonly coordinates: BlochCoordinates;
  readonly thetaRadians: number | null;
  readonly phiRadians: number | null;
}

export interface UnitaryMatrix extends ComplexMatrix {
  readonly qubitCount: number;
}

export interface DecompositionResult {
  readonly source: UnitaryMatrix;
  readonly operations: readonly QuantumGate[];
  readonly equivalentUpToGlobalPhase: boolean;
  readonly globalPhase: ComplexNumber | null;
}
