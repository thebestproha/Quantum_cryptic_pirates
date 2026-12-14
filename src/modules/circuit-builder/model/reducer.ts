import type { Circuit, QuantumGate } from "../../../types";
import { cloneGate, fromCircuit, sortPlacedGates } from "./circuit-conversion";
import { validateRotationAngle } from "./rotation";
import {
  type CircuitDocument,
  type ComposerInitialOptions,
  type ComposerState,
  DEFAULT_QUBIT_COUNT,
  DEFAULT_STEP_COUNT,
  getGateSpanRange,
  isCnotGate,
  isRotationGate,
  MAX_QUBIT_COUNT,
  MIN_QUBIT_COUNT,
  type PlacedGate,
} from "./types";

export type ReorderDirection = "left" | "right" | "up" | "down";

export type ComposerAction =
  | {
      readonly type: "PLACE_GATE";
      readonly gate: QuantumGate;
      readonly step: number;
    }
  | {
      readonly type: "MOVE_GATE";
      readonly gateId: string;
      readonly step: number;
      readonly gate?: QuantumGate;
    }
  | {
      readonly type: "REORDER_GATE";
      readonly gateId: string;
      readonly direction: ReorderDirection;
    }
  | { readonly type: "REMOVE_GATE"; readonly gateId: string }
  | {
      readonly type: "UPDATE_ROTATION_ANGLE";
      readonly gateId: string;
      readonly angleRadians: number;
    }
  | {
      readonly type: "UPDATE_CNOT_QUBITS";
      readonly gateId: string;
      readonly controlQubit: number;
      readonly targetQubit: number;
    }
  | { readonly type: "SWAP_CNOT_DIRECTION"; readonly gateId: string }
  | {
      readonly type: "START_CNOT_PLACEMENT";
      readonly step: number;
      readonly controlQubit: number;
    }
  | { readonly type: "COMPLETE_CNOT_PLACEMENT"; readonly targetQubit: number }
  | { readonly type: "CANCEL_CNOT_PLACEMENT" }
  | { readonly type: "SELECT_GATE"; readonly gateId: string | null }
  | { readonly type: "ADD_QUBIT" }
  | { readonly type: "REMOVE_QUBIT"; readonly qubitIndex?: number }
  | { readonly type: "ADD_STEP" }
  | { readonly type: "SET_STEP_COUNT"; readonly stepCount: number }
  | {
      readonly type: "LOAD_CIRCUIT";
      readonly circuit: Circuit;
      readonly setAsBaseline?: boolean;
    }
  | { readonly type: "UNDO" }
  | { readonly type: "REDO" }
  | { readonly type: "CLEAR_CIRCUIT" }
  | { readonly type: "RESET_CIRCUIT" };

export interface PlacementCheckResult {
  readonly allowed: boolean;
  readonly reason?: string;
}

function spansOverlap(
  a: { readonly minQubit: number; readonly maxQubit: number },
  b: { readonly minQubit: number; readonly maxQubit: number },
): boolean {
  return a.minQubit <= b.maxQubit && b.minQubit <= a.maxQubit;
}

function gatesEqual(a: QuantumGate, b: QuantumGate): boolean {
  if (a.type !== b.type) {
    return false;
  }
  if (isCnotGate(a) && isCnotGate(b)) {
    return a.controlQubit === b.controlQubit && a.targetQubit === b.targetQubit;
  }
  if (isRotationGate(a) && isRotationGate(b)) {
    return a.qubit === b.qubit && a.angleRadians === b.angleRadians;
  }
  if (!isCnotGate(a) && !isCnotGate(b) && !isRotationGate(a) && !isRotationGate(b)) {
    return a.qubit === b.qubit;
  }
  return false;
}

function documentsEqual(a: CircuitDocument, b: CircuitDocument): boolean {
  if (
    a.qubitCount !== b.qubitCount ||
    a.stepCount !== b.stepCount ||
    a.gates.length !== b.gates.length
  ) {
    return false;
  }

  const sortedA = sortPlacedGates(a.gates);
  const sortedB = sortPlacedGates(b.gates);

  return sortedA.every((gateA, index) => {
    const gateB = sortedB[index];
    return (
      gateB !== undefined &&
      gateA.id === gateB.id &&
      gateA.step === gateB.step &&
      gatesEqual(gateA.gate, gateB.gate)
    );
  });
}

