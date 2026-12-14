import type { DragEvent, KeyboardEvent } from "react";
import {
  formatRotationAngle,
  isCnotGate,
  isRotationGate,
  type PlacedGate,
} from "../model";

export interface GateTileProps {
  readonly placedGate: PlacedGate;
  readonly qubit: number;
  readonly isSelected: boolean;
  readonly tabIndex: number;
  readonly buttonRef?: (element: HTMLButtonElement | null) => void;
  readonly onSelect: (gateId: string) => void;
  readonly onDragStart: (
    event: DragEvent<HTMLButtonElement>,
    placedGate: PlacedGate,
  ) => void;
  readonly onDragEnd: () => void;
  readonly onKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => void;
}

function getRotationDisplayName(type: "RX" | "RY" | "RZ"): string {
  switch (type) {
    case "RX":
      return "Rx";
    case "RY":
      return "Ry";
    case "RZ":
      return "Rz";
  }
}

export function GateTile({
  placedGate,
  qubit,
  isSelected,
  tabIndex,
  buttonRef,
  onSelect,
  onDragStart,
  onDragEnd,
  onKeyDown,
}: GateTileProps) {
  const { gate, step } = placedGate;
  const stepLabel = step + 1;

  if (isCnotGate(gate)) {
    const isControl = gate.controlQubit === qubit;
    const roleLabel = isControl ? "control" : "target";
    const ariaLabel = `CNOT ${roleLabel} on q${qubit} (control q${gate.controlQubit}, target q${gate.targetQubit}) at step ${stepLabel}`;

    return (
      <button
        aria-label={ariaLabel}
        aria-pressed={isSelected}
        className={`cb-gate-tile cb-gate-tile--cnot-node${isSelected ? " is-selected" : ""}`}
        draggable
        onClick={() => onSelect(placedGate.id)}
        onDragEnd={onDragEnd}
        onDragStart={(event) => onDragStart(event, placedGate)}
        onKeyDown={onKeyDown}
        ref={buttonRef}
        tabIndex={tabIndex}
        type="button"
      >
        {isControl ? (
          <span aria-hidden="true" className="cb-cnot-control-dot" />
        ) : (
          <span aria-hidden="true" className="cb-cnot-target-cross">
            +
          </span>
        )}
      </button>
    );
  }

  if (isRotationGate(gate)) {
    const formattedAngle = formatRotationAngle(gate.angleRadians);
    const shortName = getRotationDisplayName(gate.type);

    return (
      <button
        aria-label={`${shortName}(${formattedAngle}) gate on q${qubit} at step ${stepLabel}`}
        aria-pressed={isSelected}
        className={`cb-gate-tile cb-gate-tile--rotation${isSelected ? " is-selected" : ""}`}
        draggable
        onClick={() => onSelect(placedGate.id)}
        onDragEnd={onDragEnd}
        onDragStart={(event) => onDragStart(event, placedGate)}
        onKeyDown={onKeyDown}
        ref={buttonRef}
        tabIndex={tabIndex}
        type="button"
      >
        <span>{shortName}</span>
        <span className="cb-gate-angle">{formattedAngle}</span>
      </button>
    );
  }

  return (
    <button
      aria-label={`${gate.type} gate on q${qubit} at step ${stepLabel}`}
      aria-pressed={isSelected}
      className={`cb-gate-tile cb-gate-tile--fixed${isSelected ? " is-selected" : ""}`}
      draggable
      onClick={() => onSelect(placedGate.id)}
      onDragEnd={onDragEnd}
      onDragStart={(event) => onDragStart(event, placedGate)}
      onKeyDown={onKeyDown}
      ref={buttonRef}
      tabIndex={tabIndex}
      type="button"
    >
      <span>{gate.type}</span>
    </button>
  );
}
