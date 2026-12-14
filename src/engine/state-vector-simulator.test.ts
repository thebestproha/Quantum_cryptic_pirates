import { describe, expect, it } from "vitest";
import type { Circuit, QuantumState } from "../types";
import {
  computeBlochSphereInput,
  computeReducedDensityMatrix,
  createZeroState,
  quantumSimulator,
  sampleMeasurements,
  stateNormSquared,
  StateVectorSimulator,
} from "./state-vector-simulator";

function runCircuit(circuit: Circuit, initialState?: QuantumState): QuantumState {
  const response = quantumSimulator.simulate({ circuit, initialState });
  if (!response.ok) {
    throw new Error(response.error.message);
  }
  return response.result.state;
}

describe("shared state-vector simulator", () => {
  it("starts in normalized |0> and records one state per operation", () => {
    const state = runCircuit({ qubitCount: 1, operations: [] });
    expect(state).toEqual(createZeroState());
    expect(stateNormSquared(state)).toBeCloseTo(1, 14);

    const response = quantumSimulator.simulate({
      circuit: {
        qubitCount: 1,
        operations: [{ gate: { type: "H", qubit: 0 } }],
      },
    });
    expect(response.ok).toBe(true);
    if (response.ok) {
      expect(response.result.stepStates).toHaveLength(1);
    }
  });

  it("applies Hadamard to |0> with equal amplitudes and probabilities", () => {
    const state = runCircuit({
      qubitCount: 1,
      operations: [{ gate: { type: "H", qubit: 0 } }],
    });
    expect(state.amplitudes[0].real).toBeCloseTo(Math.SQRT1_2, 14);
    expect(state.amplitudes[1].real).toBeCloseTo(Math.SQRT1_2, 14);
    expect(stateNormSquared(state)).toBeCloseTo(1, 14);
  });

  it("applies X, Y, and Z with the standard Pauli phase conventions", () => {
    const xState = runCircuit({
      qubitCount: 1,
      operations: [{ gate: { type: "X", qubit: 0 } }],
    });
    expect(xState.amplitudes).toEqual([
      { real: 0, imaginary: 0 },
      { real: 1, imaginary: 0 },
    ]);

    const yState = runCircuit({
      qubitCount: 1,
      operations: [{ gate: { type: "Y", qubit: 0 } }],
    });
    expect(yState.amplitudes[1].real).toBeCloseTo(0, 14);
    expect(yState.amplitudes[1].imaginary).toBeCloseTo(1, 14);

    const zState = runCircuit(
      { qubitCount: 1, operations: [{ gate: { type: "Z", qubit: 0 } }] },
      {
        qubitCount: 1,
        amplitudes: [
          { real: Math.SQRT1_2, imaginary: 0 },
          { real: Math.SQRT1_2, imaginary: 0 },
        ],
      },
    );
    expect(zState.amplitudes[0].real).toBeCloseTo(Math.SQRT1_2, 14);
    expect(zState.amplitudes[1].real).toBeCloseTo(-Math.SQRT1_2, 14);
  });

  it("applies RX, RY, and RZ using radians and the shared rotation convention", () => {
    const angle = Math.PI / 2;
    const rx = runCircuit({
      qubitCount: 1,
      operations: [{ gate: { type: "RX", qubit: 0, angleRadians: angle } }],
    });
    expect(rx.amplitudes[0].real).toBeCloseTo(Math.SQRT1_2, 14);
    expect(rx.amplitudes[1].imaginary).toBeCloseTo(-Math.SQRT1_2, 14);

    const ry = runCircuit({
      qubitCount: 1,
      operations: [{ gate: { type: "RY", qubit: 0, angleRadians: angle } }],
    });
    expect(ry.amplitudes[0].real).toBeCloseTo(Math.SQRT1_2, 14);
    expect(ry.amplitudes[1].real).toBeCloseTo(Math.SQRT1_2, 14);

    const rz = runCircuit(
      {
        qubitCount: 1,
        operations: [{ gate: { type: "RZ", qubit: 0, angleRadians: angle } }],
      },
      {
        qubitCount: 1,
        amplitudes: [
          { real: Math.SQRT1_2, imaginary: 0 },
          { real: Math.SQRT1_2, imaginary: 0 },
        ],
      },
    );
    expect(rz.amplitudes[0].imaginary).toBeCloseTo(-0.5, 14);
    expect(rz.amplitudes[1].imaginary).toBeCloseTo(0.5, 14);
  });

  it("creates a Bell state with H(q0) then CNOT(q0,q1)", () => {
    const response = quantumSimulator.simulate({
      circuit: {
        qubitCount: 2,
        operations: [
          { gate: { type: "H", qubit: 0 } },
          { gate: { type: "CNOT", controlQubit: 0, targetQubit: 1 } },
        ],
      },
    });
    expect(response.ok).toBe(true);
    if (response.ok) {
      expect(response.result.state.amplitudes[0].real).toBeCloseTo(Math.SQRT1_2, 14);
      expect(response.result.state.amplitudes[1].real).toBeCloseTo(0, 14);
      expect(response.result.state.amplitudes[2].real).toBeCloseTo(0, 14);
      expect(response.result.state.amplitudes[3].real).toBeCloseTo(Math.SQRT1_2, 14);
      expect(stateNormSquared(response.result.state)).toBeCloseTo(1, 14);
    }
  });

  it("uses q0 as the least-significant bit for gate placement and outcome labels", () => {
    const state = runCircuit({
      qubitCount: 2,
      operations: [{ gate: { type: "X", qubit: 0 } }],
    });
    expect(state.amplitudes[1].real).toBe(1);
    expect(state.amplitudes[2].real).toBe(0);

    const result = sampleMeasurements({ state, shots: 4 }, () => 0.75);
    expect(result.counts["01"]).toBe(4);
    expect(result.probabilities["01"]).toBe(1);
  });

  it("reports theoretical probabilities and samples measurement shots", () => {
    const state = runCircuit({
      qubitCount: 1,
      operations: [{ gate: { type: "H", qubit: 0 } }],
    });
    const draws = [0.1, 0.9, 0.2, 0.8];
    let drawIndex = 0;
    const result = sampleMeasurements({ state, shots: 4 }, () => draws[drawIndex++]);

    expect(result.shotCount).toBe(4);
    expect(result.counts).toEqual({ "0": 2, "1": 2 });
    expect(result.probabilities["0"]).toBeCloseTo(0.5, 14);
    expect(result.probabilities["1"]).toBeCloseTo(0.5, 14);
  });

  it("computes maximally mixed Bell reductions and the corresponding zero Bloch vector", () => {
    const bellState = runCircuit({
      qubitCount: 2,
      operations: [
        { gate: { type: "H", qubit: 0 } },
        { gate: { type: "CNOT", controlQubit: 0, targetQubit: 1 } },
      ],
    });
    const reduced = computeReducedDensityMatrix(bellState, 0);
    expect(reduced.purity).toBeCloseTo(0.5, 14);
    expect(reduced.vonNeumannEntropy).toBeCloseTo(1, 14);
    expect(reduced.isSeparable).toBe(false);
    expect(reduced.matrix.entries[0][0].real).toBeCloseTo(0.5, 14);
    expect(reduced.matrix.entries[1][1].real).toBeCloseTo(0.5, 14);

    const bloch = computeBlochSphereInput(bellState, 0);
    expect(bloch.coordinates).toEqual({ x: 0, y: 0, z: 0 });
    expect(bloch.thetaRadians).toBeNull();
    expect(bloch.phiRadians).toBeNull();

    const productState = runCircuit({
      qubitCount: 2,
      operations: [{ gate: { type: "H", qubit: 0 } }],
    });
    expect(computeReducedDensityMatrix(productState, 0).isSeparable).toBe(true);
  });

  it("computes the positive-Y Bloch coordinate for |+i>", () => {
    const plusI = runCircuit(
      { qubitCount: 1, operations: [] },
      {
        qubitCount: 1,
        amplitudes: [
          { real: Math.SQRT1_2, imaginary: 0 },
          { real: 0, imaginary: Math.SQRT1_2 },
        ],
      },
    );
    const bloch = computeBlochSphereInput(plusI, 0);
    expect(bloch.coordinates.x).toBeCloseTo(0, 14);
    expect(bloch.coordinates.y).toBeCloseTo(1, 14);
    expect(bloch.coordinates.z).toBeCloseTo(0, 14);
  });

  it("rejects malformed circuits and non-normalized initial states without throwing", () => {
    const simulator = new StateVectorSimulator();
    const sparseOperations = new Array<Circuit["operations"][number]>(1);
    const sparseCircuit = simulator.simulate({
      circuit: { qubitCount: 1, operations: sparseOperations },
    });
    expect(sparseCircuit.ok).toBe(false);

    const invalidCircuit = simulator.simulate({
      circuit: {
        qubitCount: 2,
        operations: [{ gate: { type: "CNOT", controlQubit: 0, targetQubit: 0 } }],
      },
    });
    expect(invalidCircuit.ok).toBe(false);
    if (!invalidCircuit.ok) {
      expect(invalidCircuit.error.code).toBe("INVALID_CIRCUIT");
      expect(invalidCircuit.error.operationIndex).toBe(0);
    }

    const invalidState = simulator.simulate({
      circuit: { qubitCount: 1, operations: [] },
      initialState: {
        qubitCount: 1,
        amplitudes: [
          { real: 2, imaginary: 0 },
          { real: 0, imaginary: 0 },
        ],
      },
    });
    expect(invalidState.ok).toBe(false);
    if (!invalidState.ok) {
      expect(invalidState.error.code).toBe("INVALID_STATE");
    }

    const sparseAmplitudes = new Array<QuantumState["amplitudes"][number]>(2);
    const sparseState = simulator.simulate({
      circuit: { qubitCount: 1, operations: [] },
      initialState: { qubitCount: 1, amplitudes: sparseAmplitudes },
    });
    expect(sparseState.ok).toBe(false);

    expect(() => sampleMeasurements({ state: createZeroState(), shots: 0 })).toThrow(
      RangeError,
    );
  });
});
