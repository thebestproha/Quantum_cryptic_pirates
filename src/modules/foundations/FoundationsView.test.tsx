import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type {
  BlochSphereInput,
  Circuit,
  MeasurementRequest,
  MeasurementResult,
  QuantumSimulator,
  QuantumState,
} from "../../types";
import { FoundationsView } from "./FoundationsView";
import type { FoundationsEngineBridge } from "./types";

const half = Math.SQRT1_2;

const STATE_ZERO: QuantumState = {
  qubitCount: 1,
  amplitudes: [
    { real: 1, imaginary: 0 },
    { real: 0, imaginary: 0 },
  ],
};

const STATE_ONE: QuantumState = {
  qubitCount: 1,
  amplitudes: [
    { real: 0, imaginary: 0 },
    { real: 1, imaginary: 0 },
  ],
};

const STATE_PLUS: QuantumState = {
  qubitCount: 1,
  amplitudes: [
    { real: half, imaginary: 0 },
    { real: half, imaginary: 0 },
  ],
};

const STATE_MINUS: QuantumState = {
  qubitCount: 1,
  amplitudes: [
    { real: half, imaginary: 0 },
    { real: -half, imaginary: 0 },
  ],
};

const STATE_PLUS_I: QuantumState = {
  qubitCount: 1,
  amplitudes: [
    { real: half, imaginary: 0 },
    { real: 0, imaginary: half },
  ],
};

const STATE_01_2Q: QuantumState = {
  qubitCount: 2,
  amplitudes: [
    { real: 0, imaginary: 0 },
    { real: 1, imaginary: 0 },
    { real: 0, imaginary: 0 },
    { real: 0, imaginary: 0 },
  ],
};

const STATE_10_2Q: QuantumState = {
  qubitCount: 2,
  amplitudes: [
    { real: 0, imaginary: 0 },
    { real: 0, imaginary: 0 },
    { real: 1, imaginary: 0 },
    { real: 0, imaginary: 0 },
  ],
};

const STATE_BELL: QuantumState = {
  qubitCount: 2,
  amplitudes: [
    { real: half, imaginary: 0 },
    { real: 0, imaginary: 0 },
    { real: 0, imaginary: 0 },
    { real: half, imaginary: 0 },
  ],
};

function createTestEngine(): FoundationsEngineBridge {
  const simulator: QuantumSimulator = {
    simulate: ({ circuit }: { readonly circuit: Circuit }) => {
      const opsKey = circuit.operations
        .map((op) =>
          "angleRadians" in op.gate
            ? `${op.gate.type}(${op.gate.qubit},${op.gate.angleRadians.toFixed(2)})`
            : op.gate.type === "CNOT"
              ? `CNOT(${op.gate.controlQubit},${op.gate.targetQubit})`
              : `${op.gate.type}(${op.gate.qubit})`,
        )
        .join(";");

      if (circuit.qubitCount === 2) {
        if (opsKey === "X(0)") {
          return {
            ok: true,
            result: { state: STATE_01_2Q, stepStates: [STATE_01_2Q] },
          };
        }
        if (opsKey === "X(1)") {
          return {
            ok: true,
            result: { state: STATE_10_2Q, stepStates: [STATE_10_2Q] },
          };
        }
        if (opsKey === "H(0);CNOT(0,1)") {
          return {
            ok: true,
            result: { state: STATE_BELL, stepStates: [STATE_BELL, STATE_BELL] },
          };
        }
      }

      if (opsKey === "") {
        return { ok: true, result: { state: STATE_ZERO, stepStates: [] } };
      }
      if (opsKey === "X(0)") {
        return { ok: true, result: { state: STATE_ONE, stepStates: [STATE_ONE] } };
      }
      if (opsKey === "H(0)") {
        return { ok: true, result: { state: STATE_PLUS, stepStates: [STATE_PLUS] } };
      }
      if (opsKey === "H(0);Z(0)") {
        return {
          ok: true,
          result: { state: STATE_MINUS, stepStates: [STATE_PLUS, STATE_MINUS] },
        };
      }
      if (opsKey === "H(0);RZ(0,1.57)") {
        return {
          ok: true,
          result: { state: STATE_PLUS_I, stepStates: [STATE_PLUS, STATE_PLUS_I] },
        };
      }
      if (opsKey === "X(0);RZ(0,3.14)") {
        return {
          ok: true,
          result: {
            state: {
              qubitCount: 1,
              amplitudes: [
                { real: 0, imaginary: 0 },
                { real: 0, imaginary: 1 },
              ],
            },
            stepStates: [STATE_ONE],
          },
        };
      }

      return { ok: true, result: { state: STATE_PLUS, stepStates: [STATE_PLUS] } };
    },
  };

  const measure = ({ shots }: MeasurementRequest): MeasurementResult => ({
    shotCount: shots,
    counts: { "0": shots / 2, "1": shots / 2 },
    probabilities: { "0": 0.5, "1": 0.5 },
  });

  const resolveBlochInput = (
    state: QuantumState,
    qubitIndex: number,
  ): BlochSphereInput => {
    if (state === STATE_BELL) {
      return {
        qubitIndex,
        coordinates: { x: 0, y: 0, z: 0 },
        thetaRadians: null,
        phiRadians: null,
      };
    }
    if (state === STATE_MINUS) {
      return {
        qubitIndex,
        coordinates: { x: -1, y: 0, z: 0 },
        thetaRadians: Math.PI / 2,
        phiRadians: Math.PI,
      };
    }
    if (state === STATE_PLUS_I) {
      return {
        qubitIndex,
        coordinates: { x: 0, y: 1, z: 0 },
        thetaRadians: Math.PI / 2,
        phiRadians: Math.PI / 2,
      };
    }
    if (state === STATE_PLUS) {
      return {
        qubitIndex,
        coordinates: { x: 1, y: 0, z: 0 },
        thetaRadians: Math.PI / 2,
        phiRadians: 0,
      };
    }
    if (state === STATE_ONE) {
      return {
        qubitIndex,
        coordinates: { x: 0, y: 0, z: -1 },
        thetaRadians: Math.PI,
        phiRadians: null,
      };
    }
    return {
      qubitIndex,
      coordinates: { x: 0, y: 0, z: 1 },
      thetaRadians: 0,
      phiRadians: null,
    };
  };

  return { simulator, measure, resolveBlochInput };
}