function cloneDocument(document: CircuitDocument): CircuitDocument {
  return {
    qubitCount: document.qubitCount,
    stepCount: document.stepCount,
    gates: document.gates.map((placed) => ({
      id: placed.id,
      step: placed.step,
      gate: cloneGate(placed.gate),
    })),
  };
}

export function createEmptyDocument(
  qubitCount = DEFAULT_QUBIT_COUNT,
  stepCount = DEFAULT_STEP_COUNT,
): CircuitDocument {
  if (
    !Number.isInteger(qubitCount) ||
    qubitCount < MIN_QUBIT_COUNT ||
    qubitCount > MAX_QUBIT_COUNT
  ) {
    throw new RangeError(
      `qubitCount must be an integer between ${MIN_QUBIT_COUNT} and ${MAX_QUBIT_COUNT}.`,
    );
  }
  if (!Number.isInteger(stepCount) || stepCount < 1) {
    throw new RangeError("stepCount must be a positive integer.");
  }

  return {
    qubitCount,
    stepCount,
    gates: [],
  };
}

export function createComposerState(
  options: ComposerInitialOptions = {},
): ComposerState {
  const stepCount = options.stepCount ?? DEFAULT_STEP_COUNT;
  const baseline = options.initialCircuit
    ? fromCircuit(options.initialCircuit, { minStepCount: stepCount })
    : createEmptyDocument(options.qubitCount ?? DEFAULT_QUBIT_COUNT, stepCount);

  return {
    present: cloneDocument(baseline),
    past: [],
    future: [],
    baseline: cloneDocument(baseline),
    selectedGateId: null,
    pendingCnot: null,
    nextGateOrdinal: baseline.gates.length + 1,
  };
}

export function canUndo(state: ComposerState): boolean {
  return state.past.length > 0;
}

export function canRedo(state: ComposerState): boolean {
  return state.future.length > 0;
}

export function findGateAtCell(
  document: CircuitDocument,
  qubit: number,
  step: number,
): PlacedGate | undefined {
  return document.gates.find((placed) => {
    if (placed.step !== step) {
      return false;
    }
    if (isCnotGate(placed.gate)) {
      return placed.gate.controlQubit === qubit || placed.gate.targetQubit === qubit;
    }
    return placed.gate.qubit === qubit;
  });
}

export function findGateSpanningCell(
  document: CircuitDocument,
  qubit: number,
  step: number,
): PlacedGate | undefined {
  return document.gates.find((placed) => {
    if (placed.step !== step) {
      return false;
    }
    const span = getGateSpanRange(placed.gate);
    return qubit >= span.minQubit && qubit <= span.maxQubit;
  });
}

