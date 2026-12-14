import type {
  Circuit,
  QuantumSimulator,
  SimulationError,
  SimulationResponse,
} from "../../types";

export function trySimulate(
  simulator: QuantumSimulator | undefined,
  circuit: Circuit,
): {
  readonly response: SimulationResponse | null;
  readonly error: SimulationError | null;
} {
  if (!simulator) {
    return { response: null, error: null };
  }

  try {
    return { response: simulator.simulate({ circuit }), error: null };
  } catch (error) {
    return {
      response: null,
      error: {
        code: "NUMERICAL_FAILURE",
        message:
          error instanceof Error
            ? `Engine callback failed: ${error.message}`
            : "Engine callback failed with an unknown error.",
      },
    };
  }
}
