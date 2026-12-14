import { useState } from "react";
import { Button } from "../../components/ui/Button";
import { Panel } from "../../components/ui/Panel";
import { StatusIndicator } from "../../components/ui/StatusIndicator";
import { Tabs, type TabItem } from "../../components/ui/Tabs";
import { bitsFromBasisIndex, formatBasisBitstring } from "../../engine";
import type { Circuit, MeasurementResult, QuantumState } from "../../types";
import { BlochSphereView } from "../bloch-sphere";
import { AmplitudeBreakdown } from "./AmplitudeBreakdown";
import { GateExplorer } from "./GateExplorer";
import { PhaseExplorer } from "./PhaseExplorer";
import "./foundations.css";
import { BASIS_PRESETS, FOUNDATIONS_LESSONS, SUPERPOSITION_PRESETS } from "./lessons";
import { trySimulate } from "./engineSafety";
import type { FoundationsLessonSpec, FoundationsViewProps } from "./types";

function LessonHeader({ lesson }: { readonly lesson: FoundationsLessonSpec }) {
  return (
    <div className="foundations-lesson-header">
      <div>
        <p className="section-kicker">GUIDED LESSON</p>
        <h2>{lesson.title}</h2>
        <p className="foundations-lesson-subtitle">{lesson.subtitle}</p>
        <p className="foundations-lesson-summary">{lesson.summary}</p>
      </div>
      <ul className="foundations-takeaways">
        {lesson.takeaways.map((point) => (
          <li key={point}>{point}</li>
        ))}
      </ul>
    </div>
  );
}

function QubitsBasisTopic({
  engine,
  referenceStates,
}: Pick<FoundationsViewProps, "engine" | "referenceStates">) {
  const [presetId, setPresetId] = useState(BASIS_PRESETS[2].id);
  const preset = BASIS_PRESETS.find((item) => item.id === presetId) ?? BASIS_PRESETS[0];

  const { response: simResponse } = trySimulate(engine?.simulator, {
    qubitCount: preset.qubitCount,
    operations: preset.operations,
  });

  const activeState: QuantumState | null =
    simResponse && simResponse.ok
      ? simResponse.result.state
      : (referenceStates?.[preset.id] ?? null);

  const sampleIndex = preset.id === "01-2q" ? 1 : preset.id === "10-2q" ? 2 : 0;
  const littleEndianBits =
    preset.qubitCount === 2 ? bitsFromBasisIndex(sampleIndex, 2) : null;

  return (
    <div className="foundations-topic-stack">
      <div
        aria-label="Basis state presets"
        className="foundations-preset-bar"
        role="group"
      >
        {BASIS_PRESETS.map((item) => (
          <Button
            aria-pressed={item.id === preset.id}
            key={item.id}
            onClick={() => setPresetId(item.id)}
            size="small"
            variant={item.id === preset.id ? "primary" : "secondary"}
          >
            {item.label}
          </Button>
        ))}
      </div>

      <p className="foundations-muted-copy">{preset.description}</p>

      {littleEndianBits && (
        <div className="foundations-callout" role="note">
          <StatusIndicator label="LITTLE-ENDIAN CONVENTION" status="ready" />
          <p>
            Basis index <code>{sampleIndex}</code> maps to bits{" "}
            <code>
              [q0={littleEndianBits[0]}, q1={littleEndianBits[1]}]
            </code>{" "}
            and displays as <code>|{formatBasisBitstring(sampleIndex, 2)}⟩</code> (q1 on
            the left, q0 LSB on the right).
          </p>
        </div>
      )}

      <AmplitudeBreakdown
        canMeasure={Boolean(engine?.measure)}
        state={activeState}
        title={`Basis state ${preset.ketNotation}`}
      />
    </div>
  );
}

function SuperpositionTopic({ engine }: Pick<FoundationsViewProps, "engine">) {
  const [presetId, setPresetId] = useState(SUPERPOSITION_PRESETS[0].id);
  const [measurementResult, setMeasurementResult] = useState<MeasurementResult | null>(
    null,
  );
  const [measurementError, setMeasurementError] = useState<string | null>(null);

  const preset =
    SUPERPOSITION_PRESETS.find((item) => item.id === presetId) ??
    SUPERPOSITION_PRESETS[0];

  const { response: simResponse } = trySimulate(engine?.simulator, preset.circuit);
  const activeState = simResponse && simResponse.ok ? simResponse.result.state : null;

  function handleMeasure(shots: number) {
    if (!activeState || !engine?.measure) {
      return;
    }
    try {
      setMeasurementResult(engine.measure({ state: activeState, shots }));
      setMeasurementError(null);
    } catch (error) {
      setMeasurementResult(null);
      setMeasurementError(
        error instanceof Error
          ? `Engine measurement callback failed: ${error.message}`
          : "Engine measurement callback failed with an unknown error.",
      );
    }
  }

  return (
    <div className="foundations-topic-stack">
      <div
        aria-label="Superposition examples"
        className="foundations-preset-bar"
        role="group"
      >
        {SUPERPOSITION_PRESETS.map((item) => (
          <Button
            aria-pressed={item.id === preset.id}
            key={item.id}
            onClick={() => {
              setPresetId(item.id);
              setMeasurementResult(null);
            }}
            size="small"
            variant={item.id === preset.id ? "primary" : "secondary"}
          >
            {item.label}
          </Button>
        ))}
      </div>

      <p className="foundations-muted-copy">{preset.description}</p>

      {measurementError && (
        <div className="foundations-error-banner" role="alert">
          <StatusIndicator label="MEASUREMENT_CALLBACK_ERROR" status="error" />
          <span>{measurementError}</span>
        </div>
      )}

      <AmplitudeBreakdown
        canMeasure={Boolean(engine?.measure)}
        measurementResult={measurementResult}
        onRunMeasurement={handleMeasure}
        state={activeState}
        title="Superposition amplitudes vs. Born probabilities"
      />
    </div>
  );
}