export function canPlaceGateAt(
  document: CircuitDocument,
  gate: QuantumGate,
  step: number,
  options: {
    readonly ignoreGateIds?: readonly string[];
    readonly allowStepExpansion?: boolean;
  } = {},
): PlacementCheckResult {
  if (!Number.isInteger(step) || step < 0) {
    return { allowed: false, reason: "Step index must be a non-negative integer." };
  }
  if (!options.allowStepExpansion && step >= document.stepCount) {
    return {
      allowed: false,
      reason: `Step ${step} is outside the current circuit grid.`,
    };
  }

  if (isCnotGate(gate)) {
    if (
      !Number.isInteger(gate.controlQubit) ||
      gate.controlQubit < 0 ||
      gate.controlQubit >= document.qubitCount
    ) {
      return { allowed: false, reason: "CNOT control qubit is out of range." };
    }
    if (
      !Number.isInteger(gate.targetQubit) ||
      gate.targetQubit < 0 ||
      gate.targetQubit >= document.qubitCount
    ) {
      return { allowed: false, reason: "CNOT target qubit is out of range." };
    }
    if (gate.controlQubit === gate.targetQubit) {
      return {
        allowed: false,
        reason: "CNOT control and target qubits must be different.",
      };
    }
  } else {
    if (
      !Number.isInteger(gate.qubit) ||
      gate.qubit < 0 ||
      gate.qubit >= document.qubitCount
    ) {
      return { allowed: false, reason: "Gate qubit is out of range." };
    }
    if (isRotationGate(gate)) {
      const angleError = validateRotationAngle(gate.angleRadians);
      if (angleError) {
        return { allowed: false, reason: angleError };
      }
    }
  }

  const ignored = new Set(options.ignoreGateIds ?? []);
  const candidateSpan = getGateSpanRange(gate);

  const conflict = document.gates.find((existing) => {
    if (ignored.has(existing.id) || existing.step !== step) {
      return false;
    }
    return spansOverlap(candidateSpan, getGateSpanRange(existing.gate));
  });

  if (conflict) {
    return {
      allowed: false,
      reason: `Step ${step} already has a gate overlapping that qubit span.`,
    };
  }

  return { allowed: true };
}

function commitDocumentChange(
  state: ComposerState,
  nextPresent: CircuitDocument,
  overrides: {
    readonly selectedGateId?: string | null;
    readonly nextGateOrdinal?: number;
  } = {},
): ComposerState {
  if (documentsEqual(state.present, nextPresent)) {
    return state;
  }

  const nextSelectedId =
    overrides.selectedGateId !== undefined
      ? overrides.selectedGateId
      : state.selectedGateId &&
          nextPresent.gates.some((item) => item.id === state.selectedGateId)
        ? state.selectedGateId
        : null;

  return {
    ...state,
    present: nextPresent,
    past: [...state.past, state.present],
    future: [],
    selectedGateId: nextSelectedId,
    pendingCnot: null,
    nextGateOrdinal: overrides.nextGateOrdinal ?? state.nextGateOrdinal,
  };
}

function shiftGateQubit(
  gate: QuantumGate,
  deltaQubit: number,
  qubitCount: number,
): QuantumGate | null {
  if (isCnotGate(gate)) {
    const nextControl = gate.controlQubit + deltaQubit;
    const nextTarget = gate.targetQubit + deltaQubit;
    if (
      nextControl < 0 ||
      nextControl >= qubitCount ||
      nextTarget < 0 ||
      nextTarget >= qubitCount
    ) {
      return null;
    }
    return {
      type: "CNOT",
      controlQubit: nextControl,
      targetQubit: nextTarget,
    };
  }

  const nextQubit = gate.qubit + deltaQubit;
  if (nextQubit < 0 || nextQubit >= qubitCount) {
    return null;
  }

  if (isRotationGate(gate)) {
    return {
      type: gate.type,
      qubit: nextQubit,
      angleRadians: gate.angleRadians,
    };
  }

  return {
    type: gate.type,
    qubit: nextQubit,
  };
}

