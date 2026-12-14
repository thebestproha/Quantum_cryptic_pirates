import { useState } from "react";
import { Button } from "../../components/ui/Button";
import { StatusIndicator } from "../../components/ui/StatusIndicator";
import type { SimulationError } from "../../types";
import { BlochSphereView } from "../bloch-sphere";
import { AmplitudeBreakdown } from "./AmplitudeBreakdown";
import { PHASE_PRESETS } from "./lessons";
import type { FoundationsEngineBridge } from "./types";

export interface PhaseExplorerProps {
  readonly engine?: FoundationsEngineBridge;
}

export function PhaseExplorer({ engine }: PhaseExplorerProps) {
  const [selectedPresetId, setSelectedPresetId] = useState<string>(PHASE_PRESETS[1].id);

  const preset =
    PHASE_PRESETS.find((item) => item.id === selectedPresetId) ?? PHASE_PRESETS[0];
  const referencePreset = PHASE_PRESETS[0];

  const simResponse = engine?.simulator?.simulate({ circuit: preset.circuit });
  const refResponse = engine?.simulator?.simulate({
    circuit: referencePreset.circuit,
  });

  const simError: SimulationError | null =
    simResponse && !simResponse.ok ? simResponse.error : null;

  const activeState = simResponse && simResponse.ok ? simResponse.result.state : null;
  const refState = refResponse && refResponse.ok ? refResponse.result.state : null;

  const beforeAfter =
    activeState && refState && engine?.resolveBlochInput
      ? {
          before: engine.resolveBlochInput(refState, 0),
          after: engine.resolveBlochInput(activeState, 0),
          gateLabel: preset.label,
        }
      : null;

  return (
    <div className="foundations-topic-stack">
      <div className="foundations-preset-bar" role="group" aria-label="Phase examples">
        {PHASE_PRESETS.map((item) => (
          <Button
            aria-pressed={item.id === preset.id}
            key={item.id}
            onClick={() => setSelectedPresetId(item.id)}
            size="small"
            variant={item.id === preset.id ? "primary" : "secondary"}
          >
            {item.label}
          </Button>
        ))}
      </div>

      <div className="foundations-callout" role="note">
        <StatusIndicator
          label={
            preset.category === "global"
              ? "GLOBAL PHASE (UNOBSERVABLE)"
              : "RELATIVE PHASE (OBSERVABLE ON BLOCH EQUATOR)"
          }
          status={preset.category === "global" ? "planned" : "ready"}
        />
        <p>{preset.explanation}</p>
      </div>

      {simError && (
        <div className="foundations-error-banner" role="alert">
          <StatusIndicator label={simError.code} status="error" />
          <span>{simError.message}</span>
        </div>
      )}

      <div className="foundations-two-col">
        <AmplitudeBreakdown
          canMeasure={Boolean(engine?.measure)}
          state={activeState}
          title="State amplitudes & Z-basis probabilities"
        />
        <BlochSphereView
          beforeAfter={beforeAfter}
          resolveBlochInput={engine?.resolveBlochInput}
          state={activeState}
          subtitle="Relative phase rotates φ around the equator; global phase leaves the vector unchanged"
          title="Phase on the Bloch sphere"
        />
      </div>
    </div>
  );
}
