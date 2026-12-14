import { Trash2 } from "lucide-react";
import {
  useRef,
  useState,
  type CSSProperties,
  type DragEvent,
  type KeyboardEvent,
} from "react";
import type { QuantumGate } from "../../../types";
import {
  canPlaceGateAt,
  type CircuitDocument,
  DEFAULT_ROTATION_ANGLE_RADIANS,
  findGateAtCell,
  findGateSpanningCell,
  isCnotGate,
  MIN_QUBIT_COUNT,
  type PendingCnotPlacement,
  type PlacedGate,
  type ReorderDirection,
} from "../model";
import { GateTile } from "./GateTile";

export type GateDragPayload =
  | { readonly kind: "palette"; readonly gateType: QuantumGate["type"] }
  | { readonly kind: "placed"; readonly gateId: string };

export const GATE_DRAG_MIME_TYPE = "application/x-qubit-studio-gate";

export interface CircuitGridProps {
  readonly document: CircuitDocument;
  readonly selectedGateId: string | null;
  readonly armedGateType: QuantumGate["type"] | null;
  readonly pendingCnot: PendingCnotPlacement | null;
  readonly activeDrag: GateDragPayload | null;
  readonly onActivateEmptyCell: (qubit: number, step: number) => void;
  readonly onSelectGate: (gateId: string) => void;
  readonly onReorderGate: (gateId: string, direction: ReorderDirection) => void;
  readonly onRemoveGate: (gateId: string) => void;
  readonly onRemoveQubit: (qubitIndex: number) => void;
  readonly onDragStartPlacedGate: (
    event: DragEvent<HTMLButtonElement>,
    placedGate: PlacedGate,
  ) => void;
  readonly onDragEnd: () => void;
  readonly onDropOnCell: (
    event: DragEvent<HTMLDivElement>,
    qubit: number,
    step: number,
  ) => void;
  readonly onEscapeAction: () => void;
}

interface GridCoordinate {
  readonly qubit: number;
  readonly step: number;
}

function clampCoordinate(
  coord: GridCoordinate,
  qubitCount: number,
  stepCount: number,
): GridCoordinate {
  return {
    qubit: Math.max(0, Math.min(qubitCount - 1, coord.qubit)),
    step: Math.max(0, Math.min(stepCount - 1, coord.step)),
  };
}

function buildPreviewGateForPayload(
  payload: GateDragPayload,
  qubit: number,
  document: CircuitDocument,
): { readonly gate: QuantumGate; readonly ignoreIds: readonly string[] } | null {
  if (payload.kind === "palette") {
    if (payload.gateType === "CNOT") {
      if (document.qubitCount < 2) {
        return null;
      }
      const fallbackTarget = qubit + 1 < document.qubitCount ? qubit + 1 : qubit - 1;
      return {
        gate: { type: "CNOT", controlQubit: qubit, targetQubit: fallbackTarget },
        ignoreIds: [],
      };
    }
    if (
      payload.gateType === "RX" ||
      payload.gateType === "RY" ||
      payload.gateType === "RZ"
    ) {
      return {
        gate: {
          type: payload.gateType,
          qubit,
          angleRadians: DEFAULT_ROTATION_ANGLE_RADIANS,
        },
        ignoreIds: [],
      };
    }
    return {
      gate: { type: payload.gateType, qubit },
      ignoreIds: [],
    };
  }

  const existing = document.gates.find((item) => item.id === payload.gateId);
  if (!existing) {
    return null;
  }

  if (isCnotGate(existing.gate)) {
    const offset = existing.gate.targetQubit - existing.gate.controlQubit;
    const nextTarget = qubit + offset;
    return {
      gate: {
        type: "CNOT",
        controlQubit: qubit,
        targetQubit: nextTarget,
      },
      ignoreIds: [existing.id],
    };
  }

  return {
    gate: { ...existing.gate, qubit },
    ignoreIds: [existing.id],
  };
}

