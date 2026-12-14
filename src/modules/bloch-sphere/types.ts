import type { BlochCoordinates, BlochSphereInput, QuantumState } from "../../types";

export interface BlochCameraAngles {
  readonly yawRadians: number;
  readonly pitchRadians: number;
}

export type BlochViewPreset = "perspective" | "xy-equator" | "xz-front" | "yz-side";

export interface BlochSubsystemInput {
  readonly bloch: BlochSphereInput;
  readonly qubitLabel?: string;
  readonly purity?: number | null;
  readonly isMixedOrEntangled?: boolean;
}

export interface BlochBeforeAfterState {
  readonly before: BlochSphereInput;
  readonly after: BlochSphereInput;
  readonly gateLabel?: string;
}

export type BlochReductionResolver = (
  state: QuantumState,
  qubitIndex: number,
) => BlochSphereInput;

export interface BlochSphereViewProps {
  readonly title?: string;
  readonly subtitle?: string;
  readonly state?: QuantumState | null;
  readonly resolveBlochInput?: BlochReductionResolver;
  readonly blochInput?: BlochSphereInput | null;
  readonly qubits?: readonly BlochSubsystemInput[];
  readonly selectedQubitIndex?: number;
  readonly onSelectQubit?: (qubitIndex: number) => void;
  readonly beforeAfter?: BlochBeforeAfterState | null;
  readonly showBeforeState?: boolean;
  readonly animateTransitions?: boolean;
  readonly initialPreset?: BlochViewPreset;
  readonly className?: string;
}

export type { BlochCoordinates, BlochSphereInput, QuantumState };
