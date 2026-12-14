import type { DragEvent } from "react";
import type { QuantumGate } from "../../../types";
import { GATE_PALETTE_DEFINITIONS, type GatePaletteDefinition } from "../model";

export interface GatePaletteProps {
  readonly armedGateType: QuantumGate["type"] | null;
  readonly qubitCount: number;
  readonly onToggleArmGate: (gateType: QuantumGate["type"]) => void;
  readonly onDragStartPaletteGate: (
    event: DragEvent<HTMLButtonElement>,
    gateType: QuantumGate["type"],
  ) => void;
  readonly onDragEnd: () => void;
}

function getCategoryLabel(category: GatePaletteDefinition["category"]): string {
  switch (category) {
    case "fixed":
      return "Single-qubit";
    case "rotation":
      return "Rotation (rad)";
    case "two-qubit":
      return "2-qubit";
  }
}

export function GatePalette({
  armedGateType,
  qubitCount,
  onToggleArmGate,
  onDragStartPaletteGate,
  onDragEnd,
}: GatePaletteProps) {
  return (
    <section aria-labelledby="cb-palette-heading" className="cb-palette">
      <div className="cb-palette-header">
        <h3 className="cb-section-label" id="cb-palette-heading">
          Gate Palette
        </h3>
        <p className="cb-palette-hint">
          Drag a gate onto a wire slot, or select a gate and press Enter/Space on the
          circuit grid.
        </p>
      </div>

      <div aria-label="Quantum gates" className="cb-palette-grid" role="toolbar">
        {GATE_PALETTE_DEFINITIONS.map((definition) => {
          const isArmed = armedGateType === definition.type;
          const isCnotDisabled = definition.type === "CNOT" && qubitCount < 2;

          return (
            <button
              aria-label={`${definition.label} (${definition.shortName}) gate${isCnotDisabled ? ", requires at least 2 qubits" : ""}`}
              aria-pressed={isArmed}
              className={`cb-palette-item${isArmed ? " is-armed" : ""}`}
              disabled={isCnotDisabled}
              draggable={!isCnotDisabled}
              key={definition.type}
              onClick={() => onToggleArmGate(definition.type)}
              onDragEnd={onDragEnd}
              onDragStart={(event) => onDragStartPaletteGate(event, definition.type)}
              title={definition.description}
              type="button"
            >
              <span
                aria-hidden="true"
                className={`cb-palette-symbol cb-palette-symbol--${definition.category}`}
              >
                {definition.shortName}
              </span>
              <span className="cb-palette-meta">
                <span className="cb-palette-name">{definition.label}</span>
                <span className="cb-palette-kind">
                  {getCategoryLabel(definition.category)}
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
