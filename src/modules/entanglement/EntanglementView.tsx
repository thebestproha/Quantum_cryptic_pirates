import { useState } from "react";
import { Button } from "../../components/ui/Button";
import { Panel } from "../../components/ui/Panel";
import { StatusIndicator } from "../../components/ui/StatusIndicator";
import type {
  BlochSphereInput,
  MeasurementResult,
  QuantumState,
  SimulationError,
  SimulationResponse,
} from "../../types";
import { BlochSphereView } from "../bloch-sphere";
import { CorrelationPanel } from "./CorrelationPanel";
import { ReducedDensityMatrixCard } from "./ReducedDensityMatrixCard";
import "./entanglement.css";
import { ENTANGLEMENT_EXPERIMENTS, formatCircuitOperation } from "./experiments";
import type { EntanglementViewProps, ReducedDensityMatrixResult } from "./types";

export function EntanglementView({
  engine,
  initialExperiment = "phi-plus",
  className = "",
}: EntanglementViewProps) {
  const [experimentId, setExperimentId] = useState(initialExperiment);
  const [selectedStep, setSelectedStep] = useState<number | "final">("final");
  const [measurementResult, setMeasurementResult] = useState<MeasurementResult | null>(
    null,
  );
  const [callbackError, setCallbackError] = useState<SimulationError | null>(null);

  const experiment =
    ENTANGLEMENT_EXPERIMENTS.find((item) => item.id === experimentId) ??
    ENTANGLEMENT_EXPERIMENTS[0];

  let initialSim: SimulationResponse | null = null;
  let circuitSim: SimulationResponse | null = null;
  let thrownEngineError: SimulationError | null = null;
  try {
    initialSim =
      engine?.simulator?.simulate({
        circuit: { qubitCount: 2, operations: [] },
      }) ?? null;
    circuitSim = engine?.simulator?.simulate({ circuit: experiment.circuit }) ?? null;
  } catch (error) {
    thrownEngineError = {
      code: "NUMERICAL_FAILURE",
      message:
        error instanceof Error
          ? `Engine callback failed: ${error.message}`
          : "Engine callback failed with an unknown error.",
    };
  }

  const initialState: QuantumState | null =
    initialSim && initialSim.ok ? initialSim.result.state : null;
  const stepStates: readonly QuantumState[] =
    circuitSim && circuitSim.ok ? circuitSim.result.stepStates : [];

  const totalSteps = experiment.circuit.operations.length;
  const resolvedStepIndex =
    selectedStep === "final"
      ? totalSteps
      : Math.max(0, Math.min(totalSteps, selectedStep));

  const currentState: QuantumState | null =
    resolvedStepIndex === 0
      ? initialState
      : (stepStates[resolvedStepIndex - 1] ??
        (circuitSim && circuitSim.ok ? circuitSim.result.state : null));

  let q1Bloch: BlochSphereInput | null = null;
  let q0Bloch: BlochSphereInput | null = null;
  let q1Density: ReducedDensityMatrixResult | null = null;
  let q0Density: ReducedDensityMatrixResult | null = null;
  if (currentState) {
    try {
      q1Bloch = engine?.resolveBlochInput
        ? engine.resolveBlochInput(currentState, 1)
        : null;
      q0Bloch = engine?.resolveBlochInput
        ? engine.resolveBlochInput(currentState, 0)
        : null;
      q1Density = engine?.computeReducedDensityMatrix
        ? engine.computeReducedDensityMatrix(currentState, 1)
        : null;
      q0Density = engine?.computeReducedDensityMatrix
        ? engine.computeReducedDensityMatrix(currentState, 0)
        : null;
    } catch (error) {
      thrownEngineError ??= {
        code: "NUMERICAL_FAILURE",
        message:
          error instanceof Error
            ? `Engine callback failed: ${error.message}`
            : "Engine callback failed with an unknown error.",
      };
    }
  }

  const simError: SimulationError | null =
    thrownEngineError ??
    callbackError ??
    (circuitSim && !circuitSim.ok ? circuitSim.error : null);

  function handleSelectExperiment(nextId: typeof experiment.id) {
    setExperimentId(nextId);
    setSelectedStep("final");
    setMeasurementResult(null);
    setCallbackError(null);
  }

  function handleRunMeasurement(shots: number) {
    if (!currentState || !engine?.measure) {
      return;
    }
    try {
      setMeasurementResult(engine.measure({ state: currentState, shots }));
      setCallbackError(null);
    } catch (error) {
      setMeasurementResult(null);
      setCallbackError({
        code: "NUMERICAL_FAILURE",
        message:
          error instanceof Error
            ? `Engine measurement callback failed: ${error.message}`
            : "Engine measurement callback failed with an unknown error.",
      });
    }
  }

  return (
    <Panel
      aria-label="Entanglement Laboratory"
      className={`entanglement-module-panel ${className}`.trim()}
    >
      <header className="entanglement-header">
        <div>
          <p className="section-kicker">MULTI-QUBIT ENTANGLEMENT LAB</p>
          <h1>Entanglement &amp; Partial Trace</h1>
          <p className="entanglement-lead">
            Compare entangled Bell states against separable product states using
            step-through H → CNOT circuits, joint measurement correlations, reduced
            single-qubit Bloch spheres, and partial-trace density matrices.
          </p>
        </div>
        <StatusIndicator
          label={engine?.simulator ? "SIMULATOR CONNECTED" : "ENGINE API PENDING"}
          status={engine?.simulator ? "ready" : "planned"}
        />
      </header>

      <div
        aria-label="Entanglement experiments"
        className="entanglement-experiment-bar"
        role="group"
      >
        {ENTANGLEMENT_EXPERIMENTS.map((item) => (
          <Button
            aria-pressed={item.id === experiment.id}
            key={item.id}
            onClick={() => handleSelectExperiment(item.id)}
            size="small"
            variant={item.id === experiment.id ? "primary" : "secondary"}
          >
            {item.title}
          </Button>
        ))}
      </div>

      <section className="entanglement-summary-card">
        <div>
          <p className="section-kicker">TARGET STATE · {experiment.ketNotation}</p>
          <h2>{experiment.title}</h2>
          <p>{experiment.description}</p>
        </div>

        <div
          aria-label="Circuit step-through"
          className="entanglement-step-bar"
          role="group"
        >
          <Button
            aria-pressed={resolvedStepIndex === 0}
            onClick={() => {
              setSelectedStep(0);
              setMeasurementResult(null);
            }}
            size="small"
            variant={resolvedStepIndex === 0 ? "primary" : "secondary"}
          >
            Initial |00⟩
          </Button>
          {experiment.circuit.operations.map((operation, index) => {
            const stepNumber = index + 1;
            const isCurrent = resolvedStepIndex === stepNumber;
            return (
              <Button
                aria-pressed={isCurrent}
                key={`${experiment.id}-step-${stepNumber}`}
                onClick={() => {
                  setSelectedStep(stepNumber);
                  setMeasurementResult(null);
                }}
                size="small"
                variant={isCurrent ? "primary" : "secondary"}
              >
                Step {stepNumber}: {formatCircuitOperation(operation)}
              </Button>
            );
          })}
        </div>
      </section>

      {simError && (
        <div className="entanglement-error-banner" role="alert">
          <StatusIndicator label={simError.code} status="error" />
          <span>{simError.message}</span>
        </div>
      )}

      <div className="entanglement-warning-banner" role="note">
        <StatusIndicator label="REDUCED SUBSYSTEM LIMITATION" status="in-progress" />
        <p>
          Each single-qubit Bloch sphere below shows only a{" "}
          <strong>reduced single-qubit state</strong> obtained by tracing out the
          partner qubit. For an entangled Bell state, both Bloch vectors shrink to the
          origin (||r|| = 0) because entanglement lives in joint two-qubit correlations,
          never on an individual qubit&apos;s Bloch sphere.
        </p>
      </div>

      <div className="entanglement-two-col">
        <BlochSphereView
          blochInput={q1Bloch}
          resolveBlochInput={engine?.resolveBlochInput}
          selectedQubitIndex={1}
          state={currentState}
          subtitle="Most-significant bit (left digit in |q1q0⟩)"
          title="Qubit q1 reduced Bloch state"
        />
        <BlochSphereView
          blochInput={q0Bloch}
          resolveBlochInput={engine?.resolveBlochInput}
          selectedQubitIndex={0}
          state={currentState}
          subtitle="Least-significant bit (right digit in |q1q0⟩)"
          title="Qubit q0 reduced Bloch state"
        />
      </div>

      <div className="entanglement-two-col">
        <ReducedDensityMatrixCard
          qubitIndex={1}
          qubitRoleLabel="MSB · q1"
          result={q1Density}
        />
        <ReducedDensityMatrixCard
          qubitIndex={0}
          qubitRoleLabel="LSB · q0"
          result={q0Density}
        />
      </div>

      <CorrelationPanel
        canMeasure={Boolean(engine?.measure)}
        correlationNote={experiment.expectedCorrelationNote}
        measurementResult={measurementResult}
        onRunMeasurement={handleRunMeasurement}
        state={currentState}
      />
    </Panel>
  );
}
