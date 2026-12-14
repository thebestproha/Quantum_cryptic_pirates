import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import {
  type Circuit,
  CircuitComposer,
  DEFAULT_QUBIT_COUNT,
  DEFAULT_STEP_COUNT,
  fromCircuit,
  MAX_QUBIT_COUNT,
  MIN_QUBIT_COUNT,
  toCircuit,
  validateCircuit,
} from "./index";

function getGridCell(qubit: number, step: number): HTMLElement {
  const cell = document.querySelector(`[data-qubit="${qubit}"][data-step="${step}"]`);
  if (!(cell instanceof HTMLElement)) {
    throw new Error(`Missing grid cell q${qubit}, step ${step}`);
  }
  return cell;
}

describe("circuit-builder public entry point and accessibility edge cases", () => {
  it("exports CircuitComposer, model constants, and pure conversion/validation helpers", () => {
    expect(MIN_QUBIT_COUNT).toBe(1);
    expect(MAX_QUBIT_COUNT).toBe(6);
    expect(DEFAULT_QUBIT_COUNT).toBe(2);
    expect(DEFAULT_STEP_COUNT).toBe(8);

    const circuit: Circuit = {
      qubitCount: 2,
      operations: [
        { gate: { type: "RY", qubit: 0, angleRadians: Math.PI / 3 } },
        { gate: { type: "RZ", qubit: 1, angleRadians: -Math.PI / 6 } },
      ],
    };

    expect(validateCircuit(circuit).isValid).toBe(true);
    expect(toCircuit(fromCircuit(circuit))).toEqual(circuit);
  });

  it("supports Home/End grid navigation, Backspace deletion, and Escape cancelling pending CNOT", () => {
    const onCircuitChange = vi.fn<(circuit: Circuit) => void>();
    render(
      <CircuitComposer enableDevFixtures={false} onCircuitChange={onCircuitChange} />,
    );

    // Home/End navigation across steps
    const startButton = within(getGridCell(0, 0)).getByRole("button");
    startButton.focus();
    fireEvent.keyDown(startButton, { key: "End" });
    const lastStepButton = within(getGridCell(0, DEFAULT_STEP_COUNT - 1)).getByRole(
      "button",
    );
    expect(lastStepButton).toHaveFocus();

    fireEvent.keyDown(lastStepButton, { key: "Home" });
    expect(startButton).toHaveFocus();

    // Start CNOT placement then cancel with Escape
    fireEvent.click(
      screen.getByRole("button", { name: /Controlled-NOT \(CNOT\) gate/i }),
    );
    fireEvent.click(startButton);
    expect(screen.getByRole("status")).toHaveTextContent(/CNOT control placed/i);

    const q1Button = within(getGridCell(1, 0)).getByRole("button");
    fireEvent.keyDown(q1Button, { key: "Escape" });
    expect(screen.getByRole("status")).toHaveTextContent(/Cancelled CNOT placement/i);

    // Place Ry gate, verify boundary disabled move buttons, edit angle, then remove with Backspace
    fireEvent.click(screen.getByRole("button", { name: /Rotation Y \(Ry\) gate/i }));
    fireEvent.click(startButton);

    expect(
      screen.getByRole("button", { name: /Move selected gate left/i }),
    ).toBeDisabled();
    expect(
      screen.getByRole("button", { name: /Move selected gate up/i }),
    ).toBeDisabled();
    expect(
      screen.getByRole("button", { name: /Move selected gate right/i }),
    ).toBeEnabled();
    expect(
      screen.getByRole("button", { name: /Move selected gate down/i }),
    ).toBeEnabled();

    const ryInput = screen.getByLabelText(/Ry angle \(radians\)/i);
    fireEvent.change(ryInput, { target: { value: "0.75" } });
    expect(onCircuitChange).toHaveBeenLastCalledWith({
      qubitCount: 2,
      operations: [{ gate: { type: "RY", qubit: 0, angleRadians: 0.75 } }],
    });

    const placedRy = screen.getByRole("button", {
      name: /Ry\(0\.75\) gate on q0 at step 1/i,
    });
    fireEvent.keyDown(placedRy, { key: "Backspace" });
    expect(onCircuitChange).toHaveBeenLastCalledWith({
      qubitCount: 2,
      operations: [],
    });
  });

  it("supports Rz rotation gate editing and Selection-bar move buttons", () => {
    const onCircuitChange = vi.fn<(circuit: Circuit) => void>();
    render(
      <CircuitComposer enableDevFixtures={false} onCircuitChange={onCircuitChange} />,
    );

    fireEvent.click(screen.getByRole("button", { name: /Rotation Z \(Rz\) gate/i }));
    fireEvent.click(within(getGridCell(0, 0)).getByRole("button"));

    fireEvent.click(screen.getByRole("button", { name: "π" }));
    fireEvent.click(screen.getByRole("button", { name: /Move selected gate down/i }));
    fireEvent.click(screen.getByRole("button", { name: /Move selected gate right/i }));

    expect(
      screen.getByRole("button", { name: /Rz\(π\) gate on q1 at step 2/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Move selected gate down/i }),
    ).toBeDisabled();
    expect(onCircuitChange).toHaveBeenLastCalledWith({
      qubitCount: 2,
      operations: [{ gate: { type: "RZ", qubit: 1, angleRadians: Math.PI } }],
    });
  });
});