const BLOCH_LESSON_CIRCUITS: readonly {
  readonly id: string;
  readonly label: string;
  readonly description: string;
  readonly circuit: Circuit;
}[] = [
  {
    id: "zero",
    label: "|0⟩ (+Z pole)",
    description: "North pole: θ = 0, φ is undefined (null).",
    circuit: { qubitCount: 1, operations: [] },
  },
  {
    id: "one",
    label: "|1⟩ (−Z pole)",
    description: "South pole: θ = π, φ is undefined (null).",
    circuit: { qubitCount: 1, operations: [{ gate: { type: "X", qubit: 0 } }] },
  },
  {
    id: "plus",
    label: "|+⟩ (+X equator)",
    description: "Equal superposition on the equator: θ = π/2, φ = 0.",
    circuit: { qubitCount: 1, operations: [{ gate: { type: "H", qubit: 0 } }] },
  },
  {
    id: "plus-i",
    label: "|+i⟩ (+Y equator)",
    description: "Equal superposition with +i relative phase: θ = π/2, φ = π/2.",
    circuit: {
      qubitCount: 1,
      operations: [
        { gate: { type: "H", qubit: 0 } },
        { gate: { type: "RZ", qubit: 0, angleRadians: Math.PI / 2 } },
      ],
    },
  },
  {
    id: "bell-reduced",
    label: "Bell |Φ+⟩ (reduced subsystem)",
    description:
      "In a 2-qubit entangled Bell state, tracing out the partner collapses each single-qubit Bloch vector to ||r|| = 0.",
    circuit: {
      qubitCount: 2,
      operations: [
        { gate: { type: "H", qubit: 0 } },
        { gate: { type: "CNOT", controlQubit: 0, targetQubit: 1 } },
      ],
    },
  },
];

function BlochIntuitionTopic({ engine }: Pick<FoundationsViewProps, "engine">) {
  const [selectedId, setSelectedId] = useState(BLOCH_LESSON_CIRCUITS[2].id);
  const selected =
    BLOCH_LESSON_CIRCUITS.find((item) => item.id === selectedId) ??
    BLOCH_LESSON_CIRCUITS[0];

  const { response: simResponse } = trySimulate(engine?.simulator, selected.circuit);
  const activeState = simResponse && simResponse.ok ? simResponse.result.state : null;

  return (
    <div className="foundations-topic-stack">
      <div
        aria-label="Bloch intuition presets"
        className="foundations-preset-bar"
        role="group"
      >
        {BLOCH_LESSON_CIRCUITS.map((item) => (
          <Button
            aria-pressed={item.id === selected.id}
            key={item.id}
            onClick={() => setSelectedId(item.id)}
            size="small"
            variant={item.id === selected.id ? "primary" : "secondary"}
          >
            {item.label}
          </Button>
        ))}
      </div>

      <p className="foundations-muted-copy">{selected.description}</p>

      {!activeState && (
        <div className="foundations-callout" role="note">
          <StatusIndicator label="ENGINE API PENDING" status="planned" />
          <p>
            Connect a <code>QuantumSimulator</code> and Bloch reduction resolver to
            explore live states on the 3D Bloch sphere.
          </p>
        </div>
      )}

      <BlochSphereView
        resolveBlochInput={engine?.resolveBlochInput}
        state={activeState}
        subtitle={selected.description}
        title={`Bloch view · ${selected.label}`}
      />
    </div>
  );
}

export function FoundationsView({
  engine,
  initialTopic = "qubits",
  referenceStates,
  className = "",
}: FoundationsViewProps) {
  const hasFullSimulator = Boolean(engine?.simulator);

  const tabs: readonly TabItem[] = FOUNDATIONS_LESSONS.map((lesson) => {
    let body;
    if (lesson.id === "qubits") {
      body = <QubitsBasisTopic engine={engine} referenceStates={referenceStates} />;
    } else if (lesson.id === "superposition-measurement") {
      body = <SuperpositionTopic engine={engine} />;
    } else if (lesson.id === "phase") {
      body = <PhaseExplorer engine={engine} />;
    } else if (lesson.id === "gates") {
      body = <GateExplorer engine={engine} />;
    } else {
      body = <BlochIntuitionTopic engine={engine} />;
    }

    return {
      id: lesson.id,
      label: lesson.title,
      content: (
        <div className="foundations-tab-body">
          <LessonHeader lesson={lesson} />
          {body}
        </div>
      ),
    };
  });

  return (
    <Panel
      aria-label="Quantum Foundations"
      className={`foundations-module-panel ${className}`.trim()}
    >
      <header className="foundations-header">
        <div>
          <p className="section-kicker">FOUNDATIONS MODULE</p>
          <h1>Quantum Foundations</h1>
          <p className="foundations-lead">
            Connect complex amplitudes, Born-rule probabilities, phase, gates, and
            single-qubit Bloch geometry using the shared simulation contract.
          </p>
        </div>
        <StatusIndicator
          label={hasFullSimulator ? "SIMULATOR CONNECTED" : "ENGINE API PENDING"}
          status={hasFullSimulator ? "ready" : "planned"}
        />
      </header>

      <Tabs
        ariaLabel="Quantum foundations topics"
        defaultTabId={initialTopic}
        tabs={tabs}
      />
    </Panel>
  );
}
