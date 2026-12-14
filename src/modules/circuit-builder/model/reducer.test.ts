import { describe, expect, it } from "vitest";
import { exampleTwoQubitCircuit } from "../../../dev/quantum-fixtures";
import { toCircuit } from "./circuit-conversion";
import {
  canRedo,
  canUndo,
  composerReducer,
  createComposerState,
  findGateAtCell,
  findGateSpanningCell,
} from "./reducer";
import {
  DEFAULT_QUBIT_COUNT,
  DEFAULT_STEP_COUNT,
  MAX_QUBIT_COUNT,
  MIN_QUBIT_COUNT,
} from "./types";

describe("composerReducer", () => {
  it("initializes with 2 qubits and 8 steps by default", () => {
    const state = createComposerState();
    expect(state.present.qubitCount).toBe(DEFAULT_QUBIT_COUNT);
    expect(state.present.stepCount).toBe(DEFAULT_STEP_COUNT);
    expect(state.present.gates).toEqual([]);
    expect(canUndo(state)).toBe(false);
    expect(canRedo(state)).toBe(false);
  });

  it("places, moves, and removes single-qubit and rotation gates", () => {
    let state = createComposerState();

    state = composerReducer(state, {
      type: "PLACE_GATE",
      gate: { type: "H", qubit: 0 },
      step: 0,
    });
    const firstId = state.selectedGateId!;
    expect(firstId).toBe("gate-1");

    state = composerReducer(state, {
      type: "PLACE_GATE",
      gate: { type: "RY", qubit: 1, angleRadians: Math.PI / 2 },
      step: 0,
    });
    expect(state.present.gates).toHaveLength(2);
    expect(findGateAtCell(state.present, 0, 0)?.gate.type).toBe("H");
    expect(findGateAtCell(state.present, 1, 0)?.gate.type).toBe("RY");

    // Rejects overlapping gate placement in the same cell
    const beforeCollision = state;
    state = composerReducer(state, {
      type: "PLACE_GATE",
      gate: { type: "X", qubit: 0 },
      step: 0,
    });
    expect(state).toBe(beforeCollision);

    // Expands stepCount when placing past the end
    state = composerReducer(state, {
      type: "PLACE_GATE",
      gate: { type: "Z", qubit: 0 },
      step: 9,
    });
    expect(state.present.stepCount).toBe(10);

    // Moves gate to another step and wire
    state = composerReducer(state, {
      type: "MOVE_GATE",
      gateId: firstId,
      step: 2,
      gate: { type: "H", qubit: 1 },
    });
    expect(findGateAtCell(state.present, 1, 2)?.id).toBe(firstId);

    state = composerReducer(state, { type: "REMOVE_GATE", gateId: firstId });
    expect(findGateAtCell(state.present, 1, 2)).toBeUndefined();
  });

  it("supports two-step CNOT placement, direction swap, and span protection", () => {
    let state = createComposerState({ qubitCount: 3 });

    state = composerReducer(state, {
      type: "START_CNOT_PLACEMENT",
      step: 1,
      controlQubit: 2,
    });
    expect(state.pendingCnot).toEqual({ step: 1, controlQubit: 2 });

    // Selecting control === target keeps pending placement active
    const sameTargetState = composerReducer(state, {
      type: "COMPLETE_CNOT_PLACEMENT",
      targetQubit: 2,
    });
    expect(sameTargetState).toBe(state);
    expect(sameTargetState.pendingCnot).toEqual({ step: 1, controlQubit: 2 });

    // Valid target completes reverse-direction CNOT (control=q2, target=q0)
    state = composerReducer(state, {
      type: "COMPLETE_CNOT_PLACEMENT",
      targetQubit: 0,
    });
    expect(state.pendingCnot).toBeNull();
    expect(state.present.gates[0]?.gate).toEqual({
      type: "CNOT",
      controlQubit: 2,
      targetQubit: 0,
    });

    // Intermediate wire q1 is spanned by the CNOT vertical connector
    expect(findGateAtCell(state.present, 1, 1)).toBeUndefined();
    expect(findGateSpanningCell(state.present, 1, 1)?.id).toBe("gate-1");

    // Cannot place another gate on intermediate wire q1 at step 1
    const blocked = composerReducer(state, {
      type: "PLACE_GATE",
      gate: { type: "H", qubit: 1 },
      step: 1,
    });
    expect(blocked).toBe(state);

    // Swaps control and target qubits
    state = composerReducer(state, {
      type: "SWAP_CNOT_DIRECTION",
      gateId: "gate-1",
    });
    expect(state.present.gates[0]?.gate).toEqual({
      type: "CNOT",
      controlQubit: 0,
      targetQubit: 2,
    });

    // Cancel clears pending state
    state = composerReducer(state, {
      type: "START_CNOT_PLACEMENT",
      step: 0,
      controlQubit: 0,
    });
    state = composerReducer(state, { type: "CANCEL_CNOT_PLACEMENT" });
    expect(state.pendingCnot).toBeNull();
  });

  it("reorders gates across steps and wires, including swapping CNOT columns", () => {
    let state = createComposerState({ qubitCount: 2 });

    state = composerReducer(state, {
      type: "PLACE_GATE",
      gate: { type: "CNOT", controlQubit: 0, targetQubit: 1 },
      step: 0,
    });
    state = composerReducer(state, {
      type: "PLACE_GATE",
      gate: { type: "H", qubit: 0 },
      step: 1,
    });
    state = composerReducer(state, {
      type: "PLACE_GATE",
      gate: { type: "X", qubit: 1 },
      step: 1,
    });

    // Moving CNOT right swaps it atomically with both H(q0) and X(q1) at step 1
    state = composerReducer(state, {
      type: "REORDER_GATE",
      gateId: "gate-1",
      direction: "right",
    });

    expect(findGateAtCell(state.present, 0, 0)?.id).toBe("gate-2");
    expect(findGateAtCell(state.present, 1, 0)?.id).toBe("gate-3");
    expect(findGateAtCell(state.present, 0, 1)?.id).toBe("gate-1");

    // Moving H(q0) down fails while X(q1) occupies q1 at step 0, succeeds after removal
    expect(
      composerReducer(state, {
        type: "REORDER_GATE",
        gateId: "gate-2",
        direction: "down",
      }),
    ).toBe(state);

    state = composerReducer(state, { type: "REMOVE_GATE", gateId: "gate-3" });
    state = composerReducer(state, {
      type: "REORDER_GATE",
      gateId: "gate-2",
      direction: "down",
    });
    expect(findGateAtCell(state.present, 1, 0)?.gate).toEqual({ type: "H", qubit: 1 });
  });

  it("updates rotation angles and rejects non-finite values", () => {
    let state = createComposerState();
    state = composerReducer(state, {
      type: "PLACE_GATE",
      gate: { type: "RX", qubit: 0, angleRadians: Math.PI / 2 },
      step: 0,
    });

    const invalid = composerReducer(state, {
      type: "UPDATE_ROTATION_ANGLE",
      gateId: "gate-1",
      angleRadians: Number.NaN,
    });
    expect(invalid).toBe(state);

    state = composerReducer(state, {
      type: "UPDATE_ROTATION_ANGLE",
      gateId: "gate-1",
      angleRadians: -Math.PI / 4,
    });
    expect(state.present.gates[0]?.gate).toEqual({
      type: "RX",
      qubit: 0,
      angleRadians: -Math.PI / 4,
    });
  });

  it("adds and removes qubits within [1, 6] and re-indexes remaining gates", () => {
    let state = createComposerState({ qubitCount: 4 });
    state = composerReducer(state, {
      type: "PLACE_GATE",
      gate: { type: "H", qubit: 0 },
      step: 0,
    });
    state = composerReducer(state, {
      type: "PLACE_GATE",
      gate: { type: "X", qubit: 1 },
      step: 0,
    });
    state = composerReducer(state, {
      type: "PLACE_GATE",
      gate: { type: "CNOT", controlQubit: 1, targetQubit: 3 },
      step: 1,
    });
    state = composerReducer(state, {
      type: "PLACE_GATE",
      gate: { type: "CNOT", controlQubit: 0, targetQubit: 3 },
      step: 2,
    });
    state = composerReducer(state, {
      type: "PLACE_GATE",
      gate: { type: "Z", qubit: 2 },
      step: 3,
    });

    // Remove wire q1: drops X(q1) and CNOT(1,3); decrements q2->q1 and q3->q2
    state = composerReducer(state, { type: "REMOVE_QUBIT", qubitIndex: 1 });
    expect(state.present.qubitCount).toBe(3);
    expect(toCircuit(state.present)).toEqual({
      qubitCount: 3,
      operations: [
        { gate: { type: "H", qubit: 0 } },
        { gate: { type: "CNOT", controlQubit: 0, targetQubit: 2 } },
        { gate: { type: "Z", qubit: 1 } },
      ],
    });

    // Respects bounds
    while (state.present.qubitCount < MAX_QUBIT_COUNT) {
      state = composerReducer(state, { type: "ADD_QUBIT" });
    }
    expect(state.present.qubitCount).toBe(MAX_QUBIT_COUNT);
    expect(composerReducer(state, { type: "ADD_QUBIT" })).toBe(state);

    while (state.present.qubitCount > MIN_QUBIT_COUNT) {
      state = composerReducer(state, { type: "REMOVE_QUBIT" });
    }
    expect(state.present.qubitCount).toBe(MIN_QUBIT_COUNT);
    expect(composerReducer(state, { type: "REMOVE_QUBIT" })).toBe(state);
  });

  it("maintains undo/redo stacks without polluting history on UI selection", () => {
    let state = createComposerState();
    state = composerReducer(state, {
      type: "PLACE_GATE",
      gate: { type: "H", qubit: 0 },
      step: 0,
    });
    state = composerReducer(state, {
      type: "PLACE_GATE",
      gate: { type: "X", qubit: 1 },
      step: 1,
    });

    // Selection changes do not add undo history
    const historyLen = state.past.length;
    state = composerReducer(state, { type: "SELECT_GATE", gateId: "gate-1" });
    expect(state.past).toHaveLength(historyLen);

    state = composerReducer(state, { type: "UNDO" });
    expect(state.present.gates).toHaveLength(1);
    expect(canUndo(state)).toBe(true);
    expect(canRedo(state)).toBe(true);

    state = composerReducer(state, { type: "REDO" });
    expect(state.present.gates).toHaveLength(2);
    expect(canRedo(state)).toBe(false);

    // Undo then perform a new edit clears redo stack
    state = composerReducer(state, { type: "UNDO" });
    state = composerReducer(state, {
      type: "PLACE_GATE",
      gate: { type: "Z", qubit: 0 },
      step: 1,
    });
    expect(canRedo(state)).toBe(false);
    expect(state.present.gates[1]?.gate).toEqual({ type: "Z", qubit: 0 });
  });

  it("distinguishes Clear (empties gates) from Reset (restores baseline circuit)", () => {
    let state = createComposerState({
      initialCircuit: exampleTwoQubitCircuit.value,
    });
    expect(toCircuit(state.present)).toEqual(exampleTwoQubitCircuit.value);

    // Clear removes gates while keeping register size, and is undoable
    state = composerReducer(state, { type: "CLEAR_CIRCUIT" });
    expect(state.present.gates).toEqual([]);
    expect(state.present.qubitCount).toBe(2);
    expect(canUndo(state)).toBe(true);

    // Calling Clear again on an already-empty circuit is a no-op
    expect(composerReducer(state, { type: "CLEAR_CIRCUIT" })).toBe(state);

    // Add a qubit and gate, then Reset back to the baseline Bell circuit
    state = composerReducer(state, { type: "ADD_QUBIT" });
    state = composerReducer(state, {
      type: "PLACE_GATE",
      gate: { type: "Y", qubit: 2 },
      step: 0,
    });

    state = composerReducer(state, { type: "RESET_CIRCUIT" });
    expect(toCircuit(state.present)).toEqual(exampleTwoQubitCircuit.value);
    expect(state.present.qubitCount).toBe(2);

    // Reset can also be undone
    state = composerReducer(state, { type: "UNDO" });
    expect(state.present.qubitCount).toBe(3);
  });
});
