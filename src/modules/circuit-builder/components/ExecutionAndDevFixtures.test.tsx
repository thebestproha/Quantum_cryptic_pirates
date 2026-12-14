import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import {
  exampleOneQubitCircuit,
  exampleTwoQubitCircuit,
  quantumStateFixtures,
} from "../../../dev/quantum-fixtures";
import type {
  Circuit,
  QuantumSimulator,
  SimulationRequest,
  SimulationResponse,
} from "../../../types";
import { loadQuantumFixtures } from "../dev/load-dev-fixtures";
import { CircuitComposer } from "./CircuitComposer";

function getGridCell(qubit: number, step: number): HTMLElement {
  const cell = document.querySelector(`[data-qubit="${qubit}"][data-step="${step}"]`);
  if (!(cell instanceof HTMLElement)) {
    throw new Error(`Missing grid cell q${qubit}, step ${step}`);
  }
  return cell;
}

describe("CircuitComposer Execution Boundary & Dev Fixtures (Milestone 4)", () => {
  it("shows honest unconnected simulator state when no simulator is provided", () => {
    render(<CircuitComposer enableDevFixtures={false} />);

    expect(screen.getByText("Simulator not connected")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Run circuit/i }),
    ).not.toBeInTheDocument();
    expect(screen.queryByText(/Dev Fixture Preview/i)).not.toBeInTheDocument();
  });

  it("executes circuits via the injected QuantumSimulator and marks stale results after edits", () => {
    const mockSuccessResponse: SimulationResponse = {
      ok: true,
      result: {
        state: quantumStateFixtures.bell.value,
        stepStates: [
          quantumStateFixtures.twoQubitZero.value,
          quantumStateFixtures.bell.value,
        ],
      },
    };
    const simulate = vi.fn<(request: SimulationRequest) => SimulationResponse>(
      () => mockSuccessResponse,
    );
    const simulator: QuantumSimulator = { simulate };
    const onSimulationResponse = vi.fn();

    render(
      <CircuitComposer
        enableDevFixtures={false}
        initialCircuit={exampleTwoQubitCircuit.value}
        initialState={quantumStateFixtures.twoQubitZero.value}
        onSimulationResponse={onSimulationResponse}
        simulator={simulator}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /Run circuit/i }));

    expect(simulate).toHaveBeenCalledTimes(1);
    expect(simulate).toHaveBeenCalledWith({
      circuit: exampleTwoQubitCircuit.value,
      initialState: quantumStateFixtures.twoQubitZero.value,
    });
    expect(onSimulationResponse).toHaveBeenCalledWith(mockSuccessResponse, {
      circuit: exampleTwoQubitCircuit.value,
      initialState: quantumStateFixtures.twoQubitZero.value,
    });

    const amplitudeList = screen.getByRole("list", {
      name: /Statevector amplitudes/i,
    });
    expect(within(amplitudeList).getByText("|00>")).toBeInTheDocument();
    expect(within(amplitudeList).getByText("|11>")).toBeInTheDocument();
    expect(screen.getByText("Simulation complete")).toBeInTheDocument();

    // Editing circuit marks the prior simulation output as stale
    fireEvent.click(screen.getByRole("button", { name: /Pauli-X \(X\) gate/i }));
    fireEvent.click(within(getGridCell(0, 2)).getByRole("button"));
    expect(
      screen.getByText("Simulation result (circuit edited since last run)"),
    ).toBeInTheDocument();
  });

  it("surfaces typed SimulationError responses without faking success output", () => {
    const errorResponse: SimulationResponse = {
      ok: false,
      error: {
        code: "INVALID_CIRCUIT",
        message: "Mocked boundary validation failure.",
        operationIndex: 0,
      },
    };
    const simulator: QuantumSimulator = {
      simulate: () => errorResponse,
    };

    render(
      <CircuitComposer
        enableDevFixtures={false}
        initialCircuit={exampleOneQubitCircuit.value}
        simulator={simulator}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /Run circuit/i }));

    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent("INVALID_CIRCUIT");
    expect(alert).toHaveTextContent("Mocked boundary validation failure.");
    expect(alert).toHaveTextContent("(operation 0)");
  });

  it("loads dev fixtures and previews canned output labeled DEVELOPMENT FIXTURE — NOT SIMULATED", async () => {
    const onCircuitChange = vi.fn<(circuit: Circuit) => void>();
    const onSimulationResponse = vi.fn();

    render(
      <CircuitComposer
        onCircuitChange={onCircuitChange}
        onSimulationResponse={onSimulationResponse}
      />,
    );

    const devPanel = screen.getByRole("region", { name: /Dev Fixture Preview/i });
    expect(
      within(devPanel).getByText("DEVELOPMENT FIXTURE — NOT SIMULATED"),
    ).toBeInTheDocument();

    fireEvent.click(
      within(devPanel).getByRole("button", { name: /Load 1-qubit H fixture/i }),
    );
    await waitFor(() => {
      expect(onCircuitChange).toHaveBeenLastCalledWith(exampleOneQubitCircuit.value);
    });

    fireEvent.click(
      within(devPanel).getByRole("button", { name: /Load 2-qubit Bell fixture/i }),
    );
    await waitFor(() => {
      expect(onCircuitChange).toHaveBeenLastCalledWith(exampleTwoQubitCircuit.value);
    });

    fireEvent.click(
      within(devPanel).getByRole("button", {
        name: /Preview canned fixture output/i,
      }),
    );

    await waitFor(() => {
      expect(
        within(devPanel).getByText(/canned Bell preparation output/i),
      ).toBeInTheDocument();
    });

    // Fixture adapter must never trigger real simulator response callbacks
    expect(onSimulationResponse).not.toHaveBeenCalled();
  });

  it("returns null from loadQuantumFixtures when import.meta.env.DEV is false", async () => {
    const originalDev = import.meta.env.DEV;
    import.meta.env.DEV = false;
    try {
      const mod = await loadQuantumFixtures();
      expect(mod).toBeNull();
    } finally {
      import.meta.env.DEV = originalDev;
    }
  });
});
