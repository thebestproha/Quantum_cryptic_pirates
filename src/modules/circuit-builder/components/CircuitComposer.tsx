import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Eraser,
  Plus,
  Redo2,
  RotateCcw,
  Trash2,
  Undo2,
} from "lucide-react";
import { useEffect, useReducer, useRef, useState, type DragEvent } from "react";
import { Button, Panel, StatusIndicator } from "../../../components/ui";
import type {
  Circuit,
  QuantumGate,
  QuantumSimulator,
  QuantumState,
  SimulationRequest,
  SimulationResponse,
} from "../../../types";
import "../circuit-builder.css";
import {
  canPlaceGateAt,
  canRedo,
  canUndo,
  type CircuitDocument,
  composerReducer,
  createComposerState,
  DEFAULT_ROTATION_ANGLE_RADIANS,
  findGateSpanningCell,
  formatRotationAngle,
  getGateSpanRange,
  isCnotGate,
  isRotationGate,
  MAX_QUBIT_COUNT,
  MIN_QUBIT_COUNT,
  type PlacedGate,
  toCircuit,
  validateCircuitDocument,
} from "../model";
import { CircuitGrid, GATE_DRAG_MIME_TYPE, type GateDragPayload } from "./CircuitGrid";
import { CnotInspector } from "./CnotInspector";
import { DevFixturePanel } from "./DevFixturePanel";
import { ExecutionPanel } from "./ExecutionPanel";
import { GatePalette } from "./GatePalette";
import { RotationParameterEditor } from "./RotationParameterEditor";
import { ValidationSummaryPanel } from "./ValidationSummaryPanel";

export interface CircuitComposerProps {
  readonly initialCircuit?: Circuit;
  readonly onCircuitChange?: (circuit: Circuit) => void;
  readonly simulator?: QuantumSimulator;
  readonly initialState?: QuantumState;
  readonly onSimulationResponse?: (
    response: SimulationResponse,
    request: SimulationRequest,
  ) => void;
  readonly enableDevFixtures?: boolean;
  readonly className?: string;
}

function createGateForType(
  gateType: QuantumGate["type"],
  qubit: number,
): Exclude<QuantumGate, { readonly type: "CNOT" }> {
  if (gateType === "RX" || gateType === "RY" || gateType === "RZ") {
    return {
      type: gateType,
      qubit,
      angleRadians: DEFAULT_ROTATION_ANGLE_RADIANS,
    };
  }
  if (gateType === "CNOT") {
    throw new Error("CNOT gates require control and target qubits.");
  }
  return {
    type: gateType,
    qubit,
  };
}

function parseDragPayload(
  event: DragEvent<HTMLElement>,
  fallback: GateDragPayload | null,
): GateDragPayload | null {
  try {
    const raw = event.dataTransfer?.getData(GATE_DRAG_MIME_TYPE);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<GateDragPayload>;
      if (parsed.kind === "palette" && typeof parsed.gateType === "string") {
        return { kind: "palette", gateType: parsed.gateType };
      }
      if (parsed.kind === "placed" && typeof parsed.gateId === "string") {
        return { kind: "placed", gateId: parsed.gateId };
      }
    }
  } catch {
    // Ignore malformed drag payload and fall back to internal drag state.
  }
  return fallback;
}

function describePlacedGate(placed: PlacedGate): string {
  const { gate, step } = placed;
  if (isCnotGate(gate)) {
    return `CNOT (control q${gate.controlQubit}, target q${gate.targetQubit}) at step ${step + 1}`;
  }
  if (isRotationGate(gate)) {
    return `${gate.type}(${formatRotationAngle(gate.angleRadians)}) on q${gate.qubit} at step ${step + 1}`;
  }
  return `${gate.type} on q${gate.qubit} at step ${step + 1}`;
}

