import { useMemo, useState } from "react";
import { Info } from "lucide-react";
import {
  Button,
  Panel,
  StatusIndicator,
  Tabs,
  Tooltip,
  type TabItem,
} from "../../components/ui";
import type { ComplexNumber, QuantumSimulator } from "../../types";
import { TUTORIAL_CURRICULUM } from "./curriculum";
import {
  computeTutorialCompletion,
  createInitialTutorialProgress,
  evaluateTutorialExercise,
  formatTutorialGateLabel,
  getAdjacentStepLocation,
  inspectLittleEndianBasis,
  runTutorialSimulation,
} from "./tutorial-engine";
import type {
  FormattedBasisAmplitude,
  TutorialProgressState,
  TutorialStepLocation,
  TutorialTopicId,
} from "./types";
import "./tutorials-workspace.css";

export interface TutorialsWorkspaceProps {
  readonly simulator?: QuantumSimulator;
  readonly initialTopicId?: TutorialTopicId;
  readonly onStepCompleted?: (stepId: string) => void;
}

function formatAmp(c: ComplexNumber): string {
  const r = Math.abs(c.real) < 1e-12 ? 0 : c.real;
  const im = Math.abs(c.imaginary) < 1e-12 ? 0 : c.imaginary;
  const rStr = Number(r.toFixed(4)).toString();
  const iStr = Number(Math.abs(im).toFixed(4)).toString();
  if (im === 0) {
    return rStr;
  }
  if (r === 0) {
    return im < 0 ? `-${iStr}i` : `${iStr}i`;
  }
  return im < 0 ? `${rStr} - ${iStr}i` : `${rStr} + ${iStr}i`;
}

function LittleEndianExplorer() {
  const [bits, setBits] = useState<[number, number]>([1, 0]);
  const info = useMemo(() => inspectLittleEndianBasis(bits), [bits]);

  function toggleQubit(qubitIndex: 0 | 1) {
    setBits((prev) => {
      const next: [number, number] = [prev[0], prev[1]];
      next[qubitIndex] = prev[qubitIndex] === 0 ? 1 : 0;
      return next;
    });
  }

  return (
    <div aria-label="Little-endian basis explorer" className="tutorials-explorer">
      <p className="tutorials-kicker">
        Interactive Engine Helper · src/engine/bit-order.ts
      </p>
      <div className="tutorials-explorer-controls">
        <Button
          aria-pressed={bits[1] === 1}
          onClick={() => toggleQubit(1)}
          size="small"
          variant="secondary"
        >
          q1 (MSB): {bits[1]}
        </Button>
        <Button
          aria-pressed={bits[0] === 1}
          onClick={() => toggleQubit(0)}
          size="small"
          variant="secondary"
        >
          q0 (LSB): {bits[0]}
        </Button>
      </div>
      <div className="tutorials-explorer-readout">
        <div className="tutorials-readout-card">
          <span>Basis Index</span>
          <strong>{info.basisIndex}</strong>
        </div>
        <div className="tutorials-readout-card">
          <span>Displayed Ket |q1 q0&gt;</span>
          <strong>{info.ketLabel}</strong>
        </div>
        <div className="tutorials-readout-card">
          <span>After CNOT(c=q0, t=q1)</span>
          <strong>{info.cnotFlippedKetLabel}</strong>
        </div>
      </div>
    </div>
  );
}

function AmplitudeRows({
  amplitudes,
}: {
  readonly amplitudes: readonly FormattedBasisAmplitude[];
}) {
  return (
    <div className="tutorials-amp-table">
      {amplitudes.map((entry) => (
        <div className="tutorials-amp-row" key={entry.basisIndex}>
          <strong>{entry.ketLabel}</strong>
          <span>{formatAmp(entry.amplitude)}</span>
          <span>{(entry.probability * 100).toFixed(1)}%</span>
        </div>
      ))}
    </div>
  );
}

