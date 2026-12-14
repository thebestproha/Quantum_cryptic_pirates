import type {
  BlochSphereInput,
  Circuit,
  ComplexNumber,
  MeasurementRequest,
  MeasurementResult,
  QuantumGate,
  QuantumSimulator,
  QuantumState,
} from "../../types";

export type FoundationsTopicId =
  "qubits" | "superposition-measurement" | "phase" | "gates" | "bloch";

export interface FoundationsEngineBridge {
  readonly simulator?: QuantumSimulator;
  readonly measure?: (request: MeasurementRequest) => MeasurementResult;
  readonly resolveBlochInput?: (
    state: QuantumState,
    qubitIndex: number,
  ) => BlochSphereInput;
}

export interface FoundationsLessonSpec {
  readonly id: FoundationsTopicId;
  readonly title: string;
  readonly subtitle: string;
  readonly summary: string;
  readonly circuit?: Circuit;
  readonly takeaways: readonly string[];
}

export interface FoundationsViewProps {
  readonly engine?: FoundationsEngineBridge;
  readonly initialTopic?: FoundationsTopicId;
  readonly referenceStates?: Readonly<Record<string, QuantumState>>;
  readonly className?: string;
}

export type { ComplexNumber, QuantumGate, QuantumState };
