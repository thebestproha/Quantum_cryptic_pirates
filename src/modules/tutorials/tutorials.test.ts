import { describe, expect, it, vi } from "vitest";
import { basisIndexFromBits, formatBasisBitstring } from "../../engine";
import type { QuantumSimulator, QuantumState } from "../../types";
import {
  TUTORIAL_CURRICULUM,
  computeTutorialCompletion,
  createInitialTutorialProgress,
  evaluateTutorialExercise,
  formatStateAmplitudes,
  getAdjacentStepLocation,
  getTotalTutorialSteps,
  inspectLittleEndianBasis,
  runTutorialSimulation,
} from "./index";

describe("tutorials curriculum and helpers", () => {
  it("provides a valid curriculum across all 5 core topics", () => {
    expect(TUTORIAL_CURRICULUM).toHaveLength(5);
    expect(getTotalTutorialSteps()).toBeGreaterThanOrEqual(10);

    for (const lesson of TUTORIAL_CURRICULUM) {
      expect(lesson.steps.length).toBeGreaterThan(0);
      for (const step of lesson.steps) {
        if (step.exercise) {
          const optionIds = step.exercise.options.map((opt) => opt.id);
          expect(optionIds).toContain(step.exercise.correctOptionId);
        }
        if (step.workedExample) {
          const { circuit } = step.workedExample;
          expect(circuit.qubitCount).toBeGreaterThanOrEqual(1);
          for (const { gate } of circuit.operations) {
            if (gate.type === "CNOT") {
              expect(gate.controlQubit).not.toBe(gate.targetQubit);
              expect(gate.controlQubit).toBeLessThan(circuit.qubitCount);
              expect(gate.targetQubit).toBeLessThan(circuit.qubitCount);
            } else {
              expect(gate.qubit).toBeGreaterThanOrEqual(0);
              expect(gate.qubit).toBeLessThan(circuit.qubitCount);
            }
          }
        }
      }
    }
  });

  it("navigates across steps and lesson boundaries accurately", () => {
    expect(
      getAdjacentStepLocation({ lessonIndex: 0, stepIndex: 0 }, "prev"),
    ).toBeNull();
    expect(getAdjacentStepLocation({ lessonIndex: 0, stepIndex: 0 }, "next")).toEqual({
      lessonIndex: 0,
      stepIndex: 1,
    });
    expect(getAdjacentStepLocation({ lessonIndex: 0, stepIndex: 1 }, "next")).toEqual({
      lessonIndex: 1,
      stepIndex: 0,
    });
    expect(getAdjacentStepLocation({ lessonIndex: 1, stepIndex: 0 }, "prev")).toEqual({
      lessonIndex: 0,
      stepIndex: 1,
    });

    const lastLessonIndex = TUTORIAL_CURRICULUM.length - 1;
    const lastStepIndex = TUTORIAL_CURRICULUM[lastLessonIndex].steps.length - 1;
    expect(
      getAdjacentStepLocation(
        { lessonIndex: lastLessonIndex, stepIndex: lastStepIndex },
        "next",
      ),
    ).toBeNull();
  });

  it("tracks completion progress and evaluates exercises", () => {
    const progress = createInitialTutorialProgress();
    expect(computeTutorialCompletion(progress)).toEqual({
      completedCount: 0,
      totalCount: getTotalTutorialSteps(),
      percent: 0,
    });

    const updated = {
      ...progress,
      completedStepIds: { [TUTORIAL_CURRICULUM[0].steps[0].id]: true },
    };
    expect(computeTutorialCompletion(updated).completedCount).toBe(1);

    const exercise = TUTORIAL_CURRICULUM[0].steps[0].exercise!;
    expect(evaluateTutorialExercise(exercise, exercise.correctOptionId).isCorrect).toBe(
      true,
    );
    expect(evaluateTutorialExercise(exercise, "wrong-id")).toEqual({
      isCorrect: false,
      feedback: exercise.hint,
    });
  });

  it("aligns strictly with shared little-endian bit-order helpers", () => {
    const inspected = inspectLittleEndianBasis([1, 0]);
    expect(inspected.basisIndex).toBe(basisIndexFromBits([1, 0]));
    expect(inspected.basisIndex).toBe(1);
    expect(inspected.bitstring).toBe(formatBasisBitstring(1, 2));
    expect(inspected.ketLabel).toBe("|01>");
    expect(inspected.cnotFlippedKetLabel).toBe("|11>");

    const twoQubitState: QuantumState = {
      qubitCount: 2,
      amplitudes: [
        { real: Math.SQRT1_2, imaginary: 0 },
        { real: 0, imaginary: 0 },
        { real: 0, imaginary: 0 },
        { real: Math.SQRT1_2, imaginary: 0 },
      ],
    };
    const formatted = formatStateAmplitudes(twoQubitState);
    expect(formatted.map((row) => row.ketLabel)).toEqual([
      "|00>",
      "|01>",
      "|10>",
      "|11>",
    ]);
    expect(formatted[0].probability).toBeCloseTo(0.5, 12);
    expect(formatted[3].probability).toBeCloseTo(0.5, 12);
  });

  it("reports unconnected state when no simulator is supplied and formats live simulator results when provided", () => {
    const circuit = TUTORIAL_CURRICULUM[3].steps[1].workedExample!.circuit;
    expect(runTutorialSimulation(undefined, circuit)).toEqual({
      status: "unconnected",
    });

    const invSqrt2 = Math.SQRT1_2;
    const stubSimulator: QuantumSimulator = {
      simulate: vi.fn().mockReturnValue({
        ok: true,
        result: {
          state: {
            qubitCount: 2,
            amplitudes: [
              { real: invSqrt2, imaginary: 0 },
              { real: 0, imaginary: 0 },
              { real: 0, imaginary: 0 },
              { real: invSqrt2, imaginary: 0 },
            ],
          },
          stepStates: [
            {
              qubitCount: 2,
              amplitudes: [
                { real: invSqrt2, imaginary: 0 },
                { real: invSqrt2, imaginary: 0 },
                { real: 0, imaginary: 0 },
                { real: 0, imaginary: 0 },
              ],
            },
            {
              qubitCount: 2,
              amplitudes: [
                { real: invSqrt2, imaginary: 0 },
                { real: 0, imaginary: 0 },
                { real: 0, imaginary: 0 },
                { real: invSqrt2, imaginary: 0 },
              ],
            },
          ],
        },
      }),
    };

    const simState = runTutorialSimulation(stubSimulator, circuit);
    expect(simState.status).toBe("ready");
    if (simState.status === "ready") {
      expect(simState.stepAmplitudes[0][1].ketLabel).toBe("|01>");
      expect(simState.stepAmplitudes[0][1].probability).toBeCloseTo(0.5, 12);
      expect(simState.finalAmplitudes[3].ketLabel).toBe("|11>");
      expect(simState.finalAmplitudes[3].probability).toBeCloseTo(0.5, 12);
    }

    const failingSimulator: QuantumSimulator = {
      simulate: () => ({
        ok: false,
        error: {
          code: "INVALID_CIRCUIT",
          message: "Out of range qubit index.",
          operationIndex: 0,
        },
      }),
    };
    expect(runTutorialSimulation(failingSimulator, circuit)).toEqual({
      status: "error",
      error: {
        code: "INVALID_CIRCUIT",
        message: "Out of range qubit index.",
        operationIndex: 0,
      },
    });
  });

  it("returns a structured error when the simulator throws", () => {
    const circuit = TUTORIAL_CURRICULUM[3].steps[1].workedExample!.circuit;
    const throwingSimulator: QuantumSimulator = {
      simulate: () => {
        throw new Error("Simulator unavailable");
      },
    };

    expect(runTutorialSimulation(throwingSimulator, circuit)).toEqual({
      status: "error",
      error: {
        code: "NUMERICAL_FAILURE",
        message: "Simulator unavailable",
      },
    });

    const nonErrorThrowingSimulator: QuantumSimulator = {
      simulate: () => {
        throw "unexpected";
      },
    };

    expect(runTutorialSimulation(nonErrorThrowingSimulator, circuit)).toEqual({
      status: "error",
      error: {
        code: "NUMERICAL_FAILURE",
        message: "Simulator threw an unexpected error.",
      },
    });
  });
});
