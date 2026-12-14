import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { CompilerWorkbench } from "./index";

describe("CompilerWorkbench", () => {
  it("renders the default Hadamard preset with exact verification, metrics, and gate sequence", () => {
    render(<CompilerWorkbench />);

    expect(screen.getByText("EXACT WITHIN TOLERANCE")).toBeInTheDocument();
    const sequenceRegion = screen.getByLabelText("Compiled gate sequence");
    expect(within(sequenceRegion).getByText("q0")).toBeInTheDocument();
    expect(within(sequenceRegion).getByText("RY")).toBeInTheDocument();
    expect(within(sequenceRegion).getByText("RZ")).toBeInTheDocument();

    expect(screen.getByText("Gate Count")).toBeInTheDocument();
    expect(screen.getByText(/decomposition-to-source/i)).toBeInTheDocument();
    expect(screen.getByLabelText("Target Source U")).toBeInTheDocument();
    expect(screen.getByLabelText("Reconstructed U_gates")).toBeInTheDocument();
  });

  it("supports preset selection including Identity, Pauli X, and parameterized RZ", () => {
    render(<CompilerWorkbench />);

    fireEvent.click(screen.getByRole("button", { name: "I" }));
    expect(
      screen.getByText(/Identity — no gates required \(equivalent within tolerance\)/i),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "X" }));
    const sequenceRegion = screen.getByLabelText("Compiled gate sequence");
    expect(within(sequenceRegion).getByText("RY")).toBeInTheDocument();
    expect(within(sequenceRegion).getByText("RZ")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "RZ(θ)" }));
    const angleInput = screen.getByLabelText("RZ angle (radians)");
    expect(angleInput).toHaveValue("pi/2");

    fireEvent.change(angleInput, { target: { value: "pi/4" } });
    expect(screen.getByText("EXACT WITHIN TOLERANCE")).toBeInTheDocument();
    expect(within(sequenceRegion).getByText(/0\.7854 rad/i)).toBeInTheDocument();
  });

  it("switches between ZYZ minimal, ZYZ canonical, and Native Simplified bases", () => {
    render(<CompilerWorkbench initialPreset="H" />);

    const sequenceRegion = screen.getByLabelText("Compiled gate sequence");
    expect(within(sequenceRegion).getAllByText(/^(RY|RZ)$/)).toHaveLength(2);

    fireEvent.click(screen.getByRole("button", { name: "ZYZ Canonical" }));
    expect(within(sequenceRegion).getAllByText(/^(RY|RZ)$/)).toHaveLength(3);

    fireEvent.click(screen.getByRole("button", { name: "Native Simplified" }));
    expect(within(sequenceRegion).getByText("H")).toBeInTheDocument();
    expect(within(sequenceRegion).queryByText("RY")).not.toBeInTheDocument();
  });

  it("reports structured validation and parse errors for non-unitary or malformed matrices", () => {
    render(<CompilerWorkbench initialPreset="I" />);

    fireEvent.change(screen.getByLabelText("U(0,1) Re"), {
      target: { value: "1" },
    });

    expect(screen.getByText("VALIDATION ERROR")).toBeInTheDocument();
    const alert = screen.getByRole("alert");
    expect(within(alert).getByText("NON_UNITARY")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("U(0,1) Re"), {
      target: { value: "1/0" },
    });
    expect(
      within(screen.getByRole("alert")).getByText("INPUT PARSE ERROR"),
    ).toBeInTheDocument();
    expect(screen.getByText("Division by zero.")).toBeInTheDocument();
  });

  it("distinguishes approximate matches under relaxed tolerance from exact matches", () => {
    render(<CompilerWorkbench initialPreset="I" />);

    fireEvent.change(screen.getByLabelText("U(0,0) Re"), {
      target: { value: "0.7071" },
    });
    fireEvent.change(screen.getByLabelText("U(0,1) Re"), {
      target: { value: "0.7071" },
    });
    fireEvent.change(screen.getByLabelText("U(1,0) Re"), {
      target: { value: "0.7071" },
    });
    fireEvent.change(screen.getByLabelText("U(1,1) Re"), {
      target: { value: "-0.7071" },
    });

    expect(screen.getByText("VALIDATION ERROR")).toBeInTheDocument();
    expect(
      within(screen.getByRole("alert")).getByText("NON_UNITARY"),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "1e-3" }));

    expect(screen.getByText("APPROXIMATE MATCH")).toBeInTheDocument();
    expect(screen.queryByText("EXACT WITHIN TOLERANCE")).not.toBeInTheDocument();
  });

  it("renders the beginner-friendly step-by-step decomposition guide and supports qubit updates", () => {
    const onCompile = vi.fn();
    render(<CompilerWorkbench initialPreset="H" onCompile={onCompile} />);

    expect(onCompile).toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText("Target qubit"), { target: { value: "2" } });
    expect(
      within(screen.getByLabelText("Compiled gate sequence")).getByText("q2"),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: "Step-by-step Guide" }));
    expect(screen.getByText("Validate 2x2 unitary")).toBeInTheDocument();
    expect(screen.getByText("Extract ZYZ Euler angles")).toBeInTheDocument();
    expect(screen.getByText("Build gate sequence")).toBeInTheDocument();
    expect(screen.getByText("Reconstruct & verify equivalence")).toBeInTheDocument();
    expect(screen.getByText(/multiplies on the left/i)).toBeInTheDocument();
  });
});
