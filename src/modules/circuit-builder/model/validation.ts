import type { Circuit, QuantumGate } from "../../../types";
import { validateRotationAngle } from "./rotation";
import {
  type CircuitDocument,
  type CircuitValidationIssue,
  type CircuitValidationResult,
  getGateSpanRange,
  isCnotGate,
  isRotationGate,
  MAX_QUBIT_COUNT,
  MIN_QUBIT_COUNT,
} from "./types";

function isValidQubitIndex(qubit: number, qubitCount: number): boolean {
  return Number.isInteger(qubit) && qubit >= 0 && qubit < qubitCount;
}

function validateGate(
  gate: QuantumGate,
  qubitCount: number,
  context: { readonly gateId?: string; readonly operationIndex?: number },
): CircuitValidationIssue[] {
  const issues: CircuitValidationIssue[] = [];
  const hasValidRegister =
    Number.isInteger(qubitCount) &&
    qubitCount >= MIN_QUBIT_COUNT &&
    qubitCount <= MAX_QUBIT_COUNT;

  if (isCnotGate(gate)) {
    if (
      !Number.isInteger(gate.controlQubit) ||
      gate.controlQubit < 0 ||
      (hasValidRegister && !isValidQubitIndex(gate.controlQubit, qubitCount))
    ) {
      issues.push({
        code: "QUBIT_OUT_OF_RANGE",
        severity: "error",
        message: `CNOT control qubit ${gate.controlQubit} is out of range for a ${qubitCount}-qubit circuit.`,
        ...context,
      });
    }

    if (
      !Number.isInteger(gate.targetQubit) ||
      gate.targetQubit < 0 ||
      (hasValidRegister && !isValidQubitIndex(gate.targetQubit, qubitCount))
    ) {
      issues.push({
        code: "QUBIT_OUT_OF_RANGE",
        severity: "error",
        message: `CNOT target qubit ${gate.targetQubit} is out of range for a ${qubitCount}-qubit circuit.`,
        ...context,
      });
    }

    if (gate.controlQubit === gate.targetQubit) {
      issues.push({
        code: "CNOT_SAME_QUBIT",
        severity: "error",
        message: `CNOT control and target qubits must differ (both were q${gate.controlQubit}).`,
        ...context,
      });
    }

    return issues;
  }

  if (
    !Number.isInteger(gate.qubit) ||
    gate.qubit < 0 ||
    (hasValidRegister && !isValidQubitIndex(gate.qubit, qubitCount))
  ) {
    issues.push({
      code: "QUBIT_OUT_OF_RANGE",
      severity: "error",
      message: `${gate.type} gate qubit ${gate.qubit} is out of range for a ${qubitCount}-qubit circuit.`,
      ...context,
    });
  }

  if (isRotationGate(gate)) {
    const angleError = validateRotationAngle(gate.angleRadians);
    if (angleError) {
      issues.push({
        code: "INVALID_ROTATION_ANGLE",
        severity: "error",
        message: angleError,
        ...context,
      });
    }
  }

  return issues;
}

export function validateCircuit(circuit: Circuit): CircuitValidationResult {
  const errors: CircuitValidationIssue[] = [];
  const warnings: CircuitValidationIssue[] = [];

  if (
    !Number.isInteger(circuit.qubitCount) ||
    circuit.qubitCount < MIN_QUBIT_COUNT ||
    circuit.qubitCount > MAX_QUBIT_COUNT
  ) {
    errors.push({
      code: "INVALID_QUBIT_COUNT",
      severity: "error",
      message: `Qubit count must be an integer between ${MIN_QUBIT_COUNT} and ${MAX_QUBIT_COUNT}.`,
    });
  }

  circuit.operations.forEach((operation, operationIndex) => {
    errors.push(
      ...validateGate(operation.gate, circuit.qubitCount, { operationIndex }),
    );
  });

  if (circuit.operations.length === 0) {
    warnings.push({
      code: "EMPTY_CIRCUIT",
      severity: "warning",
      message: "Circuit has no gates yet; simulation starts from the initial state.",
    });
  }

  return {
    isValid: errors.length === 0,
    errors,
    warnings,
  };
}

export function validateCircuitDocument(
  document: CircuitDocument,
): CircuitValidationResult {
  const errors: CircuitValidationIssue[] = [];
  const warnings: CircuitValidationIssue[] = [];

  if (
    !Number.isInteger(document.qubitCount) ||
    document.qubitCount < MIN_QUBIT_COUNT ||
    document.qubitCount > MAX_QUBIT_COUNT
  ) {
    errors.push({
      code: "INVALID_QUBIT_COUNT",
      severity: "error",
      message: `Qubit count must be an integer between ${MIN_QUBIT_COUNT} and ${MAX_QUBIT_COUNT}.`,
    });
  }

  if (!Number.isInteger(document.stepCount) || document.stepCount < 1) {
    errors.push({
      code: "INVALID_STEP_COUNT",
      severity: "error",
      message: "Step count must be a positive integer.",
    });
  }

  const gatesByStep = new Map<
    number,
    Array<{ readonly gateId: string; readonly min: number; readonly max: number }>
  >();

  for (const placed of document.gates) {
    if (
      !Number.isInteger(placed.step) ||
      placed.step < 0 ||
      (Number.isInteger(document.stepCount) &&
        document.stepCount >= 1 &&
        placed.step >= document.stepCount)
    ) {
      errors.push({
        code: "STEP_OUT_OF_RANGE",
        severity: "error",
        message: `Gate ${placed.id} step ${placed.step} is outside [0, ${document.stepCount - 1}].`,
        gateId: placed.id,
      });
    }

    errors.push(
      ...validateGate(placed.gate, document.qubitCount, { gateId: placed.id }),
    );

    const span = getGateSpanRange(placed.gate);
    const existingAtStep = gatesByStep.get(placed.step) ?? [];
    for (const prior of existingAtStep) {
      if (span.minQubit <= prior.max && prior.min <= span.maxQubit) {
        errors.push({
          code: "STEP_WIRE_CONFLICT",
          severity: "error",
          message: `Gates ${prior.gateId} and ${placed.id} overlap on step ${placed.step}.`,
          gateId: placed.id,
        });
      }
    }
    existingAtStep.push({
      gateId: placed.id,
      min: span.minQubit,
      max: span.maxQubit,
    });
    gatesByStep.set(placed.step, existingAtStep);
  }

  if (document.gates.length === 0) {
    warnings.push({
      code: "EMPTY_CIRCUIT",
      severity: "warning",
      message: "Circuit has no gates yet; add gates to compose a circuit.",
    });
  }

  return {
    isValid: errors.length === 0,
    errors,
    warnings,
  };
}