export function TutorialsWorkspace({
  simulator,
  initialTopicId = "qubits-and-basis",
  onStepCompleted,
}: TutorialsWorkspaceProps) {
  const initialLessonIdx = Math.max(
    0,
    TUTORIAL_CURRICULUM.findIndex((lesson) => lesson.id === initialTopicId),
  );
  const [location, setLocation] = useState<TutorialStepLocation>({
    lessonIndex: initialLessonIdx,
    stepIndex: 0,
  });
  const [progress, setProgress] = useState<TutorialProgressState>(() =>
    createInitialTutorialProgress(),
  );
  const [selectedSimStepIdx, setSelectedSimStepIdx] = useState<number>(0);

  const activeLesson =
    TUTORIAL_CURRICULUM[location.lessonIndex] ?? TUTORIAL_CURRICULUM[0];
  const activeStep = activeLesson.steps[location.stepIndex] ?? activeLesson.steps[0];

  const completion = useMemo(() => computeTutorialCompletion(progress), [progress]);
  const prevLocation = getAdjacentStepLocation(location, "prev");
  const nextLocation = getAdjacentStepLocation(location, "next");

  const simulationState = useMemo(() => {
    if (!activeStep.workedExample) {
      return null;
    }
    return runTutorialSimulation(
      simulator,
      activeStep.workedExample.circuit,
      activeStep.workedExample.initialState,
    );
  }, [activeStep.workedExample, simulator]);

  function navigateTo(nextLoc: TutorialStepLocation) {
    setLocation(nextLoc);
    setSelectedSimStepIdx(0);
  }

  function handleMarkStepComplete() {
    setProgress((prev) => ({
      ...prev,
      completedStepIds: {
        ...prev.completedStepIds,
        [activeStep.id]: !prev.completedStepIds[activeStep.id],
      },
    }));
    if (!progress.completedStepIds[activeStep.id]) {
      onStepCompleted?.(activeStep.id);
    }
  }

  function handleSelectOption(optionId: string) {
    if (!activeStep.exercise) {
      return;
    }
    const evaluation = evaluateTutorialExercise(activeStep.exercise, optionId);
    setProgress((prev) => ({
      completedStepIds: evaluation.isCorrect
        ? { ...prev.completedStepIds, [activeStep.id]: true }
        : prev.completedStepIds,
      answeredExercises: {
        ...prev.answeredExercises,
        [activeStep.exercise!.id]: {
          selectedOptionId: optionId,
          isCorrect: evaluation.isCorrect,
        },
      },
    }));
    if (evaluation.isCorrect) {
      onStepCompleted?.(activeStep.id);
    }
  }

  const exerciseAttempt = activeStep.exercise
    ? progress.answeredExercises[activeStep.exercise.id]
    : undefined;
  const exerciseEvaluation =
    activeStep.exercise && exerciseAttempt
      ? evaluateTutorialExercise(activeStep.exercise, exerciseAttempt.selectedOptionId)
      : null;

  const isCurrentStepCompleted = Boolean(progress.completedStepIds[activeStep.id]);

  return (
    <div className="tutorials-workspace">
      <div className="tutorials-layout">
        <Panel aria-labelledby="tutorials-nav-heading" className="tutorials-panel">
          <div className="tutorials-progress-header">
            <p className="tutorials-kicker">Guided Curriculum</p>
            <h2 className="tutorials-title" id="tutorials-nav-heading">
              Quantum Tutorials
            </h2>
            <p className="tutorials-subtitle">
              {completion.completedCount} of {completion.totalCount} steps completed (
              {completion.percent}%)
            </p>
            <div
              aria-label="Tutorial completion progress"
              aria-valuemax={100}
              aria-valuemin={0}
              aria-valuenow={completion.percent}
              className="tutorials-progress-bar"
              role="progressbar"
            >
              <div
                className="tutorials-progress-fill"
                style={{ width: `${completion.percent}%` }}
              />
            </div>
          </div>

          <ul aria-label="Tutorial lessons" className="tutorials-lesson-list">
            {TUTORIAL_CURRICULUM.map((lesson, lessonIndex) => {
              const active = lessonIndex === location.lessonIndex;
              const doneInLesson = lesson.steps.filter(
                (s) => progress.completedStepIds[s.id],
              ).length;
              return (
                <li key={lesson.id}>
                  <button
                    aria-current={active ? "true" : undefined}
                    className={`tutorials-lesson-btn${active ? " is-active" : ""}`}
                    onClick={() => navigateTo({ lessonIndex, stepIndex: 0 })}
                    type="button"
                  >
                    <span className="tutorials-lesson-btn-meta">
                      <span>Lesson 0{lesson.order}</span>
                      <span>
                        {doneInLesson}/{lesson.steps.length} done
                      </span>
                    </span>
                    <span className="tutorials-lesson-btn-title">{lesson.title}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </Panel>

        <Panel aria-labelledby="tutorials-lesson-heading" className="tutorials-panel">
          <div className="tutorials-step-header">
            <div>
              <p className="tutorials-kicker">
                Lesson {activeLesson.order} · Step {location.stepIndex + 1} of{" "}
                {activeLesson.steps.length}
              </p>
              <h2 className="tutorials-title" id="tutorials-lesson-heading">
                {activeLesson.title}
              </h2>
              <p className="tutorials-subtitle">{activeLesson.subtitle}</p>
            </div>
            <div className="tutorials-meta-badges">
              <span className="tutorials-badge">{activeLesson.difficulty}</span>
              <span className="tutorials-badge">
                {activeLesson.estimatedMinutes} min
              </span>
            </div>
          </div>

          <div className="tutorials-objectives">
            <p className="tutorials-kicker">Learning Objectives</p>
            <ul>
              {activeLesson.objectives.map((objective) => (
                <li key={objective}>{objective}</li>
              ))}
            </ul>
          </div>

          <div aria-label="Lesson steps" className="tutorials-step-pills" role="group">
            {activeLesson.steps.map((step, idx) => {
              const isActive = idx === location.stepIndex;
              const isDone = Boolean(progress.completedStepIds[step.id]);
              return (
                <Button
                  aria-pressed={isActive}
                  className={`tutorials-step-pill${isActive ? " is-active" : ""}`}
                  key={step.id}
                  onClick={() =>
                    navigateTo({ lessonIndex: location.lessonIndex, stepIndex: idx })
                  }
                  size="small"
                  variant="secondary"
                >
                  {idx + 1}. {step.title}
                  {isDone ? " ✓" : ""}
                </Button>
              );
            })}
          </div>

          <div className="tutorials-step-body">
            <h3 className="tutorials-step-heading">{activeStep.title}</h3>
            <p className="tutorials-step-summary">{activeStep.summary}</p>
            <div className="tutorials-paragraphs">
              {activeStep.paragraphs.map((paragraph) => (
                <p key={paragraph}>{paragraph}</p>
              ))}
            </div>
            <div className="tutorials-takeaway">
              <strong>Key takeaway:</strong> {activeStep.keyTakeaway}
            </div>
          </div>

          {activeStep.includesBitOrderExplorer && <LittleEndianExplorer />}

          {activeStep.workedExample && (
            <div className="tutorials-worked-card">
              <h4 className="tutorials-worked-title">
                Worked Example: {activeStep.workedExample.title}
              </h4>

              {(() => {
                const example = activeStep.workedExample!;
                const tabs: readonly TabItem[] = [
                  {
                    id: "circuit-gates",
                    label: "Circuit Gates",
                    content: (
                      <div>
                        <ul className="tutorials-gate-list">
                          {example.gateNotes.map((note, idx) => (
                            <li className="tutorials-gate-item" key={idx}>
                              <strong>
                                {idx + 1}. {formatTutorialGateLabel(note.gate)}
                              </strong>
                              <span>
                                {note.role} — {note.intuition}
                              </span>
                            </li>
                          ))}
                        </ul>
                        <p className="tutorials-sim-note">
                          {example.expectedFinalKetNote}
                        </p>
                      </div>
                    ),
                  },
                  {
                    id: "walkthrough",
                    label: "Math Walkthrough",
                    content: (
                      <ol className="tutorials-walkthrough-list">
                        {example.mathematicalWalkthrough.map((line) => (
                          <li key={line}>{line}</li>
                        ))}
                      </ol>
                    ),
                  },
                ];
                return (
                  <Tabs
                    ariaLabel="Worked example details"
                    defaultTabId="circuit-gates"
                    tabs={tabs}
                  />
                );
              })()}

              <div className="tutorials-sim-box">
                <div className="tutorials-sim-header">
                  {simulationState?.status === "ready" ? (
                    <StatusIndicator label="SIMULATED VIA ENGINE" status="ready" />
                  ) : simulationState?.status === "error" ? (
                    <StatusIndicator label="SIMULATION ERROR" status="error" />
                  ) : (
                    <StatusIndicator label="SIMULATOR NOT CONNECTED" status="planned" />
                  )}
                  <Tooltip content="Live statevectors come exclusively from an injected QuantumSimulator implementing src/types.">
                    <Info aria-label="Simulation boundary info" size={13} />
                  </Tooltip>
                </div>

                {simulationState?.status === "unconnected" && (
                  <p className="tutorials-sim-note">
                    No <code>QuantumSimulator</code> is connected in this view yet.
                    Worked circuit explanations above are static conceptual guides; live
                    amplitudes are withheld until the shared simulator is attached.
                  </p>
                )}

                {simulationState?.status === "error" && (
                  <p className="tutorials-sim-note" role="alert">
                    {simulationState.error.code}: {simulationState.error.message}
                  </p>
                )}

                {simulationState?.status === "ready" && (
                  <div>
                    {simulationState.stepAmplitudes.length > 0 && (
                      <div
                        aria-label="Simulated circuit step selector"
                        className="tutorials-step-pills"
                      >
                        {simulationState.stepAmplitudes.map((_, idx) => {
                          const selected =
                            Math.min(
                              selectedSimStepIdx,
                              simulationState.stepAmplitudes.length - 1,
                            ) === idx;
                          return (
                            <Button
                              aria-pressed={selected}
                              className={`tutorials-step-pill${selected ? " is-active" : ""}`}
                              key={idx}
                              onClick={() => setSelectedSimStepIdx(idx)}
                              size="small"
                              variant="secondary"
                            >
                              After gate {idx + 1}
                            </Button>
                          );
                        })}
                      </div>
                    )}
                    <AmplitudeRows
                      amplitudes={
                        simulationState.stepAmplitudes[
                          Math.min(
                            selectedSimStepIdx,
                            Math.max(0, simulationState.stepAmplitudes.length - 1),
                          )
                        ] ?? simulationState.finalAmplitudes
                      }
                    />
                  </div>
                )}
              </div>
            </div>
          )}

          {activeStep.exercise && (
            <div className="tutorials-exercise-card">
              <p className="tutorials-kicker">Check Your Understanding</p>
              <p className="tutorials-exercise-prompt">{activeStep.exercise.prompt}</p>
              <div
                aria-label="Exercise options"
                className="tutorials-exercise-options"
                role="group"
              >
                {activeStep.exercise.options.map((option) => {
                  const selected = exerciseAttempt?.selectedOptionId === option.id;
                  return (
                    <Button
                      aria-pressed={selected}
                      className={`tutorials-option-btn${selected ? " is-selected" : ""}`}
                      key={option.id}
                      onClick={() => handleSelectOption(option.id)}
                      size="small"
                      variant="secondary"
                    >
                      {option.label}
                    </Button>
                  );
                })}
              </div>

              {exerciseEvaluation && (
                <div className="tutorials-exercise-feedback" role="status">
                  <StatusIndicator
                    label={
                      exerciseEvaluation.isCorrect ? "CORRECT" : "NOT QUITE — HINT"
                    }
                    status={exerciseEvaluation.isCorrect ? "ready" : "error"}
                  />
                  <p style={{ margin: "6px 0 0" }}>{exerciseEvaluation.feedback}</p>
                </div>
              )}
            </div>
          )}

          <div className="tutorials-footer-nav">
            <Button
              onClick={handleMarkStepComplete}
              size="small"
              variant={isCurrentStepCompleted ? "primary" : "secondary"}
            >
              {isCurrentStepCompleted ? "Completed ✓" : "Mark step complete"}
            </Button>

            <div className="tutorials-footer-actions">
              <Button
                disabled={!prevLocation}
                onClick={() => prevLocation && navigateTo(prevLocation)}
                size="small"
                variant="secondary"
              >
                Previous step
              </Button>
              <Button
                disabled={!nextLocation}
                onClick={() => nextLocation && navigateTo(nextLocation)}
                size="small"
                variant="primary"
              >
                Next step
              </Button>
            </div>
          </div>
        </Panel>
      </div>
    </div>
  );
}
