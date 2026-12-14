import type { Circuit, QuantumGate } from "../../../types";
import {
  type CircuitDocument,
  DEFAULT_STEP_COUNT,
  getGateSpanRange,
  isCnotGate,
  isRotationGate,
  MAX_QUBIT_COUNT,
  MIN_QUBIT_COUNT,
  type PlacedGate,
} from "./types";
import { validateCircuit } from "./validation";

export function cloneGate(gate: QuantumGate): QuantumGate {
  if (isCnotGate(gate)) {
    return {
      type: "CNOT",
      controlQubit: gate.controlQubit,
      targetQubit: gate.targetQubit,
    };
  }
  if (isRotationGate(gate)) {
    return {
      type: gate.type,
      qubit: gate.qubit,
      angleRadians: gate.angleRadians,
    };
  }
  return {
    type: gate.type,
    qubit: gate.qubit,
  };
}

export function sortPlacedGates(gates: readonly PlacedGate[]): PlacedGate[] {
  return [...gates].sort((a, b) => {
    if (a.step !== b.step) {
      return a.step - b.step;
    }
    const spanA = getGateSpanRange(a.gate);
    const spanB = getGateSpanRange(b.gate);
    if (spanA.minQubit !== spanB.minQubit) {
      return spanA.minQubit - spanB.minQubit;
    }
    if (spanA.maxQubit !== spanB.maxQubit) {
      return spanA.maxQubit - spanB.maxQubit;
    }
    return a.id.localeCompare(b.id);
  });
}

export function toCircuit(document: CircuitDocument): Circuit {
  const ordered = sortPlacedGates(document.gates);
  return {
    qubitCount: document.qubitCount,
    operations: ordered.map((placed) => ({
      gate: cloneGate(placed.gate),
    })),
  };
}

export interface FromCircuitOptions {
  readonly minStepCount?: number;
  readonly idPrefix?: string;
}

/**
 * Converts a canonical `Circuit` into a step-column `CircuitDocument` without
 * permuting operation order when re-exported via `toCircuit`.
 */
export function fromCircuit(
  circuit: Circuit,
  options: FromCircuitOptions = {},
): CircuitDocument {
  const minStepCount = options.minStepCount ?? DEFAULT_STEP_COUNT;
  const idPrefix = options.idPrefix ?? "gate";

  if (
    !Number.isInteger(circuit.qubitCount) ||
    circuit.qubitCount < MIN_QUBIT_COUNT ||
    circuit.qubitCount > MAX_QUBIT_COUNT
  ) {
    throw new RangeError(
      `Circuit qubitCount must be an integer between ${MIN_QUBIT_COUNT} and ${MAX_QUBIT_COUNT}.`,
    );
  }

  const validation = validateCircuit(circuit);
  if (!validation.isValid) {
    throw new RangeError(validation.errors[0]?.message ?? "Invalid circuit.");
  }

  const nextStepForQubit = Array.from({ length: circuit.qubitCount }, () => 0);
  const highestMinQubitInStep = new Map<number, number>();
  const placedGates: PlacedGate[] = [];
  let maxOccupiedStep = -1;

  circuit.operations.forEach((operation, index) => {
    const gate = cloneGate(operation.gate);
    const { minQubit, maxQubit } = getGateSpanRange(gate);

    let step = 0;
    for (let qubit = minQubit; qubit <= maxQubit; qubit += 1) {
      step = Math.max(step, nextStepForQubit[qubit] ?? 0);
    }

    // Keep same-step gates strictly ascending by minQubit so toCircuit preserves exact array order.
    while (true) {
      const priorMin = highestMinQubitInStep.get(step);
      if (priorMin === undefined || minQubit > priorMin) {
        break;
      }
      step += 1;
    }

    placedGates.push({
      id: `${idPrefix}-${index + 1}`,
      step,
      gate,
    });

    highestMinQubitInStep.set(step, minQubit);
    for (let qubit = minQubit; qubit <= maxQubit; qubit += 1) {
      nextStepForQubit[qubit] = step + 1;
    }
    maxOccupiedStep = Math.max(maxOccupiedStep, step);
  });

  return {
    qubitCount: circuit.qubitCount,
    stepCount: Math.max(minStepCount, maxOccupiedStep + 1, 1),
    gates: placedGates,
  };
}
