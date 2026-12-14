import { useEffect, useMemo, useState } from "react";
import { Button, Panel, StatusIndicator } from "../../components/ui";
import {
  computeBlochSphereInput,
  formatMeasurementBitstring,
  quantumSimulator,
  sampleMeasurements,
} from "../../engine";
import type {
  Circuit,
  MeasurementResult,
  QuantumState,
  SimulationError,
  SimulationResponse,
} from "../../types";
import { BlochSphereView } from "../bloch-sphere";
import { CircuitComposer } from "../circuit-builder";

const INITIAL_CIRCUIT: Circuit = {
  qubitCount: 2,
  operations: [
    { gate: { type: "H", qubit: 0 } },
    { gate: { type: "CNOT", controlQubit: 0, targetQubit: 1 } },
  ],
};

function runCircuit(circuit: Circuit): SimulationResponse {
  try {
    return quantumSimulator.simulate({ circuit });
  } catch (error) {
    const simulationError: SimulationError = {
      code: "NUMERICAL_FAILURE",
      message:
        error instanceof Error
          ? error.message
          : "The shared simulator threw an unknown error.",
    };
    return { ok: false, error: simulationError };
  }
}

export interface QuantumLabWorkspaceProps {
  readonly title?: string;
  readonly onStateChange?: (state: QuantumState) => void;
}

export function QuantumLabWorkspace({
  title = "Quantum Lab",
  onStateChange,
}: QuantumLabWorkspaceProps) {
  const [circuit, setCircuit] = useState(INITIAL_CIRCUIT);
  const [response, setResponse] = useState(() => runCircuit(INITIAL_CIRCUIT));
  const [measurement, setMeasurement] = useState<MeasurementResult | null>(null);
  const [measurementError, setMeasurementError] = useState<string | null>(null);
  const state = response.ok ? response.result.state : null;

  useEffect(() => {
    if (state) {
      onStateChange?.(state);
    }
  }, [onStateChange, state]);

  const probabilityRows = useMemo(() => {
    if (!state) {
      return [];
    }
    return state.amplitudes
      .map((amplitude, basisIndex) => ({
        bitstring: formatMeasurementBitstring(basisIndex, state.qubitCount),
        probability:
          amplitude.real * amplitude.real + amplitude.imaginary * amplitude.imaginary,
      }))
      .filter((row) => row.probability > 1e-10)
      .sort((left, right) => right.probability - left.probability)
      .slice(0, 16);
  }, [state]);
  const nonZeroOutcomeCount = state
    ? state.amplitudes.filter(
        (amplitude) =>
          amplitude.real * amplitude.real + amplitude.imaginary * amplitude.imaginary >
          1e-10,
      ).length
    : 0;

  function handleCircuitChange(nextCircuit: Circuit) {
    setCircuit(nextCircuit);
    setMeasurement(null);
    setMeasurementError(null);
    setResponse(runCircuit(nextCircuit));
  }

  function handleSimulationResponse(nextResponse: SimulationResponse) {
    setResponse(nextResponse);
    setMeasurement(null);
    setMeasurementError(null);
  }

  function handleMeasure() {
    if (!state) {
      return;
    }
    try {
      setMeasurement(sampleMeasurements({ state, shots: 1024 }));
      setMeasurementError(null);
    } catch (error) {
      setMeasurement(null);
      setMeasurementError(
        error instanceof Error
          ? error.message
          : "Measurement sampling failed with an unknown error.",
      );
    }
  }

  return (
    <div className="page-content">
      <header className="module-page-heading">
        <div>
          <p className="section-kicker">SHARED CLASSICAL STATE-VECTOR ENGINE</p>
          <h1>{title}</h1>
          <p className="module-page-description">
            Compose and simulate educational quantum circuits locally. This is a
            classical simulation, not quantum hardware execution.
          </p>
        </div>
      </header>

      <CircuitComposer
        enableDevFixtures={false}
        initialCircuit={INITIAL_CIRCUIT}
        onCircuitChange={handleCircuitChange}
        onSimulationResponse={handleSimulationResponse}
        simulator={quantumSimulator}
      />

      <div
        className="quantum-lab-results"
        style={{
          display: "grid",
          gap: "1rem",
          gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 340px), 1fr))",
          marginTop: "1rem",
        }}
      >
        <Panel aria-labelledby="quantum-lab-result-heading">
          <div className="module-page-heading">
            <div>
              <p className="section-kicker">LATEST CIRCUIT RESULT</p>
              <h2 id="quantum-lab-result-heading">Simulation state</h2>
            </div>
            <StatusIndicator
              label={response.ok ? "SIMULATED" : response.error.code}
              status={response.ok ? "ready" : "error"}
            />
          </div>

          {!response.ok && <p role="alert">{response.error.message}</p>}
          {response.ok && (
            <>
              <p>
                {circuit.qubitCount} qubits · {circuit.operations.length} gates · q0 is
                the least-significant bit.
              </p>
              <div aria-label="State probabilities" role="list">
                {nonZeroOutcomeCount > probabilityRows.length && (
                  <p>
                    Showing the {probabilityRows.length} most probable outcomes of{" "}
                    {nonZeroOutcomeCount}.
                  </p>
                )}
                {probabilityRows.map(({ bitstring, probability }) => (
                  <div
                    key={bitstring}
                    role="listitem"
                    style={{
                      alignItems: "center",
                      display: "grid",
                      gap: "0.75rem",
                      gridTemplateColumns: "4rem 1fr 4rem",
                      margin: "0.5rem 0",
                    }}
                  >
                    <code>|{bitstring}⟩</code>
                    <progress
                      aria-label={`Probability of |${bitstring}⟩`}
                      max={1}
                      value={probability}
                      style={{ width: "100%" }}
                    />
                    <span>{(probability * 100).toFixed(1)}%</span>
                  </div>
                ))}
                {probabilityRows.length === 0 && <p>No non-zero outcomes.</p>}
              </div>
              <Button onClick={handleMeasure} size="small" variant="secondary">
                Sample 1,024 measurements
              </Button>
              {measurementError && (
                <p role="alert">Measurement sampling failed: {measurementError}</p>
              )}
              {measurement && (
                <p role="status">
                  Sampled {measurement.shotCount} shots:{" "}
                  {Object.entries(measurement.counts)
                    .filter(([, count]) => count > 0)
                    .map(([outcome, count]) => `|${outcome}⟩ ${count}`)
                    .join(", ")}
                </p>
              )}
            </>
          )}
        </Panel>

        <BlochSphereView
          resolveBlochInput={computeBlochSphereInput}
          state={state}
          subtitle="Computed by reducing the simulated state to one qubit; a Bloch vector does not represent the full entangled state."
          title="Reduced Bloch state"
        />
      </div>
    </div>
  );
}
