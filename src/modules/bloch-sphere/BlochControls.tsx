import { Eye, EyeOff, Play, RotateCcw } from "lucide-react";
import { Button } from "../../components/ui/Button";
import { StatusIndicator } from "../../components/ui/StatusIndicator";
import { Tooltip } from "../../components/ui/Tooltip";
import type { BlochSphereInput } from "../../types";
import {
  formatAngleDegrees,
  formatAngleRadians,
  formatCoordinate,
  vectorNorm,
} from "./blochProjection";
import type {
  BlochBeforeAfterState,
  BlochSubsystemInput,
  BlochViewPreset,
} from "./types";

export interface BlochControlsProps {
  readonly activeInput: BlochSphereInput;
  readonly activePreset: BlochViewPreset | null;
  readonly onSelectPreset: (preset: BlochViewPreset) => void;
  readonly onResetView: () => void;
  readonly qubits?: readonly BlochSubsystemInput[];
  readonly selectedQubitIndex: number;
  readonly onSelectQubit?: (qubitIndex: number) => void;
  readonly isMultiQubitContext: boolean;
  readonly purity?: number | null;
  readonly isMixedOrEntangled?: boolean;
  readonly beforeAfter?: BlochBeforeAfterState | null;
  readonly showBeforeState: boolean;
  readonly onToggleBeforeState?: () => void;
  readonly onReplayTransition?: () => void;
}

const VIEW_PRESET_OPTIONS: readonly {
  readonly id: BlochViewPreset;
  readonly label: string;
  readonly description: string;
}[] = [
  { id: "perspective", label: "3D", description: "Standard 3D Bloch perspective" },
  { id: "xy-equator", label: "XY", description: "Top-down view of the XY equator" },
  { id: "xz-front", label: "XZ", description: "Front view of the XZ plane" },
  { id: "yz-side", label: "YZ", description: "Side view of the YZ plane" },
];