export function CircuitComposer({
  initialCircuit,
  onCircuitChange,
  simulator,
  initialState,
  onSimulationResponse,
  enableDevFixtures = import.meta.env.DEV,
  className = "",
}: CircuitComposerProps) {
  const [state, dispatch] = useReducer(
    composerReducer,
    { initialCircuit },
    createComposerState,
  );
  const [armedGateType, setArmedGateType] = useState<QuantumGate["type"] | null>(null);
  const [activeDrag, setActiveDrag] = useState<GateDragPayload | null>(null);
  const [lastExecution, setLastExecution] = useState<{
    readonly document: CircuitDocument;
    readonly response: SimulationResponse;
  } | null>(null);
  const [statusMessage, setStatusMessage] = useState<string>(
    "Select or drag a gate from the palette onto a qubit wire.",
  );

  const prevPresentRef = useRef(state.present);
  useEffect(() => {
    if (prevPresentRef.current !== state.present) {
      prevPresentRef.current = state.present;
      onCircuitChange?.(toCircuit(state.present));
    }
  }, [onCircuitChange, state.present]);

  const validation = validateCircuitDocument(state.present);
  const selectedGate =
    state.selectedGateId !== null
      ? (state.present.gates.find((item) => item.id === state.selectedGateId) ?? null)
      : null;

  const effectiveArmedGate =
    armedGateType === "CNOT" && state.present.qubitCount < 2 ? null : armedGateType;

  function placePaletteGateAt(
    gateType: QuantumGate["type"],
    qubit: number,
    step: number,
  ) {
    if (gateType === "CNOT") {
      if (state.present.qubitCount < 2) {
        setStatusMessage("CNOT requires at least 2 qubits.");
        return;
      }
      if (findGateSpanningCell(state.present, qubit, step)) {
        setStatusMessage(
          `Slot q${qubit}, step ${step + 1} is already occupied; choose an empty slot for CNOT control.`,
        );
        return;
      }
      dispatch({ type: "START_CNOT_PLACEMENT", step, controlQubit: qubit });
      setStatusMessage(
        `CNOT control placed on q${qubit} at step ${step + 1}. Select a different target wire in step ${step + 1}, or press Escape to cancel.`,
      );
      return;
    }

    const candidate = createGateForType(gateType, qubit);
    const check = canPlaceGateAt(state.present, candidate, step);
    if (!check.allowed) {
      setStatusMessage(check.reason ?? "Cannot place gate in that slot.");
      return;
    }

    dispatch({ type: "PLACE_GATE", gate: candidate, step });
    setStatusMessage(`Placed ${gateType} on q${qubit} at step ${step + 1}.`);
  }

  function handleActivateEmptyCell(qubit: number, step: number) {
    if (state.pendingCnot) {
      if (step !== state.pendingCnot.step) {
        setStatusMessage(
          `Select target wire in step ${state.pendingCnot.step + 1}, or press Escape to cancel CNOT placement.`,
        );
        return;
      }
      if (qubit === state.pendingCnot.controlQubit) {
        dispatch({ type: "CANCEL_CNOT_PLACEMENT" });
        setStatusMessage("Cancelled CNOT placement.");
        return;
      }

      const candidate: QuantumGate = {
        type: "CNOT",
        controlQubit: state.pendingCnot.controlQubit,
        targetQubit: qubit,
      };
      const check = canPlaceGateAt(state.present, candidate, step);
      if (!check.allowed) {
        setStatusMessage(
          check.reason ?? "Cannot complete CNOT across an occupied wire span.",
        );
        return;
      }

      dispatch({ type: "COMPLETE_CNOT_PLACEMENT", targetQubit: qubit });
      setStatusMessage(
        `Placed CNOT (control q${state.pendingCnot.controlQubit}, target q${qubit}) at step ${step + 1}.`,
      );
      return;
    }

    if (effectiveArmedGate) {
      placePaletteGateAt(effectiveArmedGate, qubit, step);
      return;
    }

    dispatch({ type: "SELECT_GATE", gateId: null });
    setStatusMessage(
      `Focused empty slot q${qubit}, step ${step + 1}. Select a gate in the palette to place it here.`,
    );
  }

  function handleToggleArmGate(gateType: QuantumGate["type"]) {
    if (gateType === "CNOT" && state.present.qubitCount < 2) {
      setStatusMessage("CNOT requires at least 2 qubits.");
      return;
    }
    dispatch({ type: "CANCEL_CNOT_PLACEMENT" });
    setArmedGateType((current) => {
      const next = current === gateType ? null : gateType;
      setStatusMessage(
        next
          ? `${next} selected. Activate any open wire slot on the grid to place it.`
          : "Gate selection cleared.",
      );
      return next;
    });
  }

  function handleDragStartPaletteGate(
    event: DragEvent<HTMLButtonElement>,
    gateType: QuantumGate["type"],
  ) {
    const payload: GateDragPayload = { kind: "palette", gateType };
    setActiveDrag(payload);
    if (event.dataTransfer) {
      event.dataTransfer.effectAllowed = "copy";
      event.dataTransfer.setData(GATE_DRAG_MIME_TYPE, JSON.stringify(payload));
    }
  }

  function handleDragStartPlacedGate(
    event: DragEvent<HTMLButtonElement>,
    placedGate: PlacedGate,
  ) {
    const payload: GateDragPayload = { kind: "placed", gateId: placedGate.id };
    setActiveDrag(payload);
    if (event.dataTransfer) {
      event.dataTransfer.effectAllowed = "move";
      event.dataTransfer.setData(GATE_DRAG_MIME_TYPE, JSON.stringify(payload));
    }
  }

  function handleDropOnCell(
    event: DragEvent<HTMLDivElement>,
    qubit: number,
    step: number,
  ) {
    const payload = parseDragPayload(event, activeDrag);
    setActiveDrag(null);
    if (!payload) {
      return;
    }

    if (payload.kind === "palette") {
      placePaletteGateAt(payload.gateType, qubit, step);
      return;
    }

    const existing = state.present.gates.find((item) => item.id === payload.gateId);
    if (!existing) {
      return;
    }

    let nextGate: QuantumGate;
    if (isCnotGate(existing.gate)) {
      const offset = existing.gate.targetQubit - existing.gate.controlQubit;
      nextGate = {
        type: "CNOT",
        controlQubit: qubit,
        targetQubit: qubit + offset,
      };
    } else {
      nextGate = { ...existing.gate, qubit };
    }

    const check = canPlaceGateAt(state.present, nextGate, step, {
      ignoreGateIds: [existing.id],
    });
    if (!check.allowed) {
      setStatusMessage(check.reason ?? "Cannot move gate to that slot.");
      return;
    }

    dispatch({ type: "MOVE_GATE", gateId: existing.id, step, gate: nextGate });
    setStatusMessage(`Moved ${existing.gate.type} to step ${step + 1}.`);
  }

  function handleEscapeAction() {
    if (state.pendingCnot) {
      dispatch({ type: "CANCEL_CNOT_PLACEMENT" });
      setStatusMessage("Cancelled CNOT placement.");
      return;
    }
    if (armedGateType) {
      setArmedGateType(null);
      setStatusMessage("Cleared armed palette gate.");
      return;
    }
    if (state.selectedGateId) {
      dispatch({ type: "SELECT_GATE", gateId: null });
      setStatusMessage("Cleared gate selection.");
    }
  }

  function handleRunCircuit() {
    if (!simulator || !validation.isValid) {
      return;
    }
    const circuit = toCircuit(state.present);
    const request: SimulationRequest = initialState
      ? { circuit, initialState }
      : { circuit };
    const response = simulator.simulate(request);
    setLastExecution({ document: state.present, response });
    onSimulationResponse?.(response, request);
    setStatusMessage(
      response.ok
        ? `Executed ${circuit.operations.length} operation(s) via QuantumSimulator.`
        : `Simulation failed: ${response.error.message}`,
    );
  }

  return (
    <div className={`cb-composer ${className}`.trim()}>
      <Panel aria-labelledby="cb-composer-title" className="cb-panel">
        <div className="cb-header">
          <div className="cb-header-copy">
            <h2 className="cb-title" id="cb-composer-title">
              Circuit Composer
            </h2>
            <p className="cb-subtitle">
              {state.present.qubitCount}{" "}
              {state.present.qubitCount === 1 ? "qubit" : "qubits"} ·{" "}
              {state.present.gates.length}{" "}
              {state.present.gates.length === 1 ? "gate" : "gates"} · Little-endian
              register (q0 is LSB)
            </p>
          </div>

          <div aria-label="Circuit controls" className="cb-toolbar" role="toolbar">
            <div className="cb-toolbar-group">
              <Button
                disabled={state.present.qubitCount >= MAX_QUBIT_COUNT}
                onClick={() => {
                  dispatch({ type: "ADD_QUBIT" });
                  setStatusMessage(
                    `Added qubit q${state.present.qubitCount} (${state.present.qubitCount + 1} total).`,
                  );
                }}
                size="small"
                variant="secondary"
              >
                <Plus aria-hidden="true" size={14} />
                Add qubit
              </Button>
              <Button
                disabled={state.present.qubitCount <= MIN_QUBIT_COUNT}
                onClick={() => {
                  const removed = state.present.qubitCount - 1;
                  dispatch({ type: "REMOVE_QUBIT", qubitIndex: removed });
                  setStatusMessage(`Removed qubit q${removed}.`);
                }}
                size="small"
                variant="secondary"
              >
                Remove qubit
              </Button>
              <Button
                onClick={() => {
                  dispatch({ type: "ADD_STEP" });
                  setStatusMessage(
                    `Added step ${state.present.stepCount + 1} to the circuit grid.`,
                  );
                }}
                size="small"
                variant="ghost"
              >
                <Plus aria-hidden="true" size={14} />
                Add step
              </Button>
            </div>

            <div className="cb-toolbar-group">
              <Button
                disabled={!canUndo(state)}
                onClick={() => {
                  dispatch({ type: "UNDO" });
                  setStatusMessage("Undid last circuit edit.");
                }}
                size="small"
                variant="secondary"
              >
                <Undo2 aria-hidden="true" size={14} />
                Undo
              </Button>
              <Button
                disabled={!canRedo(state)}
                onClick={() => {
                  dispatch({ type: "REDO" });
                  setStatusMessage("Redid circuit edit.");
                }}
                size="small"
                variant="secondary"
              >
                <Redo2 aria-hidden="true" size={14} />
                Redo
              </Button>
            </div>

            <div className="cb-toolbar-group">
              <Button
                disabled={state.present.gates.length === 0}
                onClick={() => {
                  dispatch({ type: "CLEAR_CIRCUIT" });
                  setStatusMessage("Cleared all gates from the circuit.");
                }}
                size="small"
                variant="secondary"
              >
                <Eraser aria-hidden="true" size={14} />
                Clear
              </Button>
              <Button
                onClick={() => {
                  dispatch({ type: "RESET_CIRCUIT" });
                  setArmedGateType(null);
                  setStatusMessage("Reset circuit to its initial baseline.");
                }}
                size="small"
                variant="ghost"
              >
                <RotateCcw aria-hidden="true" size={14} />
                Reset
              </Button>
            </div>
          </div>
        </div>
      </Panel>

      <Panel className="cb-panel">
        <GatePalette
          armedGateType={effectiveArmedGate}
          onDragEnd={() => setActiveDrag(null)}
          onDragStartPaletteGate={handleDragStartPaletteGate}
          onToggleArmGate={handleToggleArmGate}
          qubitCount={state.present.qubitCount}
        />
      </Panel>

      <Panel aria-label="Circuit workspace" className="cb-panel">
        <CircuitGrid
          activeDrag={activeDrag}
          armedGateType={effectiveArmedGate}
          document={state.present}
          onActivateEmptyCell={handleActivateEmptyCell}
          onDragEnd={() => setActiveDrag(null)}
          onDragStartPlacedGate={handleDragStartPlacedGate}
          onDropOnCell={handleDropOnCell}
          onEscapeAction={handleEscapeAction}
          onRemoveGate={(gateId) => {
            dispatch({ type: "REMOVE_GATE", gateId });
            setStatusMessage("Removed gate from circuit.");
          }}
          onRemoveQubit={(qubitIndex) => {
            dispatch({ type: "REMOVE_QUBIT", qubitIndex });
            setStatusMessage(`Removed wire q${qubitIndex} and updated qubit indices.`);
          }}
          onReorderGate={(gateId, direction) => {
            dispatch({ type: "REORDER_GATE", gateId, direction });
            setStatusMessage(`Moved selected gate ${direction}.`);
          }}
          onSelectGate={(gateId) => {
            dispatch({ type: "SELECT_GATE", gateId });
            const target = state.present.gates.find((item) => item.id === gateId);
            if (target) {
              setStatusMessage(`Selected ${describePlacedGate(target)}.`);
            }
          }}
          pendingCnot={state.pendingCnot}
          selectedGateId={state.selectedGateId}
        />
      </Panel>

      {selectedGate &&
        (() => {
          const selectedSpan = getGateSpanRange(selectedGate.gate);
          return (
            <div
              aria-label="Selected gate actions"
              className="cb-selection-bar"
              role="region"
            >
              <p className="cb-status-message">
                Selected: <strong>{describePlacedGate(selectedGate)}</strong>
              </p>
              <div className="cb-selection-actions">
                <Button
                  aria-label="Move selected gate left"
                  disabled={selectedGate.step === 0}
                  onClick={() =>
                    dispatch({
                      type: "REORDER_GATE",
                      gateId: selectedGate.id,
                      direction: "left",
                    })
                  }
                  size="small"
                  variant="secondary"
                >
                  <ArrowLeft aria-hidden="true" size={14} />
                  Left
                </Button>
                <Button
                  aria-label="Move selected gate right"
                  disabled={selectedGate.step >= state.present.stepCount - 1}
                  onClick={() =>
                    dispatch({
                      type: "REORDER_GATE",
                      gateId: selectedGate.id,
                      direction: "right",
                    })
                  }
                  size="small"
                  variant="secondary"
                >
                  <ArrowRight aria-hidden="true" size={14} />
                  Right
                </Button>
                <Button
                  aria-label="Move selected gate up"
                  disabled={selectedSpan.minQubit === 0}
                  onClick={() =>
                    dispatch({
                      type: "REORDER_GATE",
                      gateId: selectedGate.id,
                      direction: "up",
                    })
                  }
                  size="small"
                  variant="secondary"
                >
                  <ArrowUp aria-hidden="true" size={14} />
                  Up
                </Button>
                <Button
                  aria-label="Move selected gate down"
                  disabled={selectedSpan.maxQubit >= state.present.qubitCount - 1}
                  onClick={() =>
                    dispatch({
                      type: "REORDER_GATE",
                      gateId: selectedGate.id,
                      direction: "down",
                    })
                  }
                  size="small"
                  variant="secondary"
                >
                  <ArrowDown aria-hidden="true" size={14} />
                  Down
                </Button>
                <Button
                  aria-label="Delete selected gate"
                  onClick={() => {
                    dispatch({ type: "REMOVE_GATE", gateId: selectedGate.id });
                    setStatusMessage("Removed selected gate.");
                  }}
                  size="small"
                  variant="secondary"
                >
                  <Trash2 aria-hidden="true" size={14} />
                  Delete
                </Button>
              </div>
            </div>
          );
        })()}

      <div className="cb-details-grid">
        <Panel aria-labelledby="cb-inspector-heading" className="cb-panel">
          <div className="cb-inspector-card">
            <h3 className="cb-section-label" id="cb-inspector-heading">
              Gate Inspector
            </h3>
            {selectedGate ? (
              isRotationGate(selectedGate.gate) ? (
                <RotationParameterEditor
                  onUpdateAngle={(gateId, angleRadians) => {
                    dispatch({
                      type: "UPDATE_ROTATION_ANGLE",
                      gateId,
                      angleRadians,
                    });
                    setStatusMessage(
                      `Updated ${selectedGate.gate.type} angle to ${formatRotationAngle(angleRadians)} (${angleRadians.toFixed(4)} rad).`,
                    );
                  }}
                  placedGate={{ ...selectedGate, gate: selectedGate.gate }}
                />
              ) : isCnotGate(selectedGate.gate) ? (
                <CnotInspector
                  document={state.present}
                  onSwapDirection={(gateId) => {
                    dispatch({ type: "SWAP_CNOT_DIRECTION", gateId });
                    setStatusMessage("Swapped CNOT control and target qubits.");
                  }}
                  onUpdateCnotQubits={(gateId, controlQubit, targetQubit) => {
                    dispatch({
                      type: "UPDATE_CNOT_QUBITS",
                      gateId,
                      controlQubit,
                      targetQubit,
                    });
                    setStatusMessage(
                      `Updated CNOT to control q${controlQubit}, target q${targetQubit}.`,
                    );
                  }}
                  placedGate={{ ...selectedGate, gate: selectedGate.gate }}
                />
              ) : (
                <div className="cb-inspector-card">
                  <div className="cb-inspector-heading">
                    <span className="cb-inspector-badge cb-inspector-badge--fixed">
                      {selectedGate.gate.type}
                    </span>
                    <span className="cb-inspector-meta">
                      Qubit q{selectedGate.gate.qubit} · Step {selectedGate.step + 1}
                    </span>
                  </div>
                  <p className="cb-inspector-meta">
                    Fixed single-qubit gate with no tunable angle parameter.
                  </p>
                </div>
              )
            ) : (
              <p className="cb-inspector-meta">
                Select a placed gate on the grid to edit rotation angles or CNOT
                control/target wires.
              </p>
            )}
          </div>
        </Panel>

        <Panel className="cb-panel">
          <ValidationSummaryPanel
            operationCount={state.present.gates.length}
            qubitCount={state.present.qubitCount}
            validation={validation}
          />
        </Panel>
      </div>

      <Panel className="cb-panel">
        <ExecutionPanel
          isCircuitValid={validation.isValid}
          isStale={lastExecution !== null && lastExecution.document !== state.present}
          lastResponse={lastExecution?.response ?? null}
          onRunCircuit={handleRunCircuit}
          simulator={simulator}
        />
      </Panel>

      {import.meta.env.DEV && enableDevFixtures ? (
        <Panel className="cb-panel cb-dev-panel-shell">
          <DevFixturePanel
            currentCircuit={toCircuit(state.present)}
            onLoadFixtureCircuit={(circuit, label) => {
              dispatch({ type: "LOAD_CIRCUIT", circuit });
              setArmedGateType(null);
              setStatusMessage(`Loaded fixture circuit (${label}).`);
            }}
          />
        </Panel>
      ) : null}

      <div aria-live="polite" className="cb-status-bar" role="status">
        <StatusIndicator
          label={validation.isValid ? "Circuit valid" : "Circuit invalid"}
          status={validation.isValid ? "ready" : "error"}
        />
        <p className="cb-status-message">{statusMessage}</p>
      </div>
    </div>
  );
}
