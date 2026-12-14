import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { BlochSphereInput, QuantumState } from "../../types";
import { BlochSphereView } from "./BlochSphereView";

const zeroStateInput: BlochSphereInput = {
  qubitIndex: 0,
  coordinates: { x: 0, y: 0, z: 1 },
  thetaRadians: 0,
  phiRadians: null,
};

const plusStateInput: BlochSphereInput = {
  qubitIndex: 0,
  coordinates: { x: 1, y: 0, z: 0 },
  thetaRadians: Math.PI / 2,
  phiRadians: 0,
};

const maximallyMixedQubit1: BlochSphereInput = {
  qubitIndex: 1,
  coordinates: { x: 0, y: 0, z: 0 },
  thetaRadians: null,
  phiRadians: null,
};

describe("BlochSphereView", () => {
  it("sizes the canvas backing store to its container", () => {
    const getContext = vi
      .spyOn(HTMLCanvasElement.prototype, "getContext")
      .mockReturnValue(null);

    try {
      render(<BlochSphereView blochInput={zeroStateInput} />);

      const canvas = document.querySelector("canvas");
      expect(canvas).not.toBeNull();
      expect(canvas?.width).toBe(360);
      expect(canvas?.height).toBe(360);
    } finally {
      getContext.mockRestore();
    }
  });

  it("renders cartesian and spherical readouts including null phi at |0>", () => {
    render(<BlochSphereView blochInput={zeroStateInput} />);

    expect(
      screen.getByRole("img", { name: /3D Bloch sphere for qubit q0/i }),
    ).toBeInTheDocument();
    expect(screen.getAllByText("1.000")).toHaveLength(2);
    expect(screen.getByText("0.0°")).toBeInTheDocument();
    expect(screen.getAllByText("Undefined").length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText(/PURE SUBSYSTEM/i)).toBeInTheDocument();
  });

  it("respects prefers-reduced-motion during state transitions", () => {
    const originalMatchMedia = window.matchMedia;
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: query === "(prefers-reduced-motion: reduce)",
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));

    try {
      render(
        <BlochSphereView
          animateTransitions={true}
          beforeAfter={{
            before: zeroStateInput,
            after: plusStateInput,
            gateLabel: "H(q0)",
          }}
        />,
      );

      expect(screen.getByText("(1.000, 0.000, 0.000)")).toBeInTheDocument();
      fireEvent.click(screen.getByRole("button", { name: /Replay transition/i }));
      expect(screen.getByText("90.0°")).toBeInTheDocument();
    } finally {
      window.matchMedia = originalMatchMedia;
    }
  });

  it("shows maximally mixed status and subsystem warning when vector norm is zero", () => {
    render(
      <BlochSphereView
        qubits={[
          {
            bloch: {
              qubitIndex: 0,
              coordinates: { x: 0, y: 0, z: 0 },
              thetaRadians: null,
              phiRadians: null,
            },
            purity: 0.5,
            isMixedOrEntangled: true,
          },
          {
            bloch: maximallyMixedQubit1,
            purity: 0.5,
            isMixedOrEntangled: true,
          },
        ]}
      />,
    );

    expect(screen.getByText(/MAXIMALLY MIXED/i)).toBeInTheDocument();
    expect(screen.getByText(/0\.500/)).toBeInTheDocument();
    expect(screen.getByRole("note")).toHaveTextContent(
      /cannot represent joint multi-qubit correlations/i,
    );
  });

  it("supports individual qubit selection in multi-qubit views", () => {
    const onSelectQubit = vi.fn();

    render(
      <BlochSphereView
        onSelectQubit={onSelectQubit}
        qubits={[
          { bloch: zeroStateInput, qubitLabel: "q0" },
          { bloch: { ...plusStateInput, qubitIndex: 1 }, qubitLabel: "q1" },
        ]}
      />,
    );

    const q0Button = screen.getByRole("button", { name: /Inspect q0 Bloch state/i });
    const q1Button = screen.getByRole("button", { name: /Inspect q1 Bloch state/i });

    expect(q0Button).toHaveAttribute("aria-pressed", "true");
    expect(q1Button).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(q1Button);
    expect(onSelectQubit).toHaveBeenCalledWith(1);
    expect(q1Button).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText("90.0°")).toBeInTheDocument();
  });

  it("displays before-and-after gate comparison and interactive controls", () => {
    render(
      <BlochSphereView
        animateTransitions={false}
        beforeAfter={{
          before: zeroStateInput,
          after: plusStateInput,
          gateLabel: "H(q0)",
        }}
      />,
    );

    expect(screen.getByText(/GATE TRANSFORMATION · H\(q0\)/i)).toBeInTheDocument();
    expect(screen.getByText("(0.000, 0.000, 1.000)")).toBeInTheDocument();
    expect(screen.getByText("(1.000, 0.000, 0.000)")).toBeInTheDocument();

    const toggleButton = screen.getByRole("button", { name: /Hide before state/i });
    fireEvent.click(toggleButton);
    expect(
      screen.getByRole("button", { name: /Show before state/i }),
    ).toBeInTheDocument();

    const replayButton = screen.getByRole("button", { name: /Replay transition/i });
    fireEvent.click(replayButton);

    const xyButton = screen.getByRole("button", {
      name: /Top-down view of the XY equator/i,
    });
    fireEvent.click(xyButton);
    expect(xyButton).toHaveAttribute("aria-pressed", "true");

    const canvas = screen.getByRole("img", { name: /3D Bloch sphere for qubit q0/i });
    fireEvent.keyDown(canvas, { key: "ArrowRight" });
    expect(xyButton).toHaveAttribute("aria-pressed", "false");

    fireEvent.keyDown(canvas, { key: "Home" });
    expect(
      screen.getByRole("button", { name: /Standard 3D Bloch perspective/i }),
    ).toHaveAttribute("aria-pressed", "true");
  });

  it("shows an honest engine-pending state when QuantumState lacks a resolver", () => {
    const sampleTwoQubitState: QuantumState = {
      qubitCount: 2,
      amplitudes: [
        { real: Math.SQRT1_2, imaginary: 0 },
        { real: 0, imaginary: 0 },
        { real: 0, imaginary: 0 },
        { real: Math.SQRT1_2, imaginary: 0 },
      ],
    };

    render(<BlochSphereView state={sampleTwoQubitState} />);

    expect(screen.getByText(/ENGINE API PENDING/i)).toBeInTheDocument();
    expect(
      screen.getByText(/reduced-state Bloch resolver has not been connected yet/i),
    ).toBeInTheDocument();
  });

  it("consumes an injected engine Bloch reduction resolver for multi-qubit states", () => {
    const sampleTwoQubitState: QuantumState = {
      qubitCount: 2,
      amplitudes: [
        { real: Math.SQRT1_2, imaginary: 0 },
        { real: Math.SQRT1_2, imaginary: 0 },
        { real: 0, imaginary: 0 },
        { real: 0, imaginary: 0 },
      ],
    };

    const resolveBlochInput = vi.fn(
      (_state: QuantumState, qubitIndex: number): BlochSphereInput =>
        qubitIndex === 0
          ? plusStateInput
          : {
              qubitIndex: 1,
              coordinates: { x: 0, y: 0, z: 1 },
              thetaRadians: 0,
              phiRadians: null,
            },
    );

    render(
      <BlochSphereView
        resolveBlochInput={resolveBlochInput}
        state={sampleTwoQubitState}
      />,
    );

    expect(resolveBlochInput).toHaveBeenCalledWith(sampleTwoQubitState, 0);
    expect(resolveBlochInput).toHaveBeenCalledWith(sampleTwoQubitState, 1);
    expect(screen.getByText(/REDUCED SUBSYSTEM/i)).toBeInTheDocument();
    expect(screen.getByText("90.0°")).toBeInTheDocument();
  });

  it("renders a callback error instead of throwing or fabricating coordinates", () => {
    const state: QuantumState = {
      qubitCount: 1,
      amplitudes: [
        { real: 1, imaginary: 0 },
        { real: 0, imaginary: 0 },
      ],
    };

    render(
      <BlochSphereView
        resolveBlochInput={() => {
          throw new Error("Resolver unavailable");
        }}
        state={state}
      />,
    );

    expect(screen.getByRole("alert")).toHaveTextContent(/Resolver unavailable/i);
  });
});
