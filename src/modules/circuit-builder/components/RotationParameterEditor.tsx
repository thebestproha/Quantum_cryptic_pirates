import { useState } from "react";
import { Button, TextField } from "../../../components/ui";
import type { RotationGate } from "../../../types";
import {
  formatRotationAngle,
  parseRotationAngleInput,
  type PlacedGate,
  ROTATION_ANGLE_PRESETS,
} from "../model";

export interface RotationParameterEditorProps {
  readonly placedGate: PlacedGate & { readonly gate: RotationGate };
  readonly onUpdateAngle: (gateId: string, angleRadians: number) => void;
}

function getRotationLabel(type: RotationGate["type"]): string {
  switch (type) {
    case "RX":
      return "Rx";
    case "RY":
      return "Ry";
    case "RZ":
      return "Rz";
  }
}

export function RotationParameterEditor({
  placedGate,
  onUpdateAngle,
}: RotationParameterEditorProps) {
  const { id, gate, step } = placedGate;
  const syncKey = `${id}:${gate.angleRadians}`;

  const [prevSyncKey, setPrevSyncKey] = useState(syncKey);
  const [draft, setDraft] = useState(() => formatRotationAngle(gate.angleRadians));
  const [error, setError] = useState<string | undefined>(undefined);

  if (syncKey !== prevSyncKey) {
    setPrevSyncKey(syncKey);
    const parsedDraft = parseRotationAngleInput(draft);
    if (
      !parsedDraft.ok ||
      Math.abs(parsedDraft.angleRadians - gate.angleRadians) > 1e-12
    ) {
      setDraft(formatRotationAngle(gate.angleRadians));
      setError(undefined);
    }
  }

  function handleInputChange(nextValue: string) {
    setDraft(nextValue);
    const parsed = parseRotationAngleInput(nextValue);
    if (!parsed.ok) {
      setError(parsed.error);
      return;
    }

    setError(undefined);
    onUpdateAngle(id, parsed.angleRadians);
  }

  function handlePresetSelect(label: string, angleRadians: number) {
    setDraft(label);
    setError(undefined);
    onUpdateAngle(id, angleRadians);
  }

  const displayName = getRotationLabel(gate.type);

  return (
    <div
      aria-label={`${displayName} rotation parameter editor`}
      className="cb-inspector-card"
    >
      <div className="cb-inspector-heading">
        <span className="cb-inspector-badge cb-inspector-badge--rotation">
          {displayName}(θ)
        </span>
        <span className="cb-inspector-meta">
          Qubit q{gate.qubit} · Step {step + 1} · Current:{" "}
          <code>{gate.angleRadians.toFixed(4)} rad</code>
        </span>
      </div>

      <TextField
        error={error}
        helperText="Enter finite radians or a π expression (e.g. 1.5708, pi/2, -π/4, 0)."
        label={`${displayName} angle (radians)`}
        onChange={(event) => handleInputChange(event.target.value)}
        placeholder="e.g. pi/2"
        value={draft}
      />

      <div aria-label="Angle presets" className="cb-preset-row" role="group">
        {ROTATION_ANGLE_PRESETS.map((preset) => {
          const isCurrent = Math.abs(gate.angleRadians - preset.angleRadians) < 1e-9;
          return (
            <Button
              aria-pressed={isCurrent}
              key={preset.label}
              onClick={() => handlePresetSelect(preset.label, preset.angleRadians)}
              size="small"
              variant={isCurrent ? "primary" : "secondary"}
            >
              {preset.label}
            </Button>
          );
        })}
      </div>
    </div>
  );
}