describe("FoundationsView", () => {
  it("displays an honest engine-pending state when no simulator is connected", () => {
    render(<FoundationsView />);

    expect(
      screen.getByRole("heading", { name: "Quantum Foundations" }),
    ).toBeInTheDocument();
    expect(screen.getAllByText(/ENGINE API PENDING/i).length).toBeGreaterThanOrEqual(1);
    expect(
      screen.getByText(/to inspect calculated complex amplitudes/i),
    ).toBeInTheDocument();
  });

  it("explains little-endian computational basis labels using engine bit-order helpers", () => {
    const engine = createTestEngine();
    render(<FoundationsView engine={engine} initialTopic="qubits" />);

    expect(screen.getByText(/LITTLE-ENDIAN CONVENTION/i)).toBeInTheDocument();
    expect(screen.getByText("[q0=1, q1=0]")).toBeInTheDocument();
    expect(screen.getAllByText("|01⟩").length).toBeGreaterThanOrEqual(1);

    fireEvent.click(screen.getByRole("button", { name: /\|10⟩ \(q1=1, q0=0\)/i }));
    expect(screen.getAllByText("|10⟩").length).toBeGreaterThanOrEqual(1);
  });

  it("separates complex amplitudes from Born probabilities and runs shot sampling", () => {
    const engine = createTestEngine();
    const measureSpy = vi.spyOn(engine, "measure");

    render(
      <FoundationsView engine={engine} initialTopic="superposition-measurement" />,
    );

    expect(screen.getByText("Complex amplitude αᵢ")).toBeInTheDocument();
    expect(screen.getByText("Probability P(i) = |αᵢ|²")).toBeInTheDocument();
    expect(screen.getAllByText("0.707")).toHaveLength(2);
    expect(screen.getAllByText("50.0%")).toHaveLength(2);

    fireEvent.click(screen.getByRole("button", { name: /Sample 100 shots/i }));
    expect(measureSpy).toHaveBeenCalledWith({ state: STATE_PLUS, shots: 100 });
    expect(screen.getByText(/Completed 100 shots/i)).toBeInTheDocument();
  });

  it("compares global vs. relative phase and updates the Bloch sphere", () => {
    const engine = createTestEngine();
    render(<FoundationsView engine={engine} initialTopic="phase" />);

    expect(
      screen.getByText(/RELATIVE PHASE \(OBSERVABLE ON BLOCH EQUATOR\)/i),
    ).toBeInTheDocument();
    expect(screen.getByText("-0.707")).toBeInTheDocument();
    expect(screen.getAllByText("50.0%")).toHaveLength(2);

    fireEvent.click(screen.getByRole("button", { name: /−\|1⟩ = RZ\(π\)X\|0⟩/i }));
    expect(screen.getByText(/GLOBAL PHASE \(UNOBSERVABLE\)/i)).toBeInTheDocument();
  });

  it("supports single-qubit gate selection, rotation angles, and error reporting", () => {
    const engine = createTestEngine();
    render(<FoundationsView engine={engine} initialTopic="gates" />);

    fireEvent.click(screen.getByRole("button", { name: "RY" }));
    expect(screen.getByLabelText(/Angle \(radians\)/i)).toBeInTheDocument();

    const failingEngine: FoundationsEngineBridge = {
      simulator: {
        simulate: () => ({
          ok: false,
          error: {
            code: "INVALID_CIRCUIT",
            message: "Mock validation error from engine.",
          },
        }),
      },
    };

    render(<FoundationsView engine={failingEngine} initialTopic="gates" />);
    expect(screen.getByRole("alert")).toHaveTextContent(
      /Mock validation error from engine/i,
    );
  });

  it("renders Bloch sphere intuition including reduced multi-qubit Bell state", () => {
    const engine = createTestEngine();
    render(<FoundationsView engine={engine} initialTopic="bloch" />);

    fireEvent.click(
      screen.getByRole("button", { name: /Bell \|Φ\+⟩ \(reduced subsystem\)/i }),
    );
    expect(screen.getByText("MAXIMALLY MIXED (||r|| = 0)")).toBeInTheDocument();
  });

  it("handles thrown simulator callbacks without crashing", () => {
    const throwingEngine: FoundationsEngineBridge = {
      simulator: {
        simulate: () => {
          throw new Error("Temporary foundation failure");
        },
      },
    };

    render(<FoundationsView engine={throwingEngine} initialTopic="gates" />);
    expect(screen.getByRole("alert")).toHaveTextContent(
      /Engine callback failed: Temporary foundation failure/i,
    );
  });
});
