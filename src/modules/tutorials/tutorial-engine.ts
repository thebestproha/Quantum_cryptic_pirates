import {
  applyCnotToBasisIndex,
  basisIndexFromBits,
  bitsFromBasisIndex,
  formatBasisBitstring,
} from "../../engine";
import type { Circuit, QuantumGate, QuantumSimulator, QuantumState } from "../../types";
import { TUTORIAL_CURRICULUM } from "./curriculum";
import type {
  FormattedBasisAmplitude,
  TutorialExercise,
  TutorialLesson,
  TutorialProgressState,
  TutorialSimulationViewState,
  TutorialStep,
  TutorialStepLocation,
  TutorialTopicId,
} from "./types";

export function getTutorialLesson(
  lessonId: TutorialTopicId,
): TutorialLesson | undefined {
  return TUTORIAL_CURRICULUM.find((lesson) => lesson.id === lessonId);
}

export function getTutorialStep(
  lessonId: TutorialTopicId,
  stepId: string,
): { readonly lesson: TutorialLesson; readonly step: TutorialStep } | undefined {
  const lesson = getTutorialLesson(lessonId);
  if (!lesson) {
    return undefined;
  }
  const step = lesson.steps.find((candidate) => candidate.id === stepId);
  if (!step) {
    return undefined;
  }
  return { lesson, step };
}

export function createInitialTutorialProgress(): TutorialProgressState {
  return {
    completedStepIds: {},
    answeredExercises: {},
  };
}

export function getTotalTutorialSteps(
  curriculum: readonly TutorialLesson[] = TUTORIAL_CURRICULUM,
): number {
  return curriculum.reduce((sum, lesson) => sum + lesson.steps.length, 0);
}

export function computeTutorialCompletion(
  progress: TutorialProgressState,
  curriculum: readonly TutorialLesson[] = TUTORIAL_CURRICULUM,
): {
  readonly completedCount: number;
  readonly totalCount: number;
  readonly percent: number;
} {
  const totalCount = getTotalTutorialSteps(curriculum);
  let completedCount = 0;
  for (const lesson of curriculum) {
    for (const step of lesson.steps) {
      if (progress.completedStepIds[step.id]) {
        completedCount += 1;
      }
    }
  }
  const percent =
    totalCount === 0 ? 0 : Math.round((completedCount / totalCount) * 100);
  return { completedCount, totalCount, percent };
}

export function getAdjacentStepLocation(
  location: TutorialStepLocation,
  direction: "next" | "prev",
  curriculum: readonly TutorialLesson[] = TUTORIAL_CURRICULUM,
): TutorialStepLocation | null {
  const currentLesson = curriculum[location.lessonIndex];
  if (!currentLesson) {
    return null;
  }

  if (direction === "next") {
    if (location.stepIndex + 1 < currentLesson.steps.length) {
      return { lessonIndex: location.lessonIndex, stepIndex: location.stepIndex + 1 };
    }
    if (location.lessonIndex + 1 < curriculum.length) {
      return { lessonIndex: location.lessonIndex + 1, stepIndex: 0 };
    }
    return null;
  }

  if (location.stepIndex > 0) {
    return { lessonIndex: location.lessonIndex, stepIndex: location.stepIndex - 1 };
  }
  if (location.lessonIndex > 0) {
    const prevLesson = curriculum[location.lessonIndex - 1];
    return {
      lessonIndex: location.lessonIndex - 1,
      stepIndex: Math.max(0, prevLesson.steps.length - 1),
    };
  }
  return null;
}

export function evaluateTutorialExercise(
  exercise: TutorialExercise,
  selectedOptionId: string,
): {
  readonly isCorrect: boolean;
  readonly feedback: string;
} {
  const isCorrect = selectedOptionId === exercise.correctOptionId;
  return {
    isCorrect,
    feedback: isCorrect ? exercise.explanation : exercise.hint,
  };
}

/**
 * Formats statevector amplitudes using the canonical little-endian basis ordering
 * from `src/engine/bit-order.ts` (`q(n-1)...q1q0`).
 */
export function formatStateAmplitudes(
  state: QuantumState,
): readonly FormattedBasisAmplitude[] {
  return state.amplitudes.map((amplitude, basisIndex) => {
    const bitstring = formatBasisBitstring(basisIndex, state.qubitCount);
    const probability =
      amplitude.real * amplitude.real + amplitude.imaginary * amplitude.imaginary;
    return {
      basisIndex,
      bitstring,
      ketLabel: `|${bitstring}>`,
      amplitude,
      probability,
    };
  });
}

/**
 * Executes a tutorial worked circuit ONLY when an injected `QuantumSimulator`
 * is available. Never substitutes mock or fallback quantum state calculations.
 */
export function runTutorialSimulation(
  simulator: QuantumSimulator | undefined,
  circuit: Circuit,
  initialState?: QuantumState,
): TutorialSimulationViewState {
  if (!simulator) {
    return { status: "unconnected" };
  }

  let response: ReturnType<QuantumSimulator["simulate"]>;

  try {
    response = simulator.simulate({ circuit, initialState });
  } catch (error) {
    return {
      status: "error",
      error: {
        code: "NUMERICAL_FAILURE",
        message:
          error instanceof Error
            ? error.message
            : "Simulator threw an unexpected error.",
      },
    };
  }

  if (!response.ok) {
    return { status: "error", error: response.error };
  }

  return {
    status: "ready",
    result: response.result,
    finalAmplitudes: formatStateAmplitudes(response.result.state),
    stepAmplitudes: response.result.stepStates.map((stepState) =>
      formatStateAmplitudes(stepState),
    ),
  };
}

/**
 * Demonstrates little-endian computational basis mapping and optional CNOT
 * action using `src/engine` canonical helpers directly.
 */
export function inspectLittleEndianBasis(bits: readonly number[]): {
  readonly basisIndex: number;
  readonly bitsInQubitOrder: readonly number[];
  readonly bitstring: string;
  readonly ketLabel: string;
  readonly cnotFlippedKetLabel: string | null;
} {
  const basisIndex = basisIndexFromBits(bits);
  const bitsInQubitOrder = bitsFromBasisIndex(basisIndex, bits.length);
  const bitstring = formatBasisBitstring(basisIndex, bits.length);
  const cnotFlippedKetLabel =
    bits.length >= 2
      ? `|${formatBasisBitstring(
          applyCnotToBasisIndex(basisIndex, 0, 1, bits.length),
          bits.length,
        )}>`
      : null;

  return {
    basisIndex,
    bitsInQubitOrder,
    bitstring,
    ketLabel: `|${bitstring}>`,
    cnotFlippedKetLabel,
  };
}

export function formatTutorialGateLabel(gate: QuantumGate): string {
  if (gate.type === "CNOT") {
    return `CNOT(c=q${gate.controlQubit}, t=q${gate.targetQubit})`;
  }
  if (gate.type === "RX" || gate.type === "RY" || gate.type === "RZ") {
    return `${gate.type}(${gate.angleRadians.toFixed(4)} rad) on q${gate.qubit}`;
  }
  return `${gate.type} on q${gate.qubit}`;
}