export function BlochControls({
  activeInput,
  activePreset,
  onSelectPreset,
  onResetView,
  qubits,
  selectedQubitIndex,
  onSelectQubit,
  isMultiQubitContext,
  purity,
  isMixedOrEntangled,
  beforeAfter,
  showBeforeState,
  onToggleBeforeState,
  onReplayTransition,
}: BlochControlsProps) {
  const norm = vectorNorm(activeInput.coordinates);
  const isReducedMixed =
    Boolean(isMixedOrEntangled) ||
    norm < 0.995 ||
    (purity !== null && purity !== undefined && purity < 0.995);

  const purityStatusLabel =
    norm < 0.02
      ? "MAXIMALLY MIXED (||r|| = 0)"
      : isReducedMixed
        ? `REDUCED / MIXED (||r|| = ${norm.toFixed(3)})`
        : `PURE SUBSYSTEM (||r|| = ${norm.toFixed(3)})`;

  return (
    <div className="bloch-controls">
      <div className="bloch-control-section">
        <div className="bloch-section-header">
          <span className="section-kicker">CAMERA ORIENTATION</span>
          <Button
            aria-label="Reset camera view"
            onClick={onResetView}
            size="small"
            variant="ghost"
          >
            <RotateCcw aria-hidden="true" size={13} />
            Reset
          </Button>
        </div>
        <div aria-label="Camera view presets" className="bloch-button-row" role="group">
          {VIEW_PRESET_OPTIONS.map((preset) => {
            const isSelected = activePreset === preset.id;
            return (
              <Button
                aria-label={preset.description}
                aria-pressed={isSelected}
                className={isSelected ? "is-selected" : ""}
                key={preset.id}
                onClick={() => onSelectPreset(preset.id)}
                size="small"
                variant={isSelected ? "primary" : "secondary"}
              >
                {preset.label}
              </Button>
            );
          })}
        </div>
      </div>

      {qubits && qubits.length > 0 && (
        <div className="bloch-control-section">
          <div className="bloch-section-header">
            <span className="section-kicker">QUBIT SUBSYSTEM (LSB = q0)</span>
            <Tooltip content="Selects which single-qubit reduced state is shown on this Bloch sphere.">
              <span className="bloch-help-badge">Info</span>
            </Tooltip>
          </div>
          <div
            aria-label="Select qubit index"
            className="bloch-button-row"
            role="group"
          >
            {qubits.map((entry) => {
              const index = entry.bloch.qubitIndex;
              const isSelected = index === selectedQubitIndex;
              const label = entry.qubitLabel ?? `q${index}`;
              return (
                <Button
                  aria-label={`Inspect ${label} Bloch state`}
                  aria-pressed={isSelected}
                  className={isSelected ? "is-selected" : ""}
                  key={index}
                  onClick={() => onSelectQubit?.(index)}
                  size="small"
                  variant={isSelected ? "primary" : "secondary"}
                >
                  {label}
                </Button>
              );
            })}
          </div>
        </div>
      )}

      <div className="bloch-control-section">
        <div className="bloch-section-header">
          <span className="section-kicker">STATE VECTOR READOUT</span>
          <StatusIndicator
            className="bloch-purity-badge"
            label={purityStatusLabel}
            status={isReducedMixed ? "in-progress" : "ready"}
          />
        </div>

        <dl className="bloch-readout-grid">
          <div className="bloch-readout-item">
            <dt>X = ⟨σx⟩</dt>
            <dd>{formatCoordinate(activeInput.coordinates.x)}</dd>
          </div>
          <div className="bloch-readout-item">
            <dt>Y = ⟨σy⟩</dt>
            <dd>{formatCoordinate(activeInput.coordinates.y)}</dd>
          </div>
          <div className="bloch-readout-item">
            <dt>Z = ⟨σz⟩</dt>
            <dd>{formatCoordinate(activeInput.coordinates.z)}</dd>
          </div>
          <div className="bloch-readout-item">
            <dt>Vector norm ||r||</dt>
            <dd>{norm.toFixed(3)}</dd>
          </div>
          <div className="bloch-readout-item">
            <dt>Polar θ</dt>
            <dd>
              <span>{formatAngleDegrees(activeInput.thetaRadians)}</span>
              <small>{formatAngleRadians(activeInput.thetaRadians)}</small>
            </dd>
          </div>
          <div className="bloch-readout-item">
            <dt>Azimuth φ</dt>
            <dd>
              <span>{formatAngleDegrees(activeInput.phiRadians)}</span>
              <small>{formatAngleRadians(activeInput.phiRadians)}</small>
            </dd>
          </div>
        </dl>

        {purity !== null && purity !== undefined && (
          <p className="bloch-purity-note">
            Subsystem purity Tr(ρ²): <strong>{purity.toFixed(3)}</strong>
          </p>
        )}

        {(isMultiQubitContext || isReducedMixed) && (
          <p className="bloch-subsystem-warning" role="note">
            Single-qubit Bloch vectors show the <strong>reduced state</strong> of q
            {activeInput.qubitIndex}. When ||r|| &lt; 1, this qubit is entangled with
            another qubit or mixed; a single Bloch sphere cannot represent joint
            multi-qubit correlations.
          </p>
        )}
      </div>

      {beforeAfter && (
        <div className="bloch-control-section bloch-comparison-card">
          <div className="bloch-section-header">
            <span className="section-kicker">
              GATE TRANSFORMATION
              {beforeAfter.gateLabel ? ` · ${beforeAfter.gateLabel}` : ""}
            </span>
          </div>
          <div className="bloch-comparison-actions">
            <Button
              aria-pressed={showBeforeState}
              onClick={onToggleBeforeState}
              size="small"
              variant="secondary"
            >
              {showBeforeState ? (
                <Eye aria-hidden="true" size={13} />
              ) : (
                <EyeOff aria-hidden="true" size={13} />
              )}
              {showBeforeState ? "Hide before state" : "Show before state"}
            </Button>
            <Button onClick={onReplayTransition} size="small" variant="secondary">
              <Play aria-hidden="true" size={13} />
              Replay transition
            </Button>
          </div>
          <div className="bloch-comparison-rows">
            <div className="bloch-comparison-row">
              <span className="bloch-dot bloch-dot--before" aria-hidden="true" />
              <span className="bloch-comparison-label">Before</span>
              <code>
                ({formatCoordinate(beforeAfter.before.coordinates.x)},{" "}
                {formatCoordinate(beforeAfter.before.coordinates.y)},{" "}
                {formatCoordinate(beforeAfter.before.coordinates.z)})
              </code>
            </div>
            <div className="bloch-comparison-row">
              <span className="bloch-dot bloch-dot--after" aria-hidden="true" />
              <span className="bloch-comparison-label">After</span>
              <code>
                ({formatCoordinate(beforeAfter.after.coordinates.x)},{" "}
                {formatCoordinate(beforeAfter.after.coordinates.y)},{" "}
                {formatCoordinate(beforeAfter.after.coordinates.z)})
              </code>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
