import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { QuantumSimulator } from "../../types";
import { TutorialsWorkspace } from "./index";

describe("TutorialsWorkspace", () => {
  it("renders beginner lessons, handles exercise feedback, and shows honest unconnected simulator status", () => {
    const onStepCompleted = vi.fn();
    render(<TutorialsWorkspace onStepCompleted={onStepCompleted} />);

    expect(
      screen.getByRole("heading", { name: "Qubits & Basis States" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Computational Basis Vectors" }),
    ).toBeInTheDocument();

    // Wrong exercise option shows hint
    fireEvent.click(screen.getByRole("button", { name: /-0\.5, because i\^2 = -1/i }));
    expect(screen.getByText("NOT QUITE — HINT")).toBeInTheDocument();

    // Correct exercise option shows explanation and updates completion
    fireEvent.click(screen.getByRole("button", { name: /0\.5 \(50%\)/i }));
    expect(screen.getByText("CORRECT")).toBeInTheDocument();
    expect(onStepCompleted).toHaveBeenCalledWith("qubits-basis-intro");
    expect(screen.getByText(/1 of \d+ steps completed/i)).toBeInTheDocument();

    // Next step has a worked example and no simulator attached
    fireEvent.click(screen.getByRole("button", { name: "Next step" }));
    expect(screen.getByText("Worked Example: Pauli-X Bit Flip")).toBeInTheDocument();
    expect(screen.getByText("SIMULATOR NOT CONNECTED")).toBeInTheDocument();
  });

  it("supports interactive little-endian bit-order exploration in Lesson 4", () => {
    render(<TutorialsWorkspace initialTopicId="little-endian-entanglement" />);

    const explorer = screen.getByLabelText("Little-endian basis explorer");
    expect(within(explorer).getByText("|01>")).toBeInTheDocument();
    expect(within(explorer).getByText("|11>")).toBeInTheDocument();

    // Flip q0 to 0 and q1 to 1 -> index 2, ket |10>, CNOT(c=q0, t=q1) keeps |10>
    fireEvent.click(within(explorer).getByRole("button", { name: /q0 \(LSB\): 1/i }));
    fireEvent.click(within(explorer).getByRole("button", { name: /q1 \(MSB\): 0/i }));

    expect(within(explorer).getByText("2")).toBeInTheDocument();
    expect(within(explorer).getAllByText("|10>")).toHaveLength(2);
  });

  it("executes worked examples and renders step states when a QuantumSimulator is injected", () => {
    const invSqrt2 = Math.SQRT1_2;
    const stubSimulator: QuantumSimulator = {
      simulate: vi.fn().mockReturnValue({
        ok: true,
        result: {
          state: {
            qubitCount: 2,
            amplitudes: [
              { real: invSqrt2, imaginary: 0 },
              { real: 0, imaginary: 0 },
              { real: 0, imaginary: 0 },
              { real: invSqrt2, imaginary: 0 },
            ],
          },
          stepStates: [
            {
              qubitCount: 2,
              amplitudes: [
                { real: invSqrt2, imaginary: 0 },
                { real: invSqrt2, imaginary: 0 },
                { real: 0, imaginary: 0 },
                { real: 0, imaginary: 0 },
              ],
            },
            {
              qubitCount: 2,
              amplitudes: [
                { real: invSqrt2, imaginary: 0 },
                { real: 0, imaginary: 0 },
                { real: 0, imaginary: 0 },
                { real: invSqrt2, imaginary: 0 },
              ],
            },
          ],
        },
      }),
    };

    render(
      <TutorialsWorkspace
        initialTopicId="little-endian-entanglement"
        simulator={stubSimulator}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Next step" }));
    expect(screen.getByText("SIMULATED VIA ENGINE")).toBeInTheDocument();
    expect(screen.getByText("|01>")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "After gate 2" }));
    expect(screen.getByText("|11>")).toBeInTheDocument();
    expect(screen.getAllByText("50.0%")).toHaveLength(2);
  });

  it("displays structured error output if the injected QuantumSimulator fails", () => {
    const errorSimulator: QuantumSimulator = {
      simulate: () => ({
        ok: false,
        error: {
          code: "NUMERICAL_FAILURE",
          message: "State lost normalization.",
        },
      }),
    };

    render(<TutorialsWorkspace simulator={errorSimulator} />);
    fireEvent.click(screen.getByRole("button", { name: "Next step" }));

    expect(screen.getByText("SIMULATION ERROR")).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("NUMERICAL_FAILURE");
  });
});
