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
import { EntanglementView } from "./EntanglementView";
import type { EntanglementEngineBridge, ReducedDensityMatrixResult } from "./types";

const half = Math.SQRT1_2;

const STATE_00: QuantumState = {
  qubitCount: 2,
  amplitudes: [
    { real: 1, imaginary: 0 },
    { real: 0, imaginary: 0 },
    { real: 0, imaginary: 0 },
    { real: 0, imaginary: 0 },
  ],
};

const STATE_H_Q0: QuantumState = {
  qubitCount: 2,
  amplitudes: [
    { real: half, imaginary: 0 },
    { real: half, imaginary: 0 },
    { real: 0, imaginary: 0 },
    { real: 0, imaginary: 0 },
  ],
};

const STATE_PHI_PLUS: QuantumState = {
  qubitCount: 2,
  amplitudes: [
    { real: half, imaginary: 0 },
    { real: 0, imaginary: 0 },
    { real: 0, imaginary: 0 },
    { real: half, imaginary: 0 },
  ],
};

const STATE_PSI_PLUS: QuantumState = {
  qubitCount: 2,
  amplitudes: [
    { real: 0, imaginary: 0 },
    { real: half, imaginary: 0 },
    { real: half, imaginary: 0 },
    { real: 0, imaginary: 0 },
  ],
};

const STATE_SEPARABLE_PLUS_PLUS: QuantumState = {
  qubitCount: 2,
  amplitudes: [
    { real: 0.5, imaginary: 0 },
    { real: 0.5, imaginary: 0 },
    { real: 0.5, imaginary: 0 },
    { real: 0.5, imaginary: 0 },
  ],
};

function createEntanglementTestEngine(): EntanglementEngineBridge {
  const simulator: QuantumSimulator = {
    simulate: ({ circuit }: { readonly circuit: Circuit }) => {
      const ops = circuit.operations.map((op) =>
        op.gate.type === "CNOT"
          ? `CNOT(${op.gate.controlQubit},${op.gate.targetQubit})`
          : `${op.gate.type}(${op.gate.qubit})`,
      );
      const key = ops.join(";");

      if (key === "") {
        return { ok: true, result: { state: STATE_00, stepStates: [] } };
      }
      if (key === "H(0);CNOT(0,1)") {
        return {
          ok: true,
          result: {
            state: STATE_PHI_PLUS,
            stepStates: [STATE_H_Q0, STATE_PHI_PLUS],
          },
        };
      }
      if (key === "H(0);X(1);CNOT(0,1)") {
        return {
          ok: true,
          result: {
            state: STATE_PSI_PLUS,
            stepStates: [STATE_H_Q0, STATE_PSI_PLUS, STATE_PSI_PLUS],
          },
        };
      }
      if (key === "H(0);H(1)") {
        return {
          ok: true,
          result: {
            state: STATE_SEPARABLE_PLUS_PLUS,
            stepStates: [STATE_H_Q0, STATE_SEPARABLE_PLUS_PLUS],
          },
        };
      }

      return {
        ok: true,
        result: {
          state: STATE_PHI_PLUS,
          stepStates: circuit.operations.map(() => STATE_PHI_PLUS),
        },
      };
    },
  };

  const resolveBlochInput = (
    state: QuantumState,
    qubitIndex: number,
  ): BlochSphereInput => {
    if (state === STATE_00) {
      return {
        qubitIndex,
        coordinates: { x: 0, y: 0, z: 1 },
        thetaRadians: 0,
        phiRadians: null,
      };
    }
    if (state === STATE_H_Q0) {
      return qubitIndex === 0
        ? {
            qubitIndex,
            coordinates: { x: 1, y: 0, z: 0 },
            thetaRadians: Math.PI / 2,
            phiRadians: 0,
          }
        : {
            qubitIndex,
            coordinates: { x: 0, y: 0, z: 1 },
            thetaRadians: 0,
            phiRadians: null,
          };
    }
    if (state === STATE_SEPARABLE_PLUS_PLUS) {
      return {
        qubitIndex,
        coordinates: { x: 1, y: 0, z: 0 },
        thetaRadians: Math.PI / 2,
        phiRadians: 0,
      };
    }
    return {
      qubitIndex,
      coordinates: { x: 0, y: 0, z: 0 },
      thetaRadians: null,
      phiRadians: null,
    };
  };

  const computeReducedDensityMatrix = (
    state: QuantumState,
    qubitIndex: number,
  ): ReducedDensityMatrixResult => {
    if (state === STATE_SEPARABLE_PLUS_PLUS) {
      return {
        qubitIndex,
        matrix: {
          rows: 2,
          columns: 2,
          entries: [
            [
              { real: 0.5, imaginary: 0 },
              { real: 0.5, imaginary: 0 },
            ],
            [
              { real: 0.5, imaginary: 0 },
              { real: 0.5, imaginary: 0 },
            ],
          ],
        },
        purity: 1,
        vonNeumannEntropy: 0,
        isSeparable: true,
      };
    }

    return {
      qubitIndex,
      matrix: {
        rows: 2,
        columns: 2,
        entries: [
          [
            { real: 0.5, imaginary: 0 },
            { real: 0, imaginary: 0 },
          ],
          [
            { real: 0, imaginary: 0 },
            { real: 0.5, imaginary: 0 },
          ],
        ],
      },
      purity: 0.5,
      vonNeumannEntropy: 1,
      isSeparable: false,
    };
  };

  const measure = ({ state, shots }: MeasurementRequest): MeasurementResult => {
    if (state === STATE_PSI_PLUS) {
      return {
        shotCount: shots,
        counts: { "01": shots / 2, "10": shots / 2 },
        probabilities: { "01": 0.5, "10": 0.5 },
      };
    }
    return {
      shotCount: shots,
      counts: { "00": shots / 2, "11": shots / 2 },
      probabilities: { "00": 0.5, "11": 0.5 },
    };
  };

  return {
    simulator,
    resolveBlochInput,
    computeReducedDensityMatrix,
    measure,
  };
}

