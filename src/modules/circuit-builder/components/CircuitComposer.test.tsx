import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { exampleTwoQubitCircuit } from "../../../dev/quantum-fixtures";
import type { Circuit } from "../../../types";
import { CircuitComposer } from "./CircuitComposer";

function getGridCell(qubit: number, step: number): HTMLElement {
  const cell = document.querySelector(`[data-qubit="${qubit}"][data-step="${step}"]`);
  if (!(cell instanceof HTMLElement)) {
    throw new Error(`Missing grid cell q${qubit}, step ${step}`);
  }
  return cell;
}

describe("CircuitComposer (Milestone 2)", () => {
  it("renders all eight palette gates and default two-qubit register with q0 LSB badge", () => {
    render(<CircuitComposer />);

    expect(screen.getByRole("button", { name: /Hadamard \(H\) gate/i })).toBeEnabled();
    expect(screen.getByRole("button", { name: /Pauli-X \(X\) gate/i })).toBeEnabled();
    expect(screen.getByRole("button", { name: /Pauli-Y \(Y\) gate/i })).toBeEnabled();
    expect(screen.getByRole("button", { name: /Pauli-Z \(Z\) gate/i })).toBeEnabled();
    expect(
      screen.getByRole("button", { name: /Controlled-NOT \(CNOT\) gate/i }),
    ).toBeEnabled();
    expect(
      screen.getByRole("button", { name: /Rotation X \(Rx\) gate/i }),
    ).toBeEnabled();
    expect(
      screen.getByRole("button", { name: /Rotation Y \(Ry\) gate/i }),
    ).toBeEnabled();
    expect(
      screen.getByRole("button", { name: /Rotation Z \(Rz\) gate/i }),
    ).toBeEnabled();

    const q0Row = screen.getByRole("row", { name: /Qubit q0, least significant bit/i });
    expect(within(q0Row).getByText("LSB")).toBeInTheDocument();
    expect(screen.getByRole("row", { name: /^Qubit q1$/i })).toBeInTheDocument();
    expect(screen.getAllByRole("columnheader")).toHaveLength(9);
  });

  it("supports keyboard grid navigation, armed gate placement, reordering, and deletion", () => {
    const onCircuitChange = vi.fn<(circuit: Circuit) => void>();
    render(<CircuitComposer onCircuitChange={onCircuitChange} />);

    // Arm Hadamard gate from palette
    const hadamardButton = screen.getByRole("button", { name: /Hadamard \(H\) gate/i });
    fireEvent.click(hadamardButton);
    expect(hadamardButton).toHaveAttribute("aria-pressed", "true");

    // Navigate with arrow keys from (q0, step 0) -> (q1, step 1)
    const startCellButton = within(getGridCell(0, 0)).getByRole("button");
    startCellButton.focus();
    fireEvent.keyDown(startCellButton, { key: "ArrowRight" });
    const step1Button = within(getGridCell(0, 1)).getByRole("button");
    expect(step1Button).toHaveFocus();

    fireEvent.keyDown(step1Button, { key: "ArrowDown" });
    const targetButton = within(getGridCell(1, 1)).getByRole("button");
    expect(targetButton).toHaveFocus();

    // Activate empty slot to place H on q1 at step 2 (0-based step 1)
    fireEvent.click(targetButton);
    const placedTile = screen.getByRole("button", {
      name: /H gate on q1 at step 2/i,
    });
    expect(placedTile).toBeInTheDocument();
    expect(onCircuitChange).toHaveBeenLastCalledWith({
      qubitCount: 2,
      operations: [{ gate: { type: "H", qubit: 1 } }],
    });

    // Escape disarms the palette gate
    fireEvent.keyDown(placedTile, { key: "Escape" });
    expect(hadamardButton).toHaveAttribute("aria-pressed", "false");

    // Shift+ArrowRight reorders placed gate to step 3
    fireEvent.keyDown(placedTile, { key: "ArrowRight", shiftKey: true });
    const movedTile = screen.getByRole("button", {
      name: /H gate on q1 at step 3/i,
    });
    expect(movedTile).toBeInTheDocument();

    // Delete key removes the placed gate
    fireEvent.keyDown(movedTile, { key: "Delete" });
    expect(
      screen.queryByRole("button", { name: /H gate on q1 at step 3/i }),
    ).not.toBeInTheDocument();
    expect(onCircuitChange).toHaveBeenLastCalledWith({
      qubitCount: 2,
      operations: [],
    });
  });

  it("supports drag-and-drop gate placement, drop-zone feedback, and moving placed gates", () => {
    const onCircuitChange = vi.fn<(circuit: Circuit) => void>();
    render(<CircuitComposer onCircuitChange={onCircuitChange} />);

    const pauliXButton = screen.getByRole("button", { name: /Pauli-X \(X\) gate/i });
    const targetCell = getGridCell(0, 0);

    fireEvent.dragStart(pauliXButton);
    fireEvent.dragOver(targetCell);
    expect(targetCell).toHaveClass("is-drop-valid");

    fireEvent.drop(targetCell);
    const placedX = screen.getByRole("button", { name: /X gate on q0 at step 1/i });
    expect(placedX).toBeInTheDocument();

    // Dragging another gate over an occupied cell marks it invalid
    const pauliYButton = screen.getByRole("button", { name: /Pauli-Y \(Y\) gate/i });
    fireEvent.dragStart(pauliYButton);
    fireEvent.dragOver(targetCell);
    expect(targetCell).toHaveClass("is-drop-invalid");
    fireEvent.dragEnd(pauliYButton);

    // Dragging placed X gate moves it to (q1, step 2)
    const destinationCell = getGridCell(1, 2);
    fireEvent.dragStart(placedX);
    fireEvent.dragOver(destinationCell);
    expect(destinationCell).toHaveClass("is-drop-valid");
    fireEvent.drop(destinationCell);

    expect(
      screen.getByRole("button", { name: /X gate on q1 at step 3/i }),
    ).toBeInTheDocument();
    expect(onCircuitChange).toHaveBeenLastCalledWith({
      qubitCount: 2,
      operations: [{ gate: { type: "X", qubit: 1 } }],
    });
  });

  it("places two-step CNOT control and target nodes across wires in either direction", () => {
    const onCircuitChange = vi.fn<(circuit: Circuit) => void>();
    render(<CircuitComposer onCircuitChange={onCircuitChange} />);

    fireEvent.click(
      screen.getByRole("button", { name: /Controlled-NOT \(CNOT\) gate/i }),
    );

    // Choose control on q1, step 0 -> target on q0, step 0 (reverse direction)
    fireEvent.click(within(getGridCell(1, 0)).getByRole("button"));
    expect(screen.getByRole("status")).toHaveTextContent(
      /CNOT control placed on q1 at step 1/i,
    );

    fireEvent.click(within(getGridCell(0, 0)).getByRole("button"));
    expect(
      screen.getByRole("button", {
        name: /CNOT control on q1 \(control q1, target q0\) at step 1/i,
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", {
        name: /CNOT target on q0 \(control q1, target q0\) at step 1/i,
      }),
    ).toBeInTheDocument();

    expect(onCircuitChange).toHaveBeenLastCalledWith({
      qubitCount: 2,
      operations: [{ gate: { type: "CNOT", controlQubit: 1, targetQubit: 0 } }],
    });
  });

  it("enforces 1-6 qubit bounds, removes wire gates cleanly, and disables CNOT on 1 qubit", () => {
    const onCircuitChange = vi.fn<(circuit: Circuit) => void>();
    render(<CircuitComposer onCircuitChange={onCircuitChange} />);

    const addQubitBtn = screen.getByRole("button", { name: /Add qubit/i });
    fireEvent.click(addQubitBtn); // 3 qubits

    // Place H on q1 and Z on q2
    fireEvent.click(screen.getByRole("button", { name: /Hadamard \(H\) gate/i }));
    fireEvent.click(within(getGridCell(1, 0)).getByRole("button"));
    fireEvent.click(screen.getByRole("button", { name: /Pauli-Z \(Z\) gate/i }));
    fireEvent.click(within(getGridCell(2, 1)).getByRole("button"));

    // Remove middle wire q1 -> drops H(q1) and shifts Z(q2) to Z(q1)
    fireEvent.click(screen.getByRole("button", { name: /Remove qubit q1/i }));
    expect(onCircuitChange).toHaveBeenLastCalledWith({
      qubitCount: 2,
      operations: [{ gate: { type: "Z", qubit: 1 } }],
    });

    // Add up to max 6 qubits
    fireEvent.click(addQubitBtn);
    fireEvent.click(addQubitBtn);
    fireEvent.click(addQubitBtn);
    fireEvent.click(addQubitBtn);
    expect(addQubitBtn).toBeDisabled();
    expect(screen.getByRole("row", { name: /^Qubit q5$/i })).toBeInTheDocument();

    // Remove down to min 1 qubit -> disables remove and CNOT palette item
    const removeLastBtn = screen.getByRole("button", { name: /^Remove qubit$/i });
    for (let i = 0; i < 5; i += 1) {
      fireEvent.click(removeLastBtn);
    }
    expect(removeLastBtn).toBeDisabled();
    expect(screen.getByRole("button", { name: /Remove qubit q0/i })).toBeDisabled();
    expect(
      screen.getByRole("button", { name: /Controlled-NOT \(CNOT\) gate/i }),
    ).toBeDisabled();
  });

  it("wires Undo, Redo, Clear, and Reset controls to the composer baseline", () => {
    const onCircuitChange = vi.fn<(circuit: Circuit) => void>();
    render(
      <CircuitComposer
        initialCircuit={exampleTwoQubitCircuit.value}
        onCircuitChange={onCircuitChange}
      />,
    );

    expect(
      screen.getByRole("button", { name: /H gate on q0 at step 1/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", {
        name: /CNOT control on q0 \(control q0, target q1\) at step 2/i,
      }),
    ).toBeInTheDocument();

    const undoBtn = screen.getByRole("button", { name: /Undo/i });
    const redoBtn = screen.getByRole("button", { name: /Redo/i });
    const clearBtn = screen.getByRole("button", { name: /Clear/i });
    const resetBtn = screen.getByRole("button", { name: /Reset/i });

    expect(undoBtn).toBeDisabled();
    expect(redoBtn).toBeDisabled();

    fireEvent.click(clearBtn);
    expect(
      screen.queryByRole("button", { name: /H gate on q0 at step 1/i }),
    ).not.toBeInTheDocument();
    expect(clearBtn).toBeDisabled();
    expect(undoBtn).toBeEnabled();

    fireEvent.click(undoBtn);
    expect(
      screen.getByRole("button", { name: /H gate on q0 at step 1/i }),
    ).toBeInTheDocument();
    expect(redoBtn).toBeEnabled();

    fireEvent.click(redoBtn);
    expect(clearBtn).toBeDisabled();

    fireEvent.click(resetBtn);
    expect(onCircuitChange).toHaveBeenLastCalledWith(exampleTwoQubitCircuit.value);
  });
});
