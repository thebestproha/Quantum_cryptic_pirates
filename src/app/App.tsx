import { useCallback, useState } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { Panel, StatusIndicator } from "../components/ui";
import {
  computeBlochSphereInput,
  computeReducedDensityMatrix,
  createZeroState,
  formatMeasurementBitstring,
  quantumSimulator,
  sampleMeasurements,
} from "../engine";
import type {
  QuantumGate,
  QuantumState,
  SimulationError,
  SimulationResponse,
} from "../types";
import { BlochSphereView } from "../modules/bloch-sphere";
import { ChallengesWorkspace } from "../modules/challenges";
import { CompilerWorkbench, type CompilerResponse } from "../modules/compiler";
import { EntanglementView } from "../modules/entanglement";
import { FoundationsView, GateExplorer } from "../modules/foundations";
import { QuantumLabWorkspace } from "../modules/quantum-lab";
import { TutorialsWorkspace } from "../modules/tutorials";
import { AppShell } from "./layout/AppShell";
import { OverviewPage } from "./pages/OverviewPage";
import { ThemeProvider } from "./theme/ThemeProvider";

const FOUNDATIONS_ENGINE = {
  simulator: quantumSimulator,
  measure: sampleMeasurements,
  resolveBlochInput: computeBlochSphereInput,
};

const ENTANGLEMENT_ENGINE = {
  ...FOUNDATIONS_ENGINE,
  computeReducedDensityMatrix,
};

function getCircuitQubitCount(gates: readonly QuantumGate[]): number {
  return gates.reduce((count, gate) => {
    if (gate.type === "CNOT") {
      return Math.max(count, gate.controlQubit + 1, gate.targetQubit + 1);
    }
    return Math.max(count, gate.qubit + 1);
  }, 1);
}

function CompilerPage({
  onStateChange,
}: {
  readonly onStateChange: (state: QuantumState) => void;
}) {
  const [execution, setExecution] = useState<SimulationResponse | null>(null);

  const handleCompile = useCallback(
    (response: CompilerResponse) => {
      if (!response.ok) {
        setExecution(null);
        return;
      }

      const gates = response.result.decomposition.operations;
      const simulationCircuit = {
        qubitCount: getCircuitQubitCount(gates),
        operations: gates.map((gate) => ({ gate })),
      };

      try {
        const simulation = quantumSimulator.simulate({ circuit: simulationCircuit });
        setExecution(simulation);
        if (simulation.ok) {
          onStateChange(simulation.result.state);
        }
      } catch (error) {
        const simulationError: SimulationError = {
          code: "NUMERICAL_FAILURE",
          message:
            error instanceof Error
              ? error.message
              : "The shared simulator threw an unknown error.",
        };
        setExecution({ ok: false, error: simulationError });
      }
    },
    [onStateChange],
  );

  return (
    <div className="page-content">
      <header className="module-page-heading">
        <div>
          <p className="section-kicker">SINGLE-QUBIT GATE COMPILER</p>
          <h1>Quantum Compiler</h1>
          <p className="module-page-description">
            Decompose a unitary, then execute its emitted gate sequence with the shared
            educational state-vector simulator.
          </p>
        </div>
      </header>
      <CompilerWorkbench onCompile={handleCompile} />
      <Panel
        aria-labelledby="compiler-engine-heading"
        className="compiler-engine-result"
      >
        <div className="module-page-heading">
          <div>
            <p className="section-kicker">SHARED ENGINE CHECK</p>
            <h2 id="compiler-engine-heading">Compiled circuit execution</h2>
          </div>
          <StatusIndicator
            label={
              execution
                ? execution.ok
                  ? "SIMULATED"
                  : execution.error.code
                : "AWAITING COMPILATION"
            }
            status={execution ? (execution.ok ? "ready" : "error") : "planned"}
          />
        </div>
        {!execution && (
          <p>
            A successfully compiled gate sequence will be run by the shared engine here.
            Compiler equivalence checks remain separate from this state-vector
            execution.
          </p>
        )}
        {execution && !execution.ok && <p role="alert">{execution.error.message}</p>}
        {execution?.ok && (
          <ul aria-label="Compiled circuit output probabilities">
            {execution.result.state.amplitudes.map((amplitude, basisIndex) => {
              const probability =
                amplitude.real * amplitude.real +
                amplitude.imaginary * amplitude.imaginary;
              if (probability <= 1e-10) {
                return null;
              }
              const bitstring = formatMeasurementBitstring(
                basisIndex,
                execution.result.state.qubitCount,
              );
              return (
                <li key={bitstring}>
                  <code>|{bitstring}⟩</code> {(probability * 100).toFixed(1)}%
                </li>
              );
            })}
          </ul>
        )}
      </Panel>
    </div>
  );
}

function GateLabPage() {
  return (
    <div className="page-content">
      <header className="module-page-heading">
        <div>
          <p className="section-kicker">GATE LABORATORY</p>
          <h1>Gate laboratory</h1>
          <p className="module-page-description">
            Explore how supported single-qubit gates transform states using the shared
            simulator.
          </p>
        </div>
      </header>
      <GateExplorer engine={FOUNDATIONS_ENGINE} />
    </div>
  );
}

export default function App() {
  const [sharedState, setSharedState] = useState<QuantumState>(() =>
    createZeroState(1),
  );

  return (
    <ThemeProvider>
      <AppShell>
        <Routes>
          <Route path="/" element={<Navigate to="/overview" replace />} />
          <Route path="/overview" element={<OverviewPage />} />
          <Route
            path="/quantum-lab"
            element={<QuantumLabWorkspace onStateChange={setSharedState} />}
          />
          <Route
            path="/circuit-builder"
            element={
              <QuantumLabWorkspace
                onStateChange={setSharedState}
                title="Circuit Composer"
              />
            }
          />
          <Route
            path="/foundations"
            element={<FoundationsView engine={FOUNDATIONS_ENGINE} />}
          />
          <Route
            path="/bloch-sphere"
            element={
              <BlochSphereView
                resolveBlochInput={computeBlochSphereInput}
                state={sharedState}
                title="Bloch sphere"
              />
            }
          />
          <Route path="/gate-lab" element={<GateLabPage />} />
          <Route
            path="/entanglement"
            element={<EntanglementView engine={ENTANGLEMENT_ENGINE} />}
          />
          <Route
            path="/compiler"
            element={<CompilerPage onStateChange={setSharedState} />}
          />
          <Route
            path="/tutorials"
            element={<TutorialsWorkspace simulator={quantumSimulator} />}
          />
          <Route
            path="/challenges"
            element={
              <ChallengesWorkspace
                measureState={sampleMeasurements}
                simulator={quantumSimulator}
              />
            }
          />
          <Route path="*" element={<Navigate to="/overview" replace />} />
        </Routes>
      </AppShell>
    </ThemeProvider>
  );
}