describe("EntanglementView", () => {
  it("displays honest engine-pending indicators when engine APIs are absent", () => {
    render(<EntanglementView />);

    expect(
      screen.getByRole("heading", { name: /Entanglement & Partial Trace/i }),
    ).toBeInTheDocument();
    expect(screen.getAllByText(/ENGINE API PENDING/i).length).toBeGreaterThanOrEqual(3);
    expect(screen.getByText(/REDUCED SUBSYSTEM LIMITATION/i)).toBeInTheDocument();
    expect(
      screen.getByText(/entanglement lives in joint two-qubit correlations/i),
    ).toBeInTheDocument();
  });

  it("renders Bell |Φ+> H -> CNOT step-through, reduced Bloch spheres, density matrices, and correlations", () => {
    const engine = createEntanglementTestEngine();
    const measureSpy = vi.spyOn(engine, "measure");

    render(<EntanglementView engine={engine} initialExperiment="phi-plus" />);

    expect(screen.getAllByText(/MAXIMALLY MIXED/i)).toHaveLength(2);
    expect(screen.getAllByText(/MIXED \/ ENTANGLED/i)).toHaveLength(2);
    expect(screen.getAllByText("P = 50.0%")).toHaveLength(2);

    fireEvent.click(screen.getByRole("button", { name: /Measure 200 shots/i }));
    expect(measureSpy).toHaveBeenCalledWith({ state: STATE_PHI_PLUS, shots: 200 });
    expect(screen.getAllByText(/100 \/ 200 shots/i)).toHaveLength(2);

    // Step backward to Step 1: H(q0) before CNOT entangles the qubits
    fireEvent.click(screen.getByRole("button", { name: /Step 1: H\(q0\)/i }));
    expect(screen.getByText(/Step 1: H\(q0\)/i)).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getAllByText(/PURE SUBSYSTEM/i)).toHaveLength(2);
  });

  it("contrasts separable product state |+> ⊗ |+> against Bell entanglement", () => {
    const engine = createEntanglementTestEngine();
    render(<EntanglementView engine={engine} initialExperiment="separable-demo" />);

    expect(screen.getAllByText(/PURE \/ SEPARABLE/i)).toHaveLength(2);
    expect(screen.getAllByText("1.000")).toHaveLength(6);
    expect(screen.getAllByText("P = 25.0%")).toHaveLength(4);
  });

  it("renders anti-correlated |Ψ+> outcomes and simulation error states cleanly", () => {
    const engine = createEntanglementTestEngine();
    render(<EntanglementView engine={engine} initialExperiment="psi-plus" />);

    expect(screen.getAllByText("P = 50.0%")).toHaveLength(2);

    const failingEngine: EntanglementEngineBridge = {
      simulator: {
        simulate: () => ({
          ok: false,
          error: {
            code: "NUMERICAL_FAILURE",
            message: "Simulated numerical failure.",
          },
        }),
      },
    };

    render(<EntanglementView engine={failingEngine} />);
    expect(screen.getByRole("alert")).toHaveTextContent(/Simulated numerical failure/i);
  });

  it("handles thrown simulator and measurement callbacks", () => {
    const throwingEngine: EntanglementEngineBridge = {
      simulator: {
        simulate: () => {
          throw new Error("Temporary simulator failure");
        },
      },
      measure: () => {
        throw new Error("Temporary measurement failure");
      },
    };

    render(<EntanglementView engine={throwingEngine} />);
    expect(screen.getByRole("alert")).toHaveTextContent(
      /Engine callback failed: Temporary simulator failure/i,
    );
  });
});
