import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { exampleTwoQubitCircuit } from "../../../dev/quantum-fixtures";
import type { Circuit } from "../../../types";
import { validateCircuit } from "../model";
import { CircuitComposer } from "./CircuitComposer";
import { ValidationSummaryPanel } from "./ValidationSummaryPanel";

function getGridCell(qubit: number, step: number): HTMLElement {
  const cell = document.querySelector(`[data-qubit="${qubit}"][data-step="${step}"]`);
  if (!(cell instanceof HTMLElement)) {
    throw new Error(`Missing grid cell q${qubit}, step ${step}`);
  }
  return cell;
}

describe("CircuitComposer Inspector & Validation (Milestone 3)", () => {
  it("edits rotation angles with TextField validation, pi presets, and undo synchronization", () => {
    const onCircuitChange = vi.fn<(circuit: Circuit) => void>();
    render(<CircuitComposer onCircuitChange={onCircuitChange} />);

    // Place an Rx gate on q0, step 0 (auto-selected on placement)
    fireEvent.click(screen.getByRole("button", { name: /Rotation X \(Rx\) gate/i }));
    fireEvent.click(within(getGridCell(0, 0)).getByRole("button"));

    const angleInput = screen.getByLabelText(/Rx angle \(radians\)/i);
    expect(angleInput).toHaveValue("π/2");
    expect(onCircuitChange).toHaveBeenLastCalledWith({
      qubitCount: 2,
      operations: [{ gate: { type: "RX", qubit: 0, angleRadians: Math.PI / 2 } }],
    });

    // Type a valid pi expression
    fireEvent.change(angleInput, { target: { value: "pi/4" } });
    expect(angleInput).not.toHaveAttribute("aria-invalid", "true");
    expect(onCircuitChange).toHaveBeenLastCalledWith({
      qubitCount: 2,
      operations: [{ gate: { type: "RX", qubit: 0, angleRadians: Math.PI / 4 } }],
    });

    // Invalid inputs mark field invalid and do not corrupt the emitted circuit
    const callCountBeforeInvalid = onCircuitChange.mock.calls.length;
    fireEvent.change(angleInput, { target: { value: "pi/0" } });
    expect(angleInput).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByText(/non-zero finite number/i)).toBeInTheDocument();
    expect(onCircuitChange).toHaveBeenCalledTimes(callCountBeforeInvalid);

    // Preset button restores valid state and updates circuit
    fireEvent.click(screen.getByRole("button", { name: "-π/2" }));
    expect(angleInput).not.toHaveAttribute("aria-invalid", "true");
    expect(angleInput).toHaveValue("-π/2");
    expect(onCircuitChange).toHaveBeenLastCalledWith({
      qubitCount: 2,
      operations: [{ gate: { type: "RX", qubit: 0, angleRadians: -Math.PI / 2 } }],
    });

    // Undo reverts angle and syncs inspector input
    fireEvent.click(screen.getByRole("button", { name: /Undo/i }));
    expect(angleInput).toHaveValue("π/4");
  });

  it("edits CNOT control/target wires, swaps direction, and rejects invalid/conflicting wires", () => {
    const onCircuitChange = vi.fn<(circuit: Circuit) => void>();
    render(
      <CircuitComposer
        initialCircuit={{
          qubitCount: 3,
          operations: [
            { gate: { type: "CNOT", controlQubit: 0, targetQubit: 1 } },
            { gate: { type: "H", qubit: 2 } },
          ],
        }}
        onCircuitChange={onCircuitChange}
      />,
    );

    // Select CNOT gate on q0, step 0
    fireEvent.click(
      screen.getByRole("button", {
        name: /CNOT control on q0 \(control q0, target q1\) at step 1/i,
      }),
    );

    const inspector = screen.getByLabelText(/CNOT control and target editor/i);
    expect(within(inspector).getByText("Control: q0")).toBeInTheDocument();
    expect(within(inspector).getByText("Target: q1")).toBeInTheDocument();

    const controlSelect = screen.getByLabelText(/CNOT control qubit/i);
    const targetSelect = screen.getByLabelText(/CNOT target qubit/i);

    // Rejects setting target === control
    fireEvent.change(targetSelect, { target: { value: "0" } });
    expect(within(inspector).getByRole("alert")).toHaveTextContent(
      /must be different/i,
    );

    // Rejects setting target to q2 when H(q2) already occupies step 1
    fireEvent.change(targetSelect, { target: { value: "2" } });
    expect(within(inspector).getByRole("alert")).toHaveTextContent(/overlapping/i);

    // Swap control <-> target succeeds cleanly
    fireEvent.click(
      screen.getByRole("button", { name: /Swap control and target qubits/i }),
    );
    expect(within(inspector).queryByRole("alert")).not.toBeInTheDocument();
    expect(within(inspector).getByText("Control: q1")).toBeInTheDocument();
    expect(within(inspector).getByText("Target: q0")).toBeInTheDocument();
    expect(controlSelect).toHaveValue("1");
    expect(targetSelect).toHaveValue("0");

    expect(onCircuitChange).toHaveBeenLastCalledWith({
      qubitCount: 3,
      operations: [
        { gate: { type: "CNOT", controlQubit: 1, targetQubit: 0 } },
        { gate: { type: "H", qubit: 2 } },
      ],
    });
  });

  it("updates the structured ValidationSummaryPanel across empty, valid, and error states", () => {
    render(<CircuitComposer />);

    const validationSection = screen.getByRole("region", {
      name: /Circuit Validation/i,
    });
    expect(
      within(validationSection).getByText("Circuit valid (empty)"),
    ).toBeInTheDocument();
    expect(
      within(validationSection).getByText(/Circuit has no gates yet/i),
    ).toBeInTheDocument();

    // Placing a gate transitions validation summary to populated valid state
    fireEvent.click(screen.getByRole("button", { name: /Hadamard \(H\) gate/i }));
    fireEvent.click(within(getGridCell(0, 0)).getByRole("button"));
    expect(within(validationSection).getByText("Circuit valid")).toBeInTheDocument();
    expect(
      within(validationSection).getByText(/2 qubits · 1 operation/i),
    ).toBeInTheDocument();
    expect(
      within(validationSection).getByText(
        /All gate indices, CNOT connections, and rotation angles are valid/i,
      ),
    ).toBeInTheDocument();

    // Also verify initialCircuit hydration renders Bell circuit summary
    const { unmount } = render(
      <CircuitComposer initialCircuit={exampleTwoQubitCircuit.value} />,
    );
    expect(screen.getByText(/2 qubits · 2 operations/i)).toBeInTheDocument();
    unmount();

    // Directly verify ValidationSummaryPanel renders operation errors clearly
    const invalidValidation = validateCircuit({
      qubitCount: 2,
      operations: [{ gate: { type: "CNOT", controlQubit: 1, targetQubit: 1 } }],
    });
    render(
      <ValidationSummaryPanel
        operationCount={1}
        qubitCount={2}
        validation={invalidValidation}
      />,
    );
    expect(screen.getByText("Circuit invalid")).toBeInTheDocument();
    expect(
      screen.getByText(/CNOT control and target qubits must differ/i),
    ).toBeInTheDocument();
  });
});
