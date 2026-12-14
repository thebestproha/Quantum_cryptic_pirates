import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { applyCnotToBasisIndex } from "../../engine";
import type { ComplexNumber, QuantumSimulator, QuantumState } from "../../types";
import { ChallengesWorkspace, type MeasurementSampler } from "./index";

function createUiTestSimulator(): QuantumSimulator {
  return {
    simulate({ circuit, initialState }) {
      const dim = 2 ** circuit.qubitCount;
      let amps: ComplexNumber[] = initialState
        ? initialState.amplitudes.map((c) => ({ ...c }))
        : Array.from({ length: dim }, (_, idx) =>
            idx === 0 ? { real: 1, imaginary: 0 } : { real: 0, imaginary: 0 },
          );
      const stepStates: QuantumState[] = [];

      for (const { gate } of circuit.operations) {
        const next = amps.map(() => ({ real: 0, imaginary: 0 }));
        if (gate.type === "CNOT") {
          for (let idx = 0; idx < dim; idx += 1) {
            const targetIdx = applyCnotToBasisIndex(
              idx,
              gate.controlQubit,
              gate.targetQubit,
              circuit.qubitCount,
            );
            next[targetIdx] = { ...amps[idx] };
          }
        } else {
          const stride = 2 ** gate.qubit;
          const invSqrt2 = Math.SQRT1_2;
          for (let idx = 0; idx < dim; idx += 1) {
            if (Math.floor(idx / stride) % 2 !== 0) {
              continue;
            }
            const a0 = amps[idx];
            const a1 = amps[idx + stride];
            if (gate.type === "H") {
              next[idx] = {
                real: (a0.real + a1.real) * invSqrt2,
                imaginary: (a0.imaginary + a1.imaginary) * invSqrt2,
              };
              next[idx + stride] = {
                real: (a0.real - a1.real) * invSqrt2,
                imaginary: (a0.imaginary - a1.imaginary) * invSqrt2,
              };
            } else if (gate.type === "X") {
              next[idx] = { ...a1 };
              next[idx + stride] = { ...a0 };
            } else if (gate.type === "Z") {
              next[idx] = { ...a0 };
              next[idx + stride] = { real: -a1.real, imaginary: -a1.imaginary };
            }
          }
        }
        amps = next;
        stepStates.push({ qubitCount: circuit.qubitCount, amplitudes: amps });
      }

      return {
        ok: true,
        result: {
          state: { qubitCount: circuit.qubitCount, amplitudes: amps },
          stepStates,
        },
      };
    },
  };
}

describe("ChallengesWorkspace", () => {
  it("filters challenge categories and verifies reasoning challenges", () => {
    const onChallengePassed = vi.fn();
    render(<ChallengesWorkspace onChallengePassed={onChallengePassed} />);

    expect(
      screen.getByRole("heading", { name: "Predict Interference: H → Z → H" }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Show Hint" }));
    expect(screen.getByText(/Track \|0> -> \|\+>/i)).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: /\|1> with 100% probability/i }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Check Answer" }));

    expect(screen.getByText("PASSED")).toBeInTheDocument();
    expect(onChallengePassed).toHaveBeenCalledWith("predict-hz-h-outcome");
    expect(screen.getByText(/1 of \d+ challenges solved/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Gate ID" }));
    const list = screen.getByLabelText("Challenge list");
    expect(within(list).getAllByRole("button")).toHaveLength(1);
  });

  it("shows honest unconnected status when verifying a circuit without a QuantumSimulator", () => {
    render(<ChallengesWorkspace initialChallengeId="bell-phi-plus" />);

    fireEvent.click(screen.getByRole("button", { name: "H" }));
    fireEvent.click(screen.getByRole("button", { name: "Add Gate" }));
    fireEvent.click(screen.getByRole("button", { name: "CNOT" }));
    fireEvent.click(screen.getByRole("button", { name: "Add Gate" }));

    fireEvent.click(screen.getByRole("button", { name: "Verify Circuit" }));
    expect(screen.getByText("SIMULATOR NOT CONNECTED")).toBeInTheDocument();
  });

  it("builds and verifies a Bell-state circuit with QuantumSimulator and MeasurementSampler", () => {
    const simulator = createUiTestSimulator();
    const measureState: MeasurementSampler = () => ({
      shotCount: 200,
      counts: { "00": 100, "11": 100 },
      probabilities: { "00": 0.5, "11": 0.5 },
    });

    render(
      <ChallengesWorkspace
        initialChallengeId="bell-phi-plus"
        measureState={measureState}
        simulator={simulator}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "H" }));
    fireEvent.click(screen.getByRole("button", { name: "Add Gate" }));
    fireEvent.click(screen.getByRole("button", { name: "CNOT" }));
    fireEvent.click(screen.getByRole("button", { name: "Add Gate" }));

    const opsList = screen.getByLabelText("Draft circuit operations");
    expect(within(opsList).getByText(/1\. H on q0/i)).toBeInTheDocument();
    expect(
      within(opsList).getByText(/2\. CNOT\(control=q0, target=q1\)/i),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Verify Circuit" }));

    expect(screen.getByText("PASSED")).toBeInTheDocument();
    expect(screen.getByText(/\|00>: 50\.0%/)).toBeInTheDocument();
    expect(screen.getByText(/\|11>: 50\.0%/)).toBeInTheDocument();
    expect(screen.getByText(/outcome "00": 50\.0%/)).toBeInTheDocument();
  });

  it("reports simulation errors clearly when the injected simulator fails", () => {
    const failingSimulator: QuantumSimulator = {
      simulate: () => ({
        ok: false,
        error: {
          code: "NUMERICAL_FAILURE",
          message: "Simulated failure.",
        },
      }),
    };

    render(
      <ChallengesWorkspace
        initialChallengeId="bell-phi-plus"
        simulator={failingSimulator}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "H" }));
    fireEvent.click(screen.getByRole("button", { name: "Add Gate" }));
    fireEvent.click(screen.getByRole("button", { name: "CNOT" }));
    fireEvent.click(screen.getByRole("button", { name: "Add Gate" }));
    fireEvent.click(screen.getByRole("button", { name: "Verify Circuit" }));

    expect(screen.getByText("SIMULATION ERROR")).toBeInTheDocument();
    expect(
      screen.getByText(/NUMERICAL_FAILURE: Simulated failure\./),
    ).toBeInTheDocument();
  });
});
