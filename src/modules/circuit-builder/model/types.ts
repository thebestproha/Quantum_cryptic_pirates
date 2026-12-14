import type {
  Circuit,
  CnotGate,
  FixedGateType,
  QuantumGate,
  RotationGate,
  RotationGateType,
  SingleQubitGate,
} from "../../../types";

export const MIN_QUBIT_COUNT = 1;
export const MAX_QUBIT_COUNT = 6;
export const DEFAULT_QUBIT_COUNT = 2;
export const DEFAULT_STEP_COUNT = 8;
export const DEFAULT_ROTATION_ANGLE_RADIANS = Math.PI / 2;

export const FIXED_GATE_TYPES: readonly FixedGateType[] = ["H", "X", "Y", "Z"];
export const ROTATION_GATE_TYPES: readonly RotationGateType[] = ["RX", "RY", "RZ"];

export type GatePaletteCategory = "fixed" | "rotation" | "two-qubit";

export interface GatePaletteDefinition {
  readonly type: QuantumGate["type"];
  readonly label: string;
  readonly shortName: string;
  readonly category: GatePaletteCategory;
  readonly description: string;
}

export const GATE_PALETTE_DEFINITIONS: readonly GatePaletteDefinition[] = [
  {
    type: "H",
    label: "Hadamard",
    shortName: "H",
    category: "fixed",
    description: "Creates an equal superposition on a single qubit.",
  },
  {
    type: "X",
    label: "Pauli-X",
    shortName: "X",
    category: "fixed",
    description: "Bit-flip gate (rotation by pi around the X axis).",
  },
  {
    type: "Y",
    label: "Pauli-Y",
    shortName: "Y",
    category: "fixed",
    description: "Combined bit and phase flip around the Y axis.",
  },
  {
    type: "Z",
    label: "Pauli-Z",
    shortName: "Z",
    category: "fixed",
    description: "Phase-flip gate (rotation by pi around the Z axis).",
  },
  {
    type: "CNOT",
    label: "Controlled-NOT",
    shortName: "CNOT",
    category: "two-qubit",
    description: "Flips the target qubit when the control qubit is |1>.",
  },
  {
    type: "RX",
    label: "Rotation X",
    shortName: "Rx",
    category: "rotation",
    description: "Parameterized single-qubit rotation around the X axis (radians).",
  },
  {
    type: "RY",
    label: "Rotation Y",
    shortName: "Ry",
    category: "rotation",
    description: "Parameterized single-qubit rotation around the Y axis (radians).",
  },
  {
    type: "RZ",
    label: "Rotation Z",
    shortName: "Rz",
    category: "rotation",
    description: "Parameterized single-qubit rotation around the Z axis (radians).",
  },
] as const;

export interface PlacedGate {
  readonly id: string;
  readonly step: number;
  readonly gate: QuantumGate;
}

export interface CircuitDocument {
  readonly qubitCount: number;
  readonly stepCount: number;
  readonly gates: readonly PlacedGate[];
}

export interface PendingCnotPlacement {
  readonly step: number;
  readonly controlQubit: number;
}

export interface ComposerState {
  readonly present: CircuitDocument;
  readonly past: readonly CircuitDocument[];
  readonly future: readonly CircuitDocument[];
  readonly baseline: CircuitDocument;
  readonly selectedGateId: string | null;
  readonly pendingCnot: PendingCnotPlacement | null;
  readonly nextGateOrdinal: number;
}

export type ValidationSeverity = "error" | "warning";

export type CircuitValidationIssueCode =
  | "INVALID_QUBIT_COUNT"
  | "INVALID_STEP_COUNT"
  | "QUBIT_OUT_OF_RANGE"
  | "CNOT_SAME_QUBIT"
  | "INVALID_ROTATION_ANGLE"
  | "STEP_OUT_OF_RANGE"
  | "STEP_WIRE_CONFLICT"
  | "EMPTY_CIRCUIT";

export interface CircuitValidationIssue {
  readonly code: CircuitValidationIssueCode;
  readonly severity: ValidationSeverity;
  readonly message: string;
  readonly gateId?: string;
  readonly operationIndex?: number;
}

export interface CircuitValidationResult {
  readonly isValid: boolean;
  readonly errors: readonly CircuitValidationIssue[];
  readonly warnings: readonly CircuitValidationIssue[];
}

export type AngleParseResult =
  | { readonly ok: true; readonly angleRadians: number }
  | { readonly ok: false; readonly error: string };

export function isSingleQubitFixedGate(gate: QuantumGate): gate is SingleQubitGate {
  return (
    gate.type === "H" || gate.type === "X" || gate.type === "Y" || gate.type === "Z"
  );
}

export function isRotationGate(gate: QuantumGate): gate is RotationGate {
  return gate.type === "RX" || gate.type === "RY" || gate.type === "RZ";
}

export function isCnotGate(gate: QuantumGate): gate is CnotGate {
  return gate.type === "CNOT";
}

export function getGateQubits(gate: QuantumGate): readonly number[] {
  if (isCnotGate(gate)) {
    return [gate.controlQubit, gate.targetQubit];
  }
  return [gate.qubit];
}

export function getGateSpanRange(gate: QuantumGate): {
  readonly minQubit: number;
  readonly maxQubit: number;
} {
  if (isCnotGate(gate)) {
    return {
      minQubit: Math.min(gate.controlQubit, gate.targetQubit),
      maxQubit: Math.max(gate.controlQubit, gate.targetQubit),
    };
  }
  return { minQubit: gate.qubit, maxQubit: gate.qubit };
}

export type ComposerInitialOptions = {
  readonly initialCircuit?: Circuit;
  readonly qubitCount?: number;
  readonly stepCount?: number;
};
