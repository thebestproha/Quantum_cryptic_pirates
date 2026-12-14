import { useMemo, useState } from "react";
import { Info } from "lucide-react";
import {
  Button,
  Panel,
  StatusIndicator,
  TextField,
  Tooltip,
  type StatusKind,
} from "../../components/ui";
import { formatBasisBitstring } from "../../engine";
import type {
  Circuit,
  CircuitOperation,
  QuantumGate,
  QuantumSimulator,
} from "../../types";
import { CHALLENGE_CATALOG } from "./catalog";
import type {
  ChallengeAttemptRecord,
  ChallengeCategory,
  ChallengeVerificationStatus,
  CircuitChallenge,
  QuantumChallenge,
} from "./types";
import {
  verifyCircuitChallenge,
  verifyReasoningChallenge,
  type MeasurementSampler,
} from "./verifier";
import "./challenges-workspace.css";

export interface ChallengesWorkspaceProps {
  readonly simulator?: QuantumSimulator;
  readonly measureState?: MeasurementSampler;
  readonly initialChallengeId?: string;
  readonly onChallengePassed?: (challengeId: string) => void;
}

const CATEGORY_FILTERS: readonly {
  readonly id: "all" | ChallengeCategory;
  readonly label: string;
}[] = [
  { id: "all", label: "All" },
  { id: "predict-outcome", label: "Predict Outcome" },
  { id: "gate-identification", label: "Gate ID" },
  { id: "build-state", label: "Build State" },
  { id: "bell-state", label: "Bell States" },
  { id: "circuit-construction", label: "Circuit Build" },
];

function mapVerificationStatus(status: ChallengeVerificationStatus): {
  readonly indicator: StatusKind;
  readonly label: string;
} {
  switch (status) {
    case "passed":
      return { indicator: "ready", label: "PASSED" };
    case "failed":
      return { indicator: "error", label: "NOT PASSED" };
    case "unconnected":
      return { indicator: "planned", label: "SIMULATOR NOT CONNECTED" };
    case "error":
      return { indicator: "error", label: "SIMULATION ERROR" };
  }
}

function formatGateOperation(op: CircuitOperation): string {
  const { gate } = op;
  if (gate.type === "CNOT") {
    return `CNOT(control=q${gate.controlQubit}, target=q${gate.targetQubit})`;
  }
  if (gate.type === "RX" || gate.type === "RY" || gate.type === "RZ") {
    return `${gate.type}(${gate.angleRadians.toFixed(4)} rad) on q${gate.qubit}`;
  }
  return `${gate.type} on q${gate.qubit}`;
}

