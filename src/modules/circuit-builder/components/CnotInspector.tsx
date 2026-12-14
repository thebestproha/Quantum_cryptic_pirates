import { ArrowLeftRight } from "lucide-react";
import { useId, useState } from "react";
import { Button } from "../../../components/ui";
import type { CnotGate } from "../../../types";
import { canPlaceGateAt, type CircuitDocument, type PlacedGate } from "../model";

export interface CnotInspectorProps {
  readonly document: CircuitDocument;
  readonly placedGate: PlacedGate & { readonly gate: CnotGate };
  readonly onUpdateCnotQubits: (
    gateId: string,
    controlQubit: number,
    targetQubit: number,
  ) => void;
  readonly onSwapDirection: (gateId: string) => void;
}

export function CnotInspector({
  document,
  placedGate,
  onUpdateCnotQubits,
  onSwapDirection,
}: CnotInspectorProps) {
  const controlId = useId();
  const targetId = useId();
  const { id, gate, step } = placedGate;
  const syncKey = `${id}:${gate.controlQubit}:${gate.targetQubit}:${step}`;

  const [prevSyncKey, setPrevSyncKey] = useState(syncKey);
  const [localError, setLocalError] = useState<string | null>(null);

  if (syncKey !== prevSyncKey) {
    setPrevSyncKey(syncKey);
    setLocalError(null);
  }

  function applyQubits(nextControl: number, nextTarget: number) {
    const candidate: CnotGate = {
      type: "CNOT",
      controlQubit: nextControl,
      targetQubit: nextTarget,
    };
    const check = canPlaceGateAt(document, candidate, step, {
      ignoreGateIds: [id],
    });
    if (!check.allowed) {
      setLocalError(check.reason ?? "Invalid CNOT qubit assignment.");
      return;
    }

    setLocalError(null);
    onUpdateCnotQubits(id, nextControl, nextTarget);
  }

  function handleSwap() {
    const candidate: CnotGate = {
      type: "CNOT",
      controlQubit: gate.targetQubit,
      targetQubit: gate.controlQubit,
    };
    const check = canPlaceGateAt(document, candidate, step, {
      ignoreGateIds: [id],
    });
    if (!check.allowed) {
      setLocalError(check.reason ?? "Cannot swap CNOT control and target qubits.");
      return;
    }

    setLocalError(null);
    onSwapDirection(id);
  }

  return (
    <div aria-label="CNOT control and target editor" className="cb-inspector-card">
      <div className="cb-inspector-heading">
        <span className="cb-inspector-badge cb-inspector-badge--cnot">CNOT</span>
        <span className="cb-cnot-legend">
          <span className="cb-cnot-legend-item">
            <span aria-hidden="true" className="cb-cnot-control-dot" />
            <span>Control: q{gate.controlQubit}</span>
          </span>
          <span aria-hidden="true" className="cb-cnot-arrow">
            →
          </span>
          <span className="cb-cnot-legend-item">
            <span
              aria-hidden="true"
              className="cb-cnot-target-cross cb-cnot-target-cross--sm"
            >
              +
            </span>
            <span>Target: q{gate.targetQubit}</span>
          </span>
        </span>
        <span className="cb-inspector-meta">Step {step + 1}</span>
      </div>

      <div className="cb-cnot-controls">
        <div className="ui-field">
          <label className="ui-field-label" htmlFor={controlId}>
            Control qubit (dot ●)
          </label>
          <select
            aria-label="CNOT control qubit"
            className="ui-input cb-select"
            id={controlId}
            onChange={(event) =>
              applyQubits(Number(event.target.value), gate.targetQubit)
            }
            value={gate.controlQubit}
          >
            {Array.from({ length: document.qubitCount }, (_, qubit) => (
              <option key={qubit} value={qubit}>
                q{qubit}
                {qubit === 0 ? " (LSB)" : ""}
              </option>
            ))}
          </select>
        </div>

        <div className="ui-field">
          <label className="ui-field-label" htmlFor={targetId}>
            Target qubit (cross ⊕)
          </label>
          <select
            aria-label="CNOT target qubit"
            className="ui-input cb-select"
            id={targetId}
            onChange={(event) =>
              applyQubits(gate.controlQubit, Number(event.target.value))
            }
            value={gate.targetQubit}
          >
            {Array.from({ length: document.qubitCount }, (_, qubit) => (
              <option key={qubit} value={qubit}>
                q{qubit}
                {qubit === 0 ? " (LSB)" : ""}
              </option>
            ))}
          </select>
        </div>

        <div className="cb-cnot-swap-wrap">
          <Button
            aria-label="Swap control and target qubits"
            onClick={handleSwap}
            size="small"
            variant="secondary"
          >
            <ArrowLeftRight aria-hidden="true" size={14} />
            Swap control ↔ target
          </Button>
        </div>
      </div>

      {localError && (
        <p className="ui-field-description is-error" role="alert">
          {localError}
        </p>
      )}
    </div>
  );
}
