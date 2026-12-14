import { describe, expect, it } from "vitest";
import type { Circuit } from "../../../types";
import type { CircuitDocument } from "./types";
import { validateCircuit, validateCircuitDocument } from "./validation";

describe("circuit validation", () => {
  it("treats an empty circuit with a valid register as valid with a warning", () => {
    const emptyCircuit: Circuit = { qubitCount: 2, operations: [] };
    const result = validateCircuit(emptyCircuit);

    expect(result.isValid).toBe(true);
    expect(result.errors).toEqual([]);
    expect(result.warnings.map((w) => w.code)).toEqual(["EMPTY_CIRCUIT"]);
  });

  it("flags invalid qubit counts, out-of-range indices, self-CNOTs, and NaN angles", () => {
    const invalidCircuit: Circuit = {
      qubitCount: 2,
      operations: [
        { gate: { type: "H", qubit: 2 } },
        { gate: { type: "CNOT", controlQubit: 1, targetQubit: 1 } },
        { gate: { type: "RX", qubit: 0, angleRadians: Number.POSITIVE_INFINITY } },
      ],
    };

    const result = validateCircuit(invalidCircuit);
    expect(result.isValid).toBe(false);
    expect(result.errors.map((e) => e.code)).toEqual([
      "QUBIT_OUT_OF_RANGE",
      "CNOT_SAME_QUBIT",
      "INVALID_ROTATION_ANGLE",
    ]);
    expect(result.errors.map((e) => e.operationIndex)).toEqual([0, 1, 2]);
  });

  it("rejects qubit counts outside [1, 6]", () => {
    expect(validateCircuit({ qubitCount: 0, operations: [] }).errors[0]?.code).toBe(
      "INVALID_QUBIT_COUNT",
    );
    expect(validateCircuit({ qubitCount: 7, operations: [] }).errors[0]?.code).toBe(
      "INVALID_QUBIT_COUNT",
    );
  });

  it("detects step bounds and CNOT span wire conflicts in CircuitDocument", () => {
    const doc: CircuitDocument = {
      qubitCount: 3,
      stepCount: 2,
      gates: [
        { id: "g1", step: 0, gate: { type: "CNOT", controlQubit: 0, targetQubit: 2 } },
        { id: "g2", step: 0, gate: { type: "H", qubit: 1 } },
        { id: "g3", step: 2, gate: { type: "X", qubit: 0 } },
      ],
    };

    const result = validateCircuitDocument(doc);
    expect(result.isValid).toBe(false);
    expect(result.errors.map((e) => e.code)).toContain("STEP_WIRE_CONFLICT");
    expect(result.errors.map((e) => e.code)).toContain("STEP_OUT_OF_RANGE");
  });
});
