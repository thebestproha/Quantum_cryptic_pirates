import type {
  Circuit,
  MeasurementResult,
  QuantumGate,
  QuantumState,
  SimulationError,
  SimulationResult,
} from "../../types";

export type ChallengeCategory =
  | "predict-outcome"
  | "build-state"
  | "bell-state"
  | "gate-identification"
  | "circuit-construction";

export type ChallengeDifficulty = "beginner" | "intermediate";

export interface ChallengeChoiceOption {
  readonly id: string;
  readonly label: string;
}

export interface ReasoningChallenge {
  readonly kind: "reasoning";
  readonly id: string;
  readonly category: "predict-outcome" | "gate-identification";
  readonly title: string;
  readonly difficulty: ChallengeDifficulty;
  readonly prompt: string;
  readonly contextLines: readonly string[];
  readonly referenceCircuit?: Circuit;
  readonly options: readonly ChallengeChoiceOption[];
  readonly correctOptionId: string;
  readonly hint: string;
  readonly explanation: string;
}

export interface CircuitTestCase {
  readonly label: string;
  /** Defaults to the all-zero computational basis state when omitted. */
  readonly initialState?: QuantumState;
  readonly expectedState: QuantumState;
  /** Display-order bitstrings (q(n-1)...q0) expected with non-zero probability. */
  readonly expectedMeasurementKeys?: readonly string[];
}

export interface CircuitChallenge {
  readonly kind: "circuit";
  readonly id: string;
  readonly category: "build-state" | "bell-state" | "circuit-construction";
  readonly title: string;
  readonly difficulty: ChallengeDifficulty;
  readonly prompt: string;
  readonly qubitCount: number;
  readonly allowedGateTypes: readonly QuantumGate["type"][];
  readonly minOperations?: number;
  readonly maxOperations?: number;
  readonly tolerance: number;
  readonly testCases: readonly CircuitTestCase[];
  readonly hint: string;
  readonly explanation: string;
}

export type QuantumChallenge = ReasoningChallenge | CircuitChallenge;

export type ChallengeVerificationStatus = "passed" | "failed" | "unconnected" | "error";

export interface ChallengeVerificationResult {
  readonly status: ChallengeVerificationStatus;
  readonly summary: string;
  readonly details: readonly string[];
  readonly simulatedResult?: SimulationResult;
  readonly measurementResult?: MeasurementResult;
  readonly simulationError?: SimulationError;
}

export interface ChallengeAttemptRecord {
  readonly challengeId: string;
  readonly passed: boolean;
  readonly verification: ChallengeVerificationResult;
}
