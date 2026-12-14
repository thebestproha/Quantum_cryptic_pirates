import { Panel } from "../../components/ui/Panel";
import { StatusIndicator } from "../../components/ui/StatusIndicator";
import { formatMatrixComplex } from "./experiments";
import type { ReducedDensityMatrixResult } from "./types";

export interface ReducedDensityMatrixCardProps {
  readonly qubitIndex: number;
  readonly qubitRoleLabel: string;
  readonly result: ReducedDensityMatrixResult | null;
}

export function ReducedDensityMatrixCard({
  qubitIndex,
  qubitRoleLabel,
  result,
}: ReducedDensityMatrixCardProps) {
  if (!result) {
    return (
      <Panel
        aria-label={`Reduced density matrix for q${qubitIndex}`}
        className="entanglement-subpanel"
      >
        <div className="entanglement-subpanel-header">
          <div>
            <p className="section-kicker">PARTIAL TRACE · {qubitRoleLabel}</p>
            <h3>Reduced density matrix ρ_q{qubitIndex}</h3>
          </div>
          <StatusIndicator label="ENGINE API PENDING" status="planned" />
        </div>
        <p className="entanglement-muted-copy">
          Connect the shared engine&apos;s partial-trace API to inspect the 2×2 reduced
          density matrix ρ_q{qubitIndex}, purity Tr(ρ²), and subsystem separability.
        </p>
      </Panel>
    );
  }

  const purity = Math.max(0, Math.min(1, result.purity));
  const isExplicitlySeparable = result.isSeparable === true;
  const isExplicitlyEntangled = result.isSeparable === false;
  const purityOnlyStatus = purity >= 0.995 ? "PURE SUBSYSTEM" : "MIXED SUBSYSTEM";
  const statusLabel = isExplicitlySeparable
    ? "PURE / SEPARABLE"
    : isExplicitlyEntangled
      ? "MIXED / ENTANGLED"
      : purityOnlyStatus;

  return (
    <Panel
      aria-label={`Reduced density matrix for q${qubitIndex}`}
      className="entanglement-subpanel"
    >
      <div className="entanglement-subpanel-header">
        <div>
          <p className="section-kicker">PARTIAL TRACE · {qubitRoleLabel}</p>
          <h3>Reduced density matrix ρ_q{qubitIndex}</h3>
        </div>
        <StatusIndicator
          label={statusLabel}
          status={
            isExplicitlySeparable || (!isExplicitlyEntangled && purity >= 0.995)
              ? "ready"
              : "in-progress"
          }
        />
      </div>

      <div
        aria-label={`2 by 2 reduced density matrix for q${qubitIndex}`}
        className="entanglement-matrix-grid"
        role="grid"
      >
        {result.matrix.entries.map((row, rowIndex) => (
          <div className="entanglement-matrix-row" key={rowIndex} role="row">
            {row.map((entry, colIndex) => (
              <div className="entanglement-matrix-cell" key={colIndex} role="gridcell">
                <code>{formatMatrixComplex(entry)}</code>
              </div>
            ))}
          </div>
        ))}
      </div>

      <dl className="entanglement-metrics-row">
        <div>
          <dt>Purity Tr(ρ²)</dt>
          <dd>{result.purity.toFixed(3)}</dd>
        </div>
        {result.vonNeumannEntropy !== undefined && (
          <div>
            <dt>Entropy S(ρ)</dt>
            <dd>{result.vonNeumannEntropy.toFixed(3)} bits</dd>
          </div>
        )}
      </dl>
    </Panel>
  );
}