export function ChallengesWorkspace({
  simulator,
  measureState,
  initialChallengeId,
  onChallengePassed,
}: ChallengesWorkspaceProps) {
  const [categoryFilter, setCategoryFilter] = useState<"all" | ChallengeCategory>(
    "all",
  );
  const [activeId, setActiveId] = useState<string>(
    () =>
      CHALLENGE_CATALOG.find((c) => c.id === initialChallengeId)?.id ??
      CHALLENGE_CATALOG[0].id,
  );
  const [selectedOptions, setSelectedOptions] = useState<
    Readonly<Record<string, string>>
  >({});
  const [draftCircuits, setDraftCircuits] = useState<
    Readonly<Record<string, readonly CircuitOperation[]>>
  >({});
  const [attempts, setAttempts] = useState<
    Readonly<Record<string, ChallengeAttemptRecord>>
  >({});
  const [showHint, setShowHint] = useState(false);

  // Builder controls for circuit challenges
  const [selectedGateType, setSelectedGateType] = useState<QuantumGate["type"]>("H");
  const [targetQubit, setTargetQubit] = useState(0);
  const [controlQubit, setControlQubit] = useState(0);
  const [cnotTargetQubit, setCnotTargetQubit] = useState(1);
  const [angleInput, setAngleInput] = useState("1.5708");

  const filteredChallenges = useMemo(
    () =>
      categoryFilter === "all"
        ? CHALLENGE_CATALOG
        : CHALLENGE_CATALOG.filter((item) => item.category === categoryFilter),
    [categoryFilter],
  );

  const activeChallenge: QuantumChallenge =
    CHALLENGE_CATALOG.find((c) => c.id === activeId) ?? CHALLENGE_CATALOG[0];

  const solvedCount = useMemo(
    () => Object.values(attempts).filter((entry) => entry.passed).length,
    [attempts],
  );

  function selectChallenge(challenge: QuantumChallenge) {
    setActiveId(challenge.id);
    setShowHint(false);
    if (challenge.kind === "circuit") {
      setSelectedGateType(challenge.allowedGateTypes[0] ?? "H");
      setTargetQubit(0);
      setControlQubit(0);
      setCnotTargetQubit(challenge.qubitCount > 1 ? 1 : 0);
    }
  }

  function handleAddGate(challenge: CircuitChallenge) {
    const gateType = challenge.allowedGateTypes.includes(selectedGateType)
      ? selectedGateType
      : challenge.allowedGateTypes[0];

    let newGate: QuantumGate;
    if (gateType === "CNOT") {
      newGate = {
        type: "CNOT",
        controlQubit,
        targetQubit: cnotTargetQubit,
      };
    } else if (gateType === "RX" || gateType === "RY" || gateType === "RZ") {
      const angle = Number(angleInput);
      newGate = {
        type: gateType,
        qubit: targetQubit,
        angleRadians: Number.isFinite(angle) ? angle : 0,
      };
    } else {
      newGate = {
        type: gateType,
        qubit: targetQubit,
      };
    }

    setDraftCircuits((prev) => ({
      ...prev,
      [challenge.id]: [...(prev[challenge.id] ?? []), { gate: newGate }],
    }));
  }

  function handleRemoveGate(challengeId: string, index: number) {
    setDraftCircuits((prev) => ({
      ...prev,
      [challengeId]: (prev[challengeId] ?? []).filter((_, idx) => idx !== index),
    }));
  }

  function handleClearCircuit(challengeId: string) {
    setDraftCircuits((prev) => ({
      ...prev,
      [challengeId]: [],
    }));
  }

  function handleVerifyReasoning() {
    if (activeChallenge.kind !== "reasoning") {
      return;
    }
    const chosen = selectedOptions[activeChallenge.id];
    if (!chosen) {
      return;
    }
    const verification = verifyReasoningChallenge(activeChallenge, chosen, simulator);
    const passed = verification.status === "passed";
    setAttempts((prev) => ({
      ...prev,
      [activeChallenge.id]: {
        challengeId: activeChallenge.id,
        passed: Boolean(prev[activeChallenge.id]?.passed || passed),
        verification,
      },
    }));
    if (passed) {
      onChallengePassed?.(activeChallenge.id);
    }
  }

  function handleVerifyCircuit() {
    if (activeChallenge.kind !== "circuit") {
      return;
    }
    const circuit: Circuit = {
      qubitCount: activeChallenge.qubitCount,
      operations: draftCircuits[activeChallenge.id] ?? [],
    };
    const verification = verifyCircuitChallenge(
      activeChallenge,
      circuit,
      simulator,
      measureState,
    );
    const passed = verification.status === "passed";
    setAttempts((prev) => ({
      ...prev,
      [activeChallenge.id]: {
        challengeId: activeChallenge.id,
        passed: Boolean(prev[activeChallenge.id]?.passed || passed),
        verification,
      },
    }));
    if (passed) {
      onChallengePassed?.(activeChallenge.id);
    }
  }

  const activeAttempt = attempts[activeChallenge.id];
  const activeOperations =
    activeChallenge.kind === "circuit" ? (draftCircuits[activeChallenge.id] ?? []) : [];

  return (
    <div className="challenges-workspace">
      <div className="challenges-layout">
        <Panel aria-labelledby="challenges-nav-heading" className="challenges-panel">
          <p className="challenges-kicker">Practice & Verification</p>
          <h2 className="challenges-title" id="challenges-nav-heading">
            Quantum Challenges
          </h2>
          <p className="challenges-subtitle">
            {solvedCount} of {CHALLENGE_CATALOG.length} challenges solved
          </p>

          <div
            aria-label="Challenge categories"
            className="challenges-filters"
            role="group"
          >
            {CATEGORY_FILTERS.map((filter) => {
              const active = categoryFilter === filter.id;
              return (
                <Button
                  aria-pressed={active}
                  className={`challenges-filter-btn${active ? " is-active" : ""}`}
                  key={filter.id}
                  onClick={() => setCategoryFilter(filter.id)}
                  size="small"
                  variant="secondary"
                >
                  {filter.label}
                </Button>
              );
            })}
          </div>

          <ul aria-label="Challenge list" className="challenges-list">
            {filteredChallenges.map((item) => {
              const isActive = item.id === activeChallenge.id;
              const isSolved = Boolean(attempts[item.id]?.passed);
              return (
                <li key={item.id}>
                  <button
                    aria-current={isActive ? "true" : undefined}
                    className={`challenges-list-btn${isActive ? " is-active" : ""}`}
                    onClick={() => selectChallenge(item)}
                    type="button"
                  >
                    <span className="challenges-list-meta">
                      <span>{item.category}</span>
                      <span>{isSolved ? "Solved ✓" : item.difficulty}</span>
                    </span>
                    <span className="challenges-list-title">{item.title}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </Panel>

        <Panel aria-labelledby="active-challenge-heading" className="challenges-panel">
          <div className="challenges-header">
            <div>
              <p className="challenges-kicker">
                {activeChallenge.category} · {activeChallenge.kind}
              </p>
              <h2 className="challenges-title" id="active-challenge-heading">
                {activeChallenge.title}
              </h2>
            </div>
            <div className="challenges-badges">
              <span className="challenges-badge">{activeChallenge.difficulty}</span>
              {activeAttempt?.passed && (
                <StatusIndicator label="SOLVED" status="ready" />
              )}
            </div>
          </div>

          <p className="challenges-prompt">{activeChallenge.prompt}</p>

          {activeChallenge.kind === "reasoning" ? (
            <div>
              <div className="challenges-context-box">
                {activeChallenge.contextLines.map((line) => (
                  <p key={line}>{line}</p>
                ))}
              </div>

              <div
                aria-label="Challenge answer options"
                className="challenges-options-list"
                role="group"
              >
                {activeChallenge.options.map((option) => {
                  const selected = selectedOptions[activeChallenge.id] === option.id;
                  return (
                    <Button
                      aria-pressed={selected}
                      className={`challenges-option-btn${selected ? " is-selected" : ""}`}
                      key={option.id}
                      onClick={() =>
                        setSelectedOptions((prev) => ({
                          ...prev,
                          [activeChallenge.id]: option.id,
                        }))
                      }
                      size="small"
                      variant="secondary"
                    >
                      {option.label}
                    </Button>
                  );
                })}
              </div>

              <div className="challenges-actions-row">
                <Button
                  disabled={!selectedOptions[activeChallenge.id]}
                  onClick={handleVerifyReasoning}
                  size="small"
                  variant="primary"
                >
                  Check Answer
                </Button>
                <Button
                  onClick={() => setShowHint((prev) => !prev)}
                  size="small"
                  variant="ghost"
                >
                  {showHint ? "Hide Hint" : "Show Hint"}
                </Button>
              </div>
            </div>
          ) : (
            <div className="challenges-builder-box">
              <div className="challenges-constraints-row">
                <span>
                  Qubits: <strong>{activeChallenge.qubitCount}</strong> (q0 is LSB)
                </span>
                <span>
                  Allowed gates:{" "}
                  <strong>{activeChallenge.allowedGateTypes.join(", ")}</strong>
                </span>
                {activeChallenge.maxOperations !== undefined && (
                  <span>
                    Max gates: <strong>{activeChallenge.maxOperations}</strong>
                  </span>
                )}
              </div>

              <p className="challenges-kicker">
                Circuit Gate Builder
                <Tooltip content="Construct a CircuitOperation sequence and verify it using the shared QuantumSimulator.">
                  <Info aria-label="Circuit builder info" size={12} />
                </Tooltip>
              </p>

              <div
                aria-label="Allowed gate types"
                className="challenges-gate-palette"
                role="group"
              >
                {activeChallenge.allowedGateTypes.map((gateType) => {
                  const active =
                    (activeChallenge.allowedGateTypes.includes(selectedGateType)
                      ? selectedGateType
                      : activeChallenge.allowedGateTypes[0]) === gateType;
                  return (
                    <Button
                      aria-pressed={active}
                      className={`challenges-filter-btn${active ? " is-active" : ""}`}
                      key={gateType}
                      onClick={() => setSelectedGateType(gateType)}
                      size="small"
                      variant="secondary"
                    >
                      {gateType}
                    </Button>
                  );
                })}
              </div>

              <div className="challenges-gate-controls">
                {(activeChallenge.allowedGateTypes.includes(selectedGateType)
                  ? selectedGateType
                  : activeChallenge.allowedGateTypes[0]) === "CNOT" ? (
                  <>
                    <div className="challenges-select-field">
                      <label htmlFor="cnot-control-select">Control qubit</label>
                      <select
                        className="challenges-select"
                        id="cnot-control-select"
                        onChange={(event) =>
                          setControlQubit(Number(event.target.value))
                        }
                        value={controlQubit}
                      >
                        {Array.from(
                          { length: activeChallenge.qubitCount },
                          (_, qIdx) => (
                            <option key={qIdx} value={qIdx}>
                              q{qIdx}
                            </option>
                          ),
                        )}
                      </select>
                    </div>
                    <div className="challenges-select-field">
                      <label htmlFor="cnot-target-select">Target qubit</label>
                      <select
                        className="challenges-select"
                        id="cnot-target-select"
                        onChange={(event) =>
                          setCnotTargetQubit(Number(event.target.value))
                        }
                        value={cnotTargetQubit}
                      >
                        {Array.from(
                          { length: activeChallenge.qubitCount },
                          (_, qIdx) => (
                            <option key={qIdx} value={qIdx}>
                              q{qIdx}
                            </option>
                          ),
                        )}
                      </select>
                    </div>
                  </>
                ) : (
                  <div className="challenges-select-field">
                    <label htmlFor="gate-target-select">Target qubit</label>
                    <select
                      className="challenges-select"
                      id="gate-target-select"
                      onChange={(event) => setTargetQubit(Number(event.target.value))}
                      value={targetQubit}
                    >
                      {Array.from({ length: activeChallenge.qubitCount }, (_, qIdx) => (
                        <option key={qIdx} value={qIdx}>
                          q{qIdx}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {(selectedGateType === "RX" ||
                  selectedGateType === "RY" ||
                  selectedGateType === "RZ") &&
                  activeChallenge.allowedGateTypes.includes(selectedGateType) && (
                    <TextField
                      label="Angle (radians)"
                      onChange={(event) => setAngleInput(event.target.value)}
                      value={angleInput}
                    />
                  )}

                <Button
                  onClick={() => handleAddGate(activeChallenge)}
                  size="small"
                  variant="secondary"
                >
                  Add Gate
                </Button>
              </div>

              <ul aria-label="Draft circuit operations" className="challenges-op-list">
                {activeOperations.length === 0 ? (
                  <li className="challenges-op-item">
                    <span>No gates added yet.</span>
                  </li>
                ) : (
                  activeOperations.map((op, index) => (
                    <li className="challenges-op-item" key={index}>
                      <span>
                        {index + 1}. {formatGateOperation(op)}
                      </span>
                      <Button
                        aria-label={`Remove gate ${index + 1}`}
                        onClick={() => handleRemoveGate(activeChallenge.id, index)}
                        size="small"
                        variant="ghost"
                      >
                        Remove
                      </Button>
                    </li>
                  ))
                )}
              </ul>

              <div className="challenges-actions-row">
                <Button onClick={handleVerifyCircuit} size="small" variant="primary">
                  Verify Circuit
                </Button>
                <Button
                  disabled={activeOperations.length === 0}
                  onClick={() => handleClearCircuit(activeChallenge.id)}
                  size="small"
                  variant="secondary"
                >
                  Clear Circuit
                </Button>
                <Button
                  onClick={() => setShowHint((prev) => !prev)}
                  size="small"
                  variant="ghost"
                >
                  {showHint ? "Hide Hint" : "Show Hint"}
                </Button>
              </div>
            </div>
          )}

          {showHint && (
            <div className="challenges-hint-box">
              <strong>Hint:</strong> {activeChallenge.hint}
            </div>
          )}

          {activeAttempt && (
            <div className="challenges-result-box" role="status">
              {(() => {
                const statusInfo = mapVerificationStatus(
                  activeAttempt.verification.status,
                );
                return (
                  <StatusIndicator
                    label={statusInfo.label}
                    status={statusInfo.indicator}
                  />
                );
              })()}
              <p className="challenges-result-summary">
                {activeAttempt.verification.summary}
              </p>
              <ul className="challenges-result-details">
                {activeAttempt.verification.details.map((line, idx) => (
                  <li key={idx}>{line}</li>
                ))}
              </ul>

              {activeAttempt.verification.simulatedResult && (
                <div className="challenges-measurement-row">
                  {activeAttempt.verification.simulatedResult.state.amplitudes.map(
                    (amp, basisIdx) => {
                      const prob = amp.real * amp.real + amp.imaginary * amp.imaginary;
                      const ket = `|${formatBasisBitstring(
                        basisIdx,
                        activeAttempt.verification.simulatedResult!.state.qubitCount,
                      )}>`;
                      return (
                        <span className="challenges-measurement-pill" key={basisIdx}>
                          {ket}: {(prob * 100).toFixed(1)}%
                        </span>
                      );
                    },
                  )}
                </div>
              )}

              {activeAttempt.verification.measurementResult && (
                <div className="challenges-measurement-row">
                  {Object.entries(
                    activeAttempt.verification.measurementResult.probabilities,
                  ).map(([key, probability]) => (
                    <span className="challenges-measurement-pill" key={key}>
                      outcome &quot;{key}&quot;: {(probability * 100).toFixed(1)}%
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
}
