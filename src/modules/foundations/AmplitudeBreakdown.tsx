import { useState } from "react";
import { Button } from "../../components/ui/Button";
import { Panel } from "../../components/ui/Panel";
import { StatusIndicator } from "../../components/ui/StatusIndicator";
import { formatBasisBitstring } from "../../engine";
import type { MeasurementResult, QuantumState } from "../../types";
import { extractProbabilityRows, formatComplexAmplitude } from "./lessons";

export interface AmplitudeBreakdownProps {
  readonly state: QuantumState | null;
  readonly title?: string;
  readonly measurementResult?: MeasurementResult | null;
  readonly onRunMeasurement?: (shots: number) => void;
  readonly canMeasure?: boolean;
}

const SHOT_OPTIONS = [100, 1024] as const;

export function AmplitudeBreakdown({
  state,
  title = "Amplitudes vs. Probabilities",
  measurementResult = null,
  onRunMeasurement,
  canMeasure = false,
}: AmplitudeBreakdownProps) {
  const [selectedShots, setSelectedShots] = useState<number>(100);

  if (!state) {
    return (
      <Panel aria-label={title} className="foundations-subpanel">
        <div className="foundations-subpanel-header">
          <h3>{title}</h3>
          <StatusIndicator label="ENGINE API PENDING" status="planned" />
        </div>
        <p className="foundations-muted-copy">
          Connect a <code>QuantumSimulator</code> to inspect calculated complex
          amplitudes αᵢ and computational basis probabilities P(i) = |αᵢ|².
        </p>
      </Panel>
    );
  }

  const rows = extractProbabilityRows(state);
  const totalProbability = rows.reduce((sum, row) => sum + row.probability, 0);

  return (
    <Panel aria-label={title} className="foundations-subpanel">
      <div className="foundations-subpanel-header">
        <div>
          <p className="section-kicker">
            LITTLE-ENDIAN BASIS · |q({state.qubitCount - 1})…q0⟩
          </p>
          <h3>{title}</h3>
        </div>
        <span className="foundations-norm-pill">
          Σ|αᵢ|² = {totalProbability.toFixed(4)}
        </span>
      </div>

      <div className="foundations-table-wrap">
        <table className="foundations-amplitude-table">
          <thead>
            <tr>
              <th scope="col">Basis state</th>
              <th scope="col">Complex amplitude αᵢ</th>
              <th scope="col">Phase</th>
              <th scope="col">Probability P(i) = |αᵢ|²</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const bitstring = formatBasisBitstring(row.index, state.qubitCount);
              const pct = Math.max(0, Math.min(100, row.probability * 100));
              const phaseLabel =
                row.phaseRadians === null
                  ? "—"
                  : `${((row.phaseRadians * 180) / Math.PI).toFixed(0)}°`;

              return (
                <tr key={row.index}>
                  <td>
                    <code className="foundations-ket">|{bitstring}⟩</code>
                    <span className="foundations-index-hint">idx {row.index}</span>
                  </td>
                  <td>
                    <code>{formatComplexAmplitude(row.amplitude)}</code>
                  </td>
                  <td>
                    <code>{phaseLabel}</code>
                  </td>
                  <td>
                    <div className="foundations-prob-cell">
                      <div aria-hidden="true" className="foundations-prob-track">
                        <div
                          className="foundations-prob-fill"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="foundations-prob-value">
                        {(row.probability * 100).toFixed(1)}%
                      </span>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="foundations-measurement-box">
        <div className="foundations-subpanel-header">
          <div>
            <p className="section-kicker">COMPUTATIONAL BASIS MEASUREMENT</p>
            <h4>Shot sampling</h4>
          </div>
          {canMeasure && onRunMeasurement ? (
            <div className="foundations-shot-actions">
              {SHOT_OPTIONS.map((shots) => (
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
                  Sample {shots} shots
                </Button>
              ))}
            </div>
          ) : (
            <StatusIndicator label="ENGINE API PENDING" status="planned" />
          )}
        </div>

        {canMeasure && measurementResult ? (
          <div className="foundations-measurement-results">
            <p className="foundations-muted-copy">
              Completed {measurementResult.shotCount} shots (display order q
              {state.qubitCount - 1}…q0):
            </p>
            <ul className="foundations-shot-list">
              {Object.entries(measurementResult.counts).map(([bitstring, count]) => {
                const empiricalProb = measurementResult.probabilities[bitstring] ?? 0;
                return (
                  <li key={bitstring}>
                    <code>|{bitstring}⟩</code>
                    <span>
                      {count} / {measurementResult.shotCount} (
                      {(empiricalProb * 100).toFixed(1)}%)
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        ) : canMeasure ? (
          <p className="foundations-muted-copy">
            Choose a shot count above to sample discrete computational basis outcomes.
          </p>
        ) : (
          <p className="foundations-muted-copy">
            Measurement sampler API is pending; theoretical Born-rule probabilities P(i)
            = |αᵢ|² are shown above.
          </p>
        )}
      </div>
    </Panel>
  );
}
