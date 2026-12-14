import { describe, expect, it } from "vitest";
import {
  exampleOneQubitCircuit,
  exampleTwoQubitCircuit,
} from "../../../dev/quantum-fixtures";
import { applyCnotToBasisIndex, formatBasisBitstring } from "../../../engine";
import type { Circuit } from "../../../types";
import { fromCircuit, toCircuit } from "./circuit-conversion";

describe("circuit conversion (fromCircuit / toCircuit)", () => {
  it("round-trips the shared development circuit fixtures identically", () => {
    const oneQubitDoc = fromCircuit(exampleOneQubitCircuit.value);
    expect(oneQubitDoc.qubitCount).toBe(1);
    expect(oneQubitDoc.gates).toHaveLength(1);
    expect(toCircuit(oneQubitDoc)).toEqual(exampleOneQubitCircuit.value);

    const bellDoc = fromCircuit(exampleTwoQubitCircuit.value);
    expect(bellDoc.qubitCount).toBe(2);
    expect(bellDoc.gates.map((item) => item.step)).toEqual([0, 1]);
    expect(toCircuit(bellDoc)).toEqual(exampleTwoQubitCircuit.value);
  });

  it("packs parallel disjoint gates in ascending wire order into one column", () => {
    const circuit: Circuit = {
      qubitCount: 3,
      operations: [
        { gate: { type: "H", qubit: 0 } },
        { gate: { type: "X", qubit: 1 } },
        { gate: { type: "RZ", qubit: 2, angleRadians: Math.PI / 4 } },
      ],
    };

    const doc = fromCircuit(circuit);
    expect(doc.gates.map((item) => item.step)).toEqual([0, 0, 0]);
    expect(toCircuit(doc)).toEqual(circuit);
  });

  it("preserves exact operation order when later gates target lower-indexed wires", () => {
    const circuit: Circuit = {
      qubitCount: 2,
      operations: [
        { gate: { type: "Y", qubit: 1 } },
        { gate: { type: "Z", qubit: 0 } },
      ],
    };

    const doc = fromCircuit(circuit);
    expect(doc.gates.map((item) => item.step)).toEqual([0, 1]);
    expect(toCircuit(doc)).toEqual(circuit);
  });

  it("prevents intermediate wire gates from sharing a step with a spanning CNOT", () => {
    const circuit: Circuit = {
      qubitCount: 3,
      operations: [
        { gate: { type: "CNOT", controlQubit: 0, targetQubit: 2 } },
        { gate: { type: "H", qubit: 1 } },
        { gate: { type: "CNOT", controlQubit: 2, targetQubit: 0 } },
      ],
    };

    const doc = fromCircuit(circuit);
    expect(doc.gates.map((item) => item.step)).toEqual([0, 1, 2]);
    expect(toCircuit(doc)).toEqual(circuit);
  });

  it("expands stepCount when a circuit exceeds the default step count", () => {
    const operations = Array.from({ length: 10 }, () => ({
      gate: { type: "X" as const, qubit: 0 },
    }));
    const circuit: Circuit = { qubitCount: 1, operations };

    const doc = fromCircuit(circuit);
    expect(doc.stepCount).toBe(10);
    expect(toCircuit(doc)).toEqual(circuit);
  });

  it("clones gates defensively so external mutations do not affect the document", () => {
    const gate = { type: "RX" as const, qubit: 0, angleRadians: 1.25 };
    const circuit: Circuit = { qubitCount: 1, operations: [{ gate }] };
    const doc = fromCircuit(circuit);

    gate.angleRadians = 99;
    expect(doc.gates[0]?.gate).toEqual({ type: "RX", qubit: 0, angleRadians: 1.25 });

    const exported = toCircuit(doc);
    (exported.operations[0].gate as { angleRadians: number }).angleRadians = -5;
    expect(doc.gates[0]?.gate).toEqual({ type: "RX", qubit: 0, angleRadians: 1.25 });
  });

  it("rejects out-of-range qubit counts and invalid gates during fromCircuit", () => {
    expect(() => fromCircuit({ qubitCount: 0, operations: [] })).toThrow(RangeError);
    expect(() => fromCircuit({ qubitCount: 7, operations: [] })).toThrow(RangeError);
    expect(() =>
      fromCircuit({
        qubitCount: 2,
        operations: [{ gate: { type: "CNOT", controlQubit: 1, targetQubit: 1 } }],
      }),
    ).toThrow(RangeError);
    expect(() =>
      fromCircuit({
        qubitCount: 2,
        operations: [{ gate: { type: "RY", qubit: 0, angleRadians: Number.NaN } }],
      }),
    ).toThrow(RangeError);
  });

  it("aligns CNOT control and target indices with engine little-endian helpers", () => {
    const doc = fromCircuit(exampleTwoQubitCircuit.value);
    const cnot = doc.gates[1]?.gate;
    expect(cnot).toEqual({ type: "CNOT", controlQubit: 0, targetQubit: 1 });
    if (cnot && cnot.type === "CNOT") {
      // Basis index 1 has q0=1, q1=0 (|01>); flipping target q1 yields |11> (index 3).
      const flipped = applyCnotToBasisIndex(
        1,
        cnot.controlQubit,
        cnot.targetQubit,
        doc.qubitCount,
      );
      expect(formatBasisBitstring(flipped, doc.qubitCount)).toBe("11");
    }
  });
});
