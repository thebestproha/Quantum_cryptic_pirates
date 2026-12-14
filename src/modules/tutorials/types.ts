import type {
  Circuit,
  ComplexNumber,
  QuantumGate,
  QuantumState,
  SimulationError,
  SimulationResult,
} from "../../types";

export type TutorialTopicId =
  | "qubits-and-basis"
  | "superposition-hadamard"
  | "pauli-and-rotations"
  | "little-endian-entanglement"
  | "euler-compilation";

export interface TutorialGateNote {
  readonly gate: QuantumGate;
  readonly role: string;
  readonly intuition: string;
}

export interface TutorialWorkedExample {
  readonly title: string;
  readonly circuit: Circuit;
  readonly initialState?: QuantumState;
  readonly gateNotes: readonly TutorialGateNote[];
  readonly mathematicalWalkthrough: readonly string[];
  readonly expectedFinalKetNote: string;
}

export interface TutorialExerciseOption {
  readonly id: string;
  readonly label: string;
}

export interface TutorialExercise {
  readonly id: string;
  readonly prompt: string;
  readonly kind: "multiple-choice" | "bitstring-order";
  readonly options: readonly TutorialExerciseOption[];
  readonly correctOptionId: string;
  readonly explanation: string;
  readonly hint: string;
}

export interface TutorialStep {
  readonly id: string;
  readonly title: string;
  readonly summary: string;
  readonly paragraphs: readonly string[];
  readonly keyTakeaway: string;
  readonly includesBitOrderExplorer?: boolean;
  readonly workedExample?: TutorialWorkedExample;
  readonly exercise?: TutorialExercise;
}

export interface TutorialLesson {
  readonly id: TutorialTopicId;
  readonly order: number;
  readonly title: string;
  readonly subtitle: string;
  readonly difficulty: "beginner" | "intermediate";
  readonly estimatedMinutes: number;
  readonly objectives: readonly string[];
  readonly steps: readonly TutorialStep[];
}

export interface TutorialExerciseAttempt {
  readonly selectedOptionId: string;
  readonly isCorrect: boolean;
}

export interface TutorialProgressState {
  readonly completedStepIds: Readonly<Record<string, boolean>>;
  readonly answeredExercises: Readonly<Record<string, TutorialExerciseAttempt>>;
}

export interface FormattedBasisAmplitude {
  readonly basisIndex: number;
  readonly bitstring: string;
  readonly ketLabel: string;
  readonly amplitude: ComplexNumber;
  readonly probability: number;
}

export type TutorialSimulationViewState =
  | { readonly status: "unconnected" }
  | { readonly status: "error"; readonly error: SimulationError }
  | {
      readonly status: "ready";
      readonly result: SimulationResult;
      readonly finalAmplitudes: readonly FormattedBasisAmplitude[];
      readonly stepAmplitudes: readonly (readonly FormattedBasisAmplitude[])[];
    };

export interface TutorialStepLocation {
  readonly lessonIndex: number;
  readonly stepIndex: number;
}
