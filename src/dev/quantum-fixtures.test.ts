import { describe, expect, it } from "vitest";
import {
  exampleMeasurementProbabilities,
  exampleOneQubitCircuit,
  exampleSimulatorOutput,
  exampleTwoQubitCircuit,
  fixtureSimulatorAdapter,
  quantumStateFixtures,
} from "./quantum-fixtures";

describe("development quantum fixtures", () => {
  it("provides labeled single-qubit and Bell-state fixtures", () => {
    const half = Math.SQRT1_2;
    expect(quantumStateFixtures.zero.value.amplitudes).toEqual([
      { real: 1, imaginary: 0 },
      { real: 0, imaginary: 0 },
    ]);
    expect(quantumStateFixtures.one.value.amplitudes).toEqual([
      { real: 0, imaginary: 0 },
      { real: 1, imaginary: 0 },
    ]);
    expect(quantumStateFixtures.plus.value.amplitudes).toEqual([
      { real: half, imaginary: 0 },
      { real: half, imaginary: 0 },
    ]);
    expect(quantumStateFixtures.minus.value.amplitudes).toEqual([
      { real: half, imaginary: 0 },
      { real: -half, imaginary: 0 },
    ]);
    expect(quantumStateFixtures.bell.value.amplitudes).toEqual([
      { real: half, imaginary: 0 },
      { real: 0, imaginary: 0 },
      { real: 0, imaginary: 0 },
      { real: half, imaginary: 0 },
    ]);
    expect(quantumStateFixtures.bell.label).toMatch(/NOT SIMULATED/);
  });

  it("shares one- and two-qubit circuit fixtures using little-endian qubit indices", () => {
    expect(exampleOneQubitCircuit.value.operations).toEqual([
      { gate: { type: "H", qubit: 0 } },
    ]);
    expect(exampleTwoQubitCircuit.value.operations[1]).toEqual({
      gate: { type: "CNOT", controlQubit: 0, targetQubit: 1 },
    });
    expect(exampleTwoQubitCircuit.label).toMatch(/control=q0, target=q1/);
  });

  it("keeps canned simulator and measurement examples visibly tagged as fixtures", () => {
    expect(exampleSimulatorOutput.kind).toBe("development-fixture");
    expect(exampleSimulatorOutput.value.ok).toBe(true);
    expect(exampleSimulatorOutput.label).toMatch(/no circuit was executed/);
    expect(exampleMeasurementProbabilities.value.shotCount).toBe(100);
    expect(exampleMeasurementProbabilities.value.counts).toEqual({
      "00": 50,
      "11": 50,
    });
    expect(exampleMeasurementProbabilities.value.probabilities).toEqual({
      "00": 0.5,
      "11": 0.5,
    });
  });

  it("uses a separate fixture adapter that is not a QuantumSimulator", () => {
    expect(fixtureSimulatorAdapter.kind).toBe("development-fixture-adapter");
    expect(
      fixtureSimulatorAdapter.simulate({
        circuit: exampleTwoQubitCircuit.value,
        initialState: quantumStateFixtures.twoQubitZero.value,
      }),
    ).toBe(exampleSimulatorOutput);
  });
});
