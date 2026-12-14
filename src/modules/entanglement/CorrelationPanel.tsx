import { useState } from "react";
import { Button } from "../../components/ui/Button";
import { Panel } from "../../components/ui/Panel";
import { StatusIndicator } from "../../components/ui/StatusIndicator";
import { bitsFromBasisIndex, formatBasisBitstring } from "../../engine";
import { amplitudeProbability } from "../foundations";
import type { MeasurementResult, QuantumState } from "../../types";

export interface CorrelationPanelProps {
  readonly state: QuantumState | null;
  readonly correlationNote: string;
  readonly measurementResult: MeasurementResult | null;
  readonly onRunMeasurement?: (shots: number) => void;
  readonly canMeasure: boolean;
}

const SHOT_BUTTONS = [200, 1000] as const;

export function CorrelationPanel({
  state,
  correlationNote,
  measurementResult,
  onRunMeasurement,
  canMeasure,
}: CorrelationPanelProps) {
  const [selectedShots, setSelectedShots] = useState<number>(200);

  if (!state) {
    return (
      <Panel
        aria-label="Joint measurement correlations"
        className="entanglement-subpanel"
      >
        <div className="entanglement-subpanel-header">
          <div>
            <p className="section-kicker">JOINT STATE &amp; CORRELATIONS</p>
            <h3>Computational basis distribution</h3>
          </div>
          <StatusIndicator label="ENGINE API PENDING" status="planned" />
        </div>
        <p className="entanglement-muted-copy">
          Connect a <code>QuantumSimulator</code> to view joint amplitudes αᵢ,
          probabilities P(i) = |αᵢ|², and correlated two-qubit measurement shots.
        </p>
      </Panel>
    );
  }

  const jointRows = state.amplitudes.map((amp, index) => {
    const probability = amplitudeProbability(amp);
    const bitstring = formatBasisBitstring(index, state.qubitCount);
    const bits = bitsFromBasisIndex(index, state.qubitCount);
    return {
      index,
      bitstring,
      q0Bit: bits[0] ?? 0,
      q1Bit: bits[1] ?? 0,
      amplitude: amp,
      probability,
    };
  });

  const q0ProbOne = jointRows
    .filter((row) => row.q0Bit === 1)
    .reduce((sum, row) => sum + row.probability, 0);
  const q1ProbOne = jointRows
    .filter((row) => row.q1Bit === 1)
    .reduce((sum, row) => sum + row.probability, 0);

  return (
    <Panel
      aria-label="Joint measurement correlations"
      className="entanglement-subpanel"
    >
      <div className="entanglement-subpanel-header">
        <div>
          <p className="section-kicker">JOINT STATE (DISPLAY ORDER |q1q0⟩, q0 = LSB)</p>
          <h3>Joint outcome probabilities &amp; correlations</h3>
        </div>
        {canMeasure && onRunMeasurement ? (
          <div className="entanglement-shot-actions">
            {SHOT_BUTTONS.map((shots) => (
              <Button
                aria-pressed={selectedShots === shots}
                key={shots}
                onClick={() => {
                  setSelectedShots(shots);
                  onRunMeasurement(shots);
                }}
                size="small"
                variant={selectedShots === shots ? "primary" : "secondary"}
              >
                Measure {shots} shots
              </Button>
            ))}
          </div>
        ) : (
          <StatusIndicator label="SAMPLER API PENDING" status="planned" />
        )}
      </div>

      <p className="entanglement-correlation-note" role="note">
        {correlationNote}
      </p>

      <div className="entanglement-joint-grid">
        {jointRows.map((row) => {
          const pct = Math.max(0, Math.min(100, row.probability * 100));
          const shotCount = measurementResult?.counts[row.bitstring];
          return (
            <div className="entanglement-joint-bar-card" key={row.index}>
              <div className="entanglement-joint-bar-top">
                <code className="entanglement-ket">|{row.bitstring}⟩</code>
                <span>P = {(row.probability * 100).toFixed(1)}%</span>
              </div>
              <div aria-hidden="true" className="entanglement-prob-track">
                <div className="entanglement-prob-fill" style={{ width: `${pct}%` }} />
              </div>
              <div className="entanglement-joint-bar-meta">
                <span>
                  α = {row.amplitude.real.toFixed(3)}
                  {row.amplitude.imaginary !== 0
                    ? ` ${row.amplitude.imaginary >= 0 ? "+" : "−"} ${Math.abs(row.amplitude.imaginary).toFixed(3)}i`
                    : ""}
                </span>
                {shotCount !== undefined && (
                  <span>
                    {shotCount} / {measurementResult?.shotCount} shots
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div className="entanglement-marginals">
        <span>Marginal P(q1 = 1) = {(q1ProbOne * 100).toFixed(1)}%</span>
        <span>Marginal P(q0 = 1) = {(q0ProbOne * 100).toFixed(1)}%</span>
      </div>
    </Panel>
  );
}