function handleReorderGate(
  state: ComposerState,
  gateId: string,
  direction: ReorderDirection,
): ComposerState {
  const placed = state.present.gates.find((item) => item.id === gateId);
  if (!placed) {
    return state;
  }

  if (direction === "up" || direction === "down") {
    const deltaQubit = direction === "up" ? -1 : 1;
    const shiftedGate = shiftGateQubit(
      placed.gate,
      deltaQubit,
      state.present.qubitCount,
    );
    if (!shiftedGate) {
      return state;
    }
    const check = canPlaceGateAt(state.present, shiftedGate, placed.step, {
      ignoreGateIds: [placed.id],
    });
    if (!check.allowed) {
      return state;
    }

    const nextGates = state.present.gates.map((item) =>
      item.id === placed.id ? { ...item, gate: shiftedGate } : item,
    );
    return commitDocumentChange(state, {
      ...state.present,
      gates: sortPlacedGates(nextGates),
    });
  }

  const deltaStep = direction === "left" ? -1 : 1;
  const targetStep = placed.step + deltaStep;
  if (targetStep < 0 || targetStep >= state.present.stepCount) {
    return state;
  }

  const directCheck = canPlaceGateAt(state.present, placed.gate, targetStep, {
    ignoreGateIds: [placed.id],
  });
  if (directCheck.allowed) {
    const nextGates = state.present.gates.map((item) =>
      item.id === placed.id ? { ...item, step: targetStep } : item,
    );
    return commitDocumentChange(state, {
      ...state.present,
      gates: sortPlacedGates(nextGates),
    });
  }

  // Attempt an atomic step swap with all overlapping gates at targetStep.
  const placedSpan = getGateSpanRange(placed.gate);
  const blockers = state.present.gates.filter(
    (item) =>
      item.id !== placed.id &&
      item.step === targetStep &&
      spansOverlap(placedSpan, getGateSpanRange(item.gate)),
  );

  if (blockers.length === 0) {
    return state;
  }

  const ignoreIds = [placed.id, ...blockers.map((item) => item.id)];
  for (const blocker of blockers) {
    const blockerFit = canPlaceGateAt(state.present, blocker.gate, placed.step, {
      ignoreGateIds: ignoreIds,
    });
    if (!blockerFit.allowed) {
      return state;
    }
  }

  const blockerIds = new Set(blockers.map((item) => item.id));
  const swappedGates = state.present.gates.map((item) => {
    if (item.id === placed.id) {
      return { ...item, step: targetStep };
    }
    if (blockerIds.has(item.id)) {
      return { ...item, step: placed.step };
    }
    return item;
  });

  return commitDocumentChange(state, {
    ...state.present,
    gates: sortPlacedGates(swappedGates),
  });
}

function handleRemoveQubit(
  state: ComposerState,
  targetQubitIndex?: number,
): ComposerState {
  const qubitIndex = targetQubitIndex ?? state.present.qubitCount - 1;
  if (
    state.present.qubitCount <= MIN_QUBIT_COUNT ||
    !Number.isInteger(qubitIndex) ||
    qubitIndex < 0 ||
    qubitIndex >= state.present.qubitCount
  ) {
    return state;
  }

  const nextGates: PlacedGate[] = [];
  for (const placed of state.present.gates) {
    const { gate } = placed;
    if (isCnotGate(gate)) {
      if (gate.controlQubit === qubitIndex || gate.targetQubit === qubitIndex) {
        continue;
      }
      nextGates.push({
        ...placed,
        gate: {
          type: "CNOT",
          controlQubit:
            gate.controlQubit > qubitIndex ? gate.controlQubit - 1 : gate.controlQubit,
          targetQubit:
            gate.targetQubit > qubitIndex ? gate.targetQubit - 1 : gate.targetQubit,
        },
      });
      continue;
    }

    if (gate.qubit === qubitIndex) {
      continue;
    }
    const nextQubit = gate.qubit > qubitIndex ? gate.qubit - 1 : gate.qubit;
    nextGates.push({
      ...placed,
      gate: isRotationGate(gate)
        ? { type: gate.type, qubit: nextQubit, angleRadians: gate.angleRadians }
        : { type: gate.type, qubit: nextQubit },
    });
  }

  return commitDocumentChange(state, {
    qubitCount: state.present.qubitCount - 1,
    stepCount: state.present.stepCount,
    gates: sortPlacedGates(nextGates),
  });
}