export function CircuitGrid({
  document,
  selectedGateId,
  armedGateType,
  pendingCnot,
  activeDrag,
  onActivateEmptyCell,
  onSelectGate,
  onReorderGate,
  onRemoveGate,
  onRemoveQubit,
  onDragStartPlacedGate,
  onDragEnd,
  onDropOnCell,
  onEscapeAction,
}: CircuitGridProps) {
  const [focusedCell, setFocusedCell] = useState<GridCoordinate>({
    qubit: 0,
    step: 0,
  });
  const [hoveredDropCell, setHoveredDropCell] = useState<GridCoordinate | null>(null);
  const cellRefs = useRef<Map<string, HTMLButtonElement>>(new Map());

  const activeCoord = clampCoordinate(
    focusedCell,
    document.qubitCount,
    document.stepCount,
  );

  function setCellRef(qubit: number, step: number, element: HTMLButtonElement | null) {
    const key = `${qubit}-${step}`;
    if (element) {
      cellRefs.current.set(key, element);
    } else {
      cellRefs.current.delete(key);
    }
  }

  function focusGridCell(nextCoord: GridCoordinate) {
    const clamped = clampCoordinate(nextCoord, document.qubitCount, document.stepCount);
    setFocusedCell(clamped);
    const key = `${clamped.qubit}-${clamped.step}`;
    cellRefs.current.get(key)?.focus();
  }

  function handleCellKeyDown(
    event: KeyboardEvent<HTMLButtonElement>,
    qubit: number,
    step: number,
    placedGate: PlacedGate | undefined,
  ) {
    if (event.key === "Escape") {
      event.preventDefault();
      onEscapeAction();
      return;
    }

    if ((event.key === "Delete" || event.key === "Backspace") && placedGate) {
      event.preventDefault();
      onRemoveGate(placedGate.id);
      return;
    }

    if (event.shiftKey && placedGate) {
      const directionMap: Record<string, ReorderDirection | undefined> = {
        ArrowLeft: "left",
        ArrowRight: "right",
        ArrowUp: "up",
        ArrowDown: "down",
      };
      const direction = directionMap[event.key];
      if (direction) {
        event.preventDefault();
        onReorderGate(placedGate.id, direction);
        const deltaStep = direction === "left" ? -1 : direction === "right" ? 1 : 0;
        const deltaQubit = direction === "up" ? -1 : direction === "down" ? 1 : 0;
        setFocusedCell(
          clampCoordinate(
            { qubit: qubit + deltaQubit, step: step + deltaStep },
            document.qubitCount,
            document.stepCount,
          ),
        );
        return;
      }
    }

    switch (event.key) {
      case "ArrowLeft":
        event.preventDefault();
        focusGridCell({ qubit, step: step - 1 });
        break;
      case "ArrowRight":
        event.preventDefault();
        focusGridCell({ qubit, step: step + 1 });
        break;
      case "ArrowUp":
        event.preventDefault();
        focusGridCell({ qubit: qubit - 1, step });
        break;
      case "ArrowDown":
        event.preventDefault();
        focusGridCell({ qubit: qubit + 1, step });
        break;
      case "Home":
        event.preventDefault();
        focusGridCell({ qubit, step: 0 });
        break;
      case "End":
        event.preventDefault();
        focusGridCell({ qubit, step: document.stepCount - 1 });
        break;
      default:
        break;
    }
  }

  function getDropState(qubit: number, step: number): "valid" | "invalid" | null {
    if (
      !activeDrag ||
      !hoveredDropCell ||
      hoveredDropCell.qubit !== qubit ||
      hoveredDropCell.step !== step
    ) {
      return null;
    }

    if (activeDrag.kind === "palette" && activeDrag.gateType === "CNOT") {
      if (document.qubitCount < 2) {
        return "invalid";
      }
      return findGateSpanningCell(document, qubit, step) ? "invalid" : "valid";
    }

    const preview = buildPreviewGateForPayload(activeDrag, qubit, document);
    if (!preview) {
      return "invalid";
    }

    const check = canPlaceGateAt(document, preview.gate, step, {
      ignoreGateIds: preview.ignoreIds,
    });
    return check.allowed ? "valid" : "invalid";
  }

  const gridStyle = {
    "--cb-step-count": document.stepCount,
  } as CSSProperties;

  return (
    <div
      aria-label="Quantum circuit grid"
      className="cb-grid-wrapper"
      role="grid"
      style={gridStyle}
    >
      <div className="cb-grid-header-row" role="row">
        <div className="cb-step-heading" role="columnheader">
          Wires
        </div>
        {Array.from({ length: document.stepCount }, (_, step) => (
          <div className="cb-step-heading" key={step} role="columnheader">
            Step {step + 1}
          </div>
        ))}
      </div>

      {Array.from({ length: document.qubitCount }, (_, qubit) => {
        const canRemoveWire = document.qubitCount > MIN_QUBIT_COUNT;

        return (
          <div
            aria-label={`Qubit q${qubit}${qubit === 0 ? ", least significant bit" : ""}`}
            className="cb-wire-row"
            key={qubit}
            role="row"
          >
            <div className="cb-wire-label-cell" role="rowheader">
              <div className="cb-wire-name-group">
                <span className="cb-wire-name">q{qubit}</span>
                {qubit === 0 && (
                  <span
                    className="cb-wire-lsb-badge"
                    title="Qubit 0 is the least-significant bit (LSB)"
                  >
                    LSB
                  </span>
                )}
                <span aria-hidden="true" className="cb-wire-ket">
                  |0&gt;
                </span>
              </div>

              <button
                aria-label={`Remove qubit q${qubit}`}
                className="cb-wire-remove-btn"
                disabled={!canRemoveWire}
                onClick={() => onRemoveQubit(qubit)}
                title={
                  canRemoveWire
                    ? `Remove wire q${qubit}`
                    : "At least 1 qubit is required"
                }
                type="button"
              >
                <Trash2 aria-hidden="true" size={13} />
              </button>
            </div>

            {Array.from({ length: document.stepCount }, (_, step) => {
              const placedAtEndpoint = findGateAtCell(document, qubit, step);
              const spanningGate = findGateSpanningCell(document, qubit, step);
              const isFocused =
                activeCoord.qubit === qubit && activeCoord.step === step;
              const isPendingControl =
                pendingCnot !== null &&
                pendingCnot.step === step &&
                pendingCnot.controlQubit === qubit;
              const isPendingValidTarget =
                pendingCnot !== null &&
                pendingCnot.step === step &&
                pendingCnot.controlQubit !== qubit;
              const dropState = getDropState(qubit, step);

              let cnotClasses = "";
              if (spanningGate && isCnotGate(spanningGate.gate)) {
                const { controlQubit, targetQubit } = spanningGate.gate;
                const isReverse = controlQubit > targetQubit;
                cnotClasses += " has-cnot-connector";
                if (isReverse) {
                  cnotClasses += " is-cnot-reverse";
                }
                if (controlQubit === qubit) {
                  cnotClasses += " is-cnot-control";
                } else if (targetQubit === qubit) {
                  cnotClasses += " is-cnot-target";
                }
              }

              const cellClassName = [
                "cb-cell",
                cnotClasses.trim(),
                armedGateType && !spanningGate ? "is-armed-target" : "",
                isPendingValidTarget && !spanningGate ? "is-armed-target" : "",
                isPendingControl ? "is-pending-cnot-control" : "",
                dropState === "valid" ? "is-drop-valid" : "",
                dropState === "invalid" ? "is-drop-invalid" : "",
              ]
                .filter(Boolean)
                .join(" ");

              const emptyAriaLabel = isPendingControl
                ? `CNOT control selected on q${qubit} at step ${step + 1}. Activate to cancel.`
                : isPendingValidTarget
                  ? `Set CNOT target on q${qubit} at step ${step + 1}`
                  : armedGateType
                    ? `Place ${armedGateType} gate on q${qubit} at step ${step + 1}`
                    : `Empty slot q${qubit}, step ${step + 1}`;

              return (
                <div
                  className={cellClassName}
                  data-qubit={qubit}
                  data-step={step}
                  key={step}
                  onDragLeave={() => {
                    if (
                      hoveredDropCell?.qubit === qubit &&
                      hoveredDropCell?.step === step
                    ) {
                      setHoveredDropCell(null);
                    }
                  }}
                  onDragOver={(event) => {
                    event.preventDefault();
                    if (
                      hoveredDropCell?.qubit !== qubit ||
                      hoveredDropCell?.step !== step
                    ) {
                      setHoveredDropCell({ qubit, step });
                    }
                  }}
                  onDrop={(event) => {
                    event.preventDefault();
                    setHoveredDropCell(null);
                    onDropOnCell(event, qubit, step);
                  }}
                  role="gridcell"
                >
                  {placedAtEndpoint ? (
                    <GateTile
                      buttonRef={(el) => setCellRef(qubit, step, el)}
                      isSelected={selectedGateId === placedAtEndpoint.id}
                      onDragEnd={() => {
                        setHoveredDropCell(null);
                        onDragEnd();
                      }}
                      onDragStart={onDragStartPlacedGate}
                      onKeyDown={(event) =>
                        handleCellKeyDown(event, qubit, step, placedAtEndpoint)
                      }
                      onSelect={(gateId) => {
                        setFocusedCell({ qubit, step });
                        onSelectGate(gateId);
                      }}
                      placedGate={placedAtEndpoint}
                      qubit={qubit}
                      tabIndex={isFocused ? 0 : -1}
                    />
                  ) : (
                    <button
                      aria-label={emptyAriaLabel}
                      className="cb-cell-button"
                      onClick={() => {
                        setFocusedCell({ qubit, step });
                        onActivateEmptyCell(qubit, step);
                      }}
                      onKeyDown={(event) =>
                        handleCellKeyDown(event, qubit, step, undefined)
                      }
                      ref={(el) => setCellRef(qubit, step, el)}
                      tabIndex={isFocused ? 0 : -1}
                      type="button"
                    >
                      {isPendingControl ? (
                        <span aria-hidden="true" className="cb-cnot-control-dot" />
                      ) : null}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}
