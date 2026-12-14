import { Play } from "lucide-react";
import { Button, StatusIndicator } from "../../../components/ui";
import { formatBasisBitstring } from "../../../engine";
import type {
  QuantumSimulator,
  QuantumState,
  SimulationResponse,
} from "../../../types";

export interface ExecutionPanelProps {
  readonly simulator?: QuantumSimulator;
  readonly isCircuitValid: boolean;
  readonly isStale: boolean;
  readonly lastResponse: SimulationResponse | null;
  readonly onRunCircuit: () => void;
}

function formatAmplitude(real: number, imaginary: number): string {
  const realStr = real.toFixed(4);
  const absImag = Math.abs(imaginary).toFixed(4);
  const sign = imaginary < 0 ? "-" : "+";
  return `${realStr} ${sign} ${absImag}i`;
}

function StateAmplitudeList({ state }: { readonly state: QuantumState }) {
  return (
    <ul aria-label="Statevector amplitudes" className="cb-amplitude-list">
      {state.amplitudes.map((amp, index) => {
        const bitstring = formatBasisBitstring(index, state.qubitCount);
        const probability = amp.real * amp.real + amp.imaginary * amp.imaginary;
        return (
          <li className="cb-amplitude-item" key={bitstring}>
            <code className="cb-basis-ket">|{bitstring}&gt;</code>
            <code className="cb-amplitude-value">
              {formatAmplitude(amp.real, amp.imaginary)}
            </code>
            <span className="cb-amplitude-prob">{(probability * 100).toFixed(1)}%</span>
          </li>
        );
      })}
    </ul>
  );
}

export function ExecutionPanel({
  simulator,
  isCircuitValid,
  isStale,
  lastResponse,
  onRunCircuit,
}: ExecutionPanelProps) {
  return (
    <section aria-labelledby="cb-execution-heading" className="cb-execution-panel">
      <div className="cb-execution-header">
        <div>
          <h3 className="cb-section-label" id="cb-execution-heading">
            Circuit Execution
          </h3>
          <p className="cb-inspector-meta">
            {simulator
              ? "Connected to QuantumSimulator. Execution runs on demand without local math."
              : "No QuantumSimulator connected yet. Circuit editing stays independent of simulation."}
          </p>
        </div>

        {simulator ? (
          <Button
            disabled={!isCircuitValid}
            onClick={onRunCircuit}
            size="small"
            variant="primary"
          >
            <Play aria-hidden="true" size={14} />
            Run circuit
          </Button>
        ) : (
          <StatusIndicator label="Simulator not connected" status="planned" />
        )}
      </div>

      {simulator && lastResponse && (
        <div className="cb-execution-result">
          {lastResponse.ok ? (
            <>
              <div className="cb-execution-result-header">
                <StatusIndicator
                  label={
                    isStale
                      ? "Simulation result (circuit edited since last run)"
                      : "Simulation complete"
                  }
                  status={isStale ? "in-progress" : "ready"}
                />
                <span className="cb-inspector-meta">
                  {lastResponse.result.state.qubitCount} qubits ·{" "}
                  {lastResponse.result.stepStates.length} step states
                </span>
              </div>
              <StateAmplitudeList state={lastResponse.result.state} />
            </>
          ) : (
            <div className="cb-validation-item cb-validation-item--error" role="alert">
              <span className="cb-validation-badge">{lastResponse.error.code}</span>
              <span>
                {lastResponse.error.message}
                {lastResponse.error.operationIndex !== undefined
                  ? ` (operation ${lastResponse.error.operationIndex})`
                  : ""}
              </span>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