export function composerReducer(
  state: ComposerState,
  action: ComposerAction,
): ComposerState {
  switch (action.type) {
    case "PLACE_GATE": {
      const check = canPlaceGateAt(state.present, action.gate, action.step, {
        allowStepExpansion: true,
      });
      if (!check.allowed) {
        return state;
      }

      const newId = `gate-${state.nextGateOrdinal}`;
      const nextGate: PlacedGate = {
        id: newId,
        step: action.step,
        gate: cloneGate(action.gate),
      };

      return commitDocumentChange(
        state,
        {
          ...state.present,
          stepCount: Math.max(state.present.stepCount, action.step + 1),
          gates: sortPlacedGates([...state.present.gates, nextGate]),
        },
        {
          selectedGateId: newId,
          nextGateOrdinal: state.nextGateOrdinal + 1,
        },
      );
    }

    case "MOVE_GATE": {
      const existing = state.present.gates.find((item) => item.id === action.gateId);
      if (!existing) {
        return state;
      }

      const candidateGate = action.gate ? cloneGate(action.gate) : existing.gate;
      const check = canPlaceGateAt(state.present, candidateGate, action.step, {
        ignoreGateIds: [existing.id],
        allowStepExpansion: true,
      });
      if (!check.allowed) {
        return state;
      }

      const nextGates = state.present.gates.map((item) =>
        item.id === existing.id
          ? { ...item, step: action.step, gate: candidateGate }
          : item,
      );

      return commitDocumentChange(state, {
        ...state.present,
        stepCount: Math.max(state.present.stepCount, action.step + 1),
        gates: sortPlacedGates(nextGates),
      });
    }

    case "REORDER_GATE":
      return handleReorderGate(state, action.gateId, action.direction);

    case "REMOVE_GATE": {
      if (!state.present.gates.some((item) => item.id === action.gateId)) {
        return state;
      }
      return commitDocumentChange(state, {
        ...state.present,
        gates: state.present.gates.filter((item) => item.id !== action.gateId),
      });
    }

    case "UPDATE_ROTATION_ANGLE": {
      if (validateRotationAngle(action.angleRadians) !== null) {
        return state;
      }
      const existing = state.present.gates.find((item) => item.id === action.gateId);
      if (!existing || !isRotationGate(existing.gate)) {
        return state;
      }

      const nextAngle = action.angleRadians === 0 ? 0 : action.angleRadians;
      const nextGates = state.present.gates.map((item) =>
        item.id === existing.id && isRotationGate(item.gate)
          ? { ...item, gate: { ...item.gate, angleRadians: nextAngle } }
          : item,
      );

      return commitDocumentChange(state, {
        ...state.present,
        gates: nextGates,
      });
    }

    case "UPDATE_CNOT_QUBITS": {
      const existing = state.present.gates.find((item) => item.id === action.gateId);
      if (!existing || !isCnotGate(existing.gate)) {
        return state;
      }

      const nextGate: QuantumGate = {
        type: "CNOT",
        controlQubit: action.controlQubit,
        targetQubit: action.targetQubit,
      };
      const check = canPlaceGateAt(state.present, nextGate, existing.step, {
        ignoreGateIds: [existing.id],
      });
      if (!check.allowed) {
        return state;
      }

      const nextGates = state.present.gates.map((item) =>
        item.id === existing.id ? { ...item, gate: nextGate } : item,
      );

      return commitDocumentChange(state, {
        ...state.present,
        gates: sortPlacedGates(nextGates),
      });
    }

    case "SWAP_CNOT_DIRECTION": {
      const existing = state.present.gates.find((item) => item.id === action.gateId);
      if (!existing || !isCnotGate(existing.gate)) {
        return state;
      }
      return composerReducer(state, {
        type: "UPDATE_CNOT_QUBITS",
        gateId: existing.id,
        controlQubit: existing.gate.targetQubit,
        targetQubit: existing.gate.controlQubit,
      });
    }

    case "START_CNOT_PLACEMENT": {
      if (
        !Number.isInteger(action.step) ||
        action.step < 0 ||
        action.step >= state.present.stepCount ||
        !Number.isInteger(action.controlQubit) ||
        action.controlQubit < 0 ||
        action.controlQubit >= state.present.qubitCount ||
        state.present.qubitCount < 2
      ) {
        return state;
      }

      if (findGateSpanningCell(state.present, action.controlQubit, action.step)) {
        return state;
      }

      return {
        ...state,
        pendingCnot: {
          step: action.step,
          controlQubit: action.controlQubit,
        },
        selectedGateId: null,
      };
    }

    case "COMPLETE_CNOT_PLACEMENT": {
      if (!state.pendingCnot) {
        return state;
      }

      const gate: QuantumGate = {
        type: "CNOT",
        controlQubit: state.pendingCnot.controlQubit,
        targetQubit: action.targetQubit,
      };

      const placedState = composerReducer(state, {
        type: "PLACE_GATE",
        gate,
        step: state.pendingCnot.step,
      });

      return placedState;
    }

    case "CANCEL_CNOT_PLACEMENT": {
      if (!state.pendingCnot) {
        return state;
      }
      return {
        ...state,
        pendingCnot: null,
      };
    }

    case "SELECT_GATE": {
      if (action.gateId === state.selectedGateId) {
        return state;
      }
      if (
        action.gateId !== null &&
        !state.present.gates.some((item) => item.id === action.gateId)
      ) {
        return state;
      }
      return {
        ...state,
        selectedGateId: action.gateId,
      };
    }

    case "ADD_QUBIT": {
      if (state.present.qubitCount >= MAX_QUBIT_COUNT) {
        return state;
      }
      return commitDocumentChange(state, {
        ...state.present,
        qubitCount: state.present.qubitCount + 1,
      });
    }

    case "REMOVE_QUBIT":
      return handleRemoveQubit(state, action.qubitIndex);

    case "ADD_STEP":
      return commitDocumentChange(state, {
        ...state.present,
        stepCount: state.present.stepCount + 1,
      });

    case "SET_STEP_COUNT": {
      if (!Number.isInteger(action.stepCount) || action.stepCount < 1) {
        return state;
      }
      const maxUsedStep = state.present.gates.reduce(
        (max, item) => Math.max(max, item.step),
        -1,
      );
      if (action.stepCount <= maxUsedStep) {
        return state;
      }
      return commitDocumentChange(state, {
        ...state.present,
        stepCount: action.stepCount,
      });
    }

    case "LOAD_CIRCUIT": {
      const loaded = fromCircuit(action.circuit, {
        minStepCount: Math.max(state.present.stepCount, DEFAULT_STEP_COUNT),
      });
      const nextState = commitDocumentChange(state, loaded, {
        selectedGateId: null,
        nextGateOrdinal: loaded.gates.length + 1,
      });

      if (action.setAsBaseline) {
        return {
          ...nextState,
          baseline: cloneDocument(loaded),
        };
      }
      return nextState;
    }

    case "UNDO": {
      if (state.past.length === 0) {
        return state;
      }
      const previous = state.past[state.past.length - 1];
      const nextSelected =
        state.selectedGateId &&
        previous.gates.some((item) => item.id === state.selectedGateId)
          ? state.selectedGateId
          : null;

      return {
        ...state,
        present: previous,
        past: state.past.slice(0, -1),
        future: [state.present, ...state.future],
        selectedGateId: nextSelected,
        pendingCnot: null,
      };
    }

    case "REDO": {
      if (state.future.length === 0) {
        return state;
      }
      const [next, ...remainingFuture] = state.future;
      const nextSelected =
        state.selectedGateId &&
        next.gates.some((item) => item.id === state.selectedGateId)
          ? state.selectedGateId
          : null;

      return {
        ...state,
        present: next,
        past: [...state.past, state.present],
        future: remainingFuture,
        selectedGateId: nextSelected,
        pendingCnot: null,
      };
    }

    case "CLEAR_CIRCUIT": {
      if (state.present.gates.length === 0) {
        return state.pendingCnot || state.selectedGateId
          ? { ...state, pendingCnot: null, selectedGateId: null }
          : state;
      }

      return commitDocumentChange(
        state,
        {
          ...state.present,
          gates: [],
        },
        { selectedGateId: null },
      );
    }

    case "RESET_CIRCUIT": {
      const resetDoc = cloneDocument(state.baseline);
      if (documentsEqual(state.present, resetDoc)) {
        return state.pendingCnot || state.selectedGateId
          ? { ...state, pendingCnot: null, selectedGateId: null }
          : state;
      }

      return commitDocumentChange(state, resetDoc, {
        selectedGateId: null,
        nextGateOrdinal: Math.max(state.nextGateOrdinal, resetDoc.gates.length + 1),
      });
    }

    default:
      return state;
  }
}
