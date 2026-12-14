import { useMemo, useState } from "react";
import { Panel } from "../../components/ui/Panel";
import { StatusIndicator } from "../../components/ui/StatusIndicator";
import type { BlochSphereInput } from "../../types";
import { BlochControls } from "./BlochControls";
import { BlochSphereCanvas } from "./BlochSphereCanvas";
import {
  CAMERA_PRESETS,
  DEFAULT_CAMERA_ANGLES,
  formatAngleDegrees,
  formatCoordinate,
} from "./blochProjection";
import "./bloch-sphere.css";
import type {
  BlochCameraAngles,
  BlochSphereViewProps,
  BlochSubsystemInput,
  BlochViewPreset,
} from "./types";

export function BlochSphereView({
  title = "Bloch sphere",
  subtitle = "Single-qubit reduced state geometry",
  state = null,
  resolveBlochInput,
  blochInput = null,
  qubits,
  selectedQubitIndex: controlledQubitIndex,
  onSelectQubit,
  beforeAfter = null,
  showBeforeState: initialShowBefore = true,
  animateTransitions = true,
  initialPreset = "perspective",
  className = "",
}: BlochSphereViewProps) {
  const [internalQubitIndex, setInternalQubitIndex] = useState(0);
  const [camera, setCamera] = useState<BlochCameraAngles>(
    CAMERA_PRESETS[initialPreset] ?? DEFAULT_CAMERA_ANGLES,
  );
  const [activePreset, setActivePreset] = useState<BlochViewPreset | null>(
    initialPreset,
  );
  const [showBeforeState, setShowBeforeState] = useState(initialShowBefore);
  const [animationTrigger, setAnimationTrigger] = useState(0);

  const selectedQubitIndex =
    controlledQubitIndex ??
    blochInput?.qubitIndex ??
    beforeAfter?.after.qubitIndex ??
    internalQubitIndex;

  // Build subsystem entries strictly from engine-computed inputs or resolver callback.
  const resolvedSubsystems = useMemo<{
    readonly entries: readonly BlochSubsystemInput[];
    readonly error: string | null;
  }>(() => {
    if (qubits && qubits.length > 0) {
      return { entries: qubits, error: null };
    }

    if (state && resolveBlochInput) {
      try {
        return {
          entries: Array.from({ length: state.qubitCount }, (_, qubitIndex) => ({
            bloch: resolveBlochInput(state, qubitIndex),
            qubitLabel: `q${qubitIndex}`,
          })),
          error: null,
        };
      } catch (error) {
        const message =
          error instanceof Error ? error.message : "Unknown engine callback error.";
        return { entries: [], error: message };
      }
    }

    return { entries: [], error: null };
  }, [qubits, resolveBlochInput, state]);

  const activeSubsystem = useMemo<BlochSubsystemInput | null>(() => {
    if (resolvedSubsystems.entries.length > 0) {
      return (
        resolvedSubsystems.entries.find(
          (item) => item.bloch.qubitIndex === selectedQubitIndex,
        ) ?? resolvedSubsystems.entries[0]
      );
    }

    if (beforeAfter) {
      return {
        bloch: beforeAfter.after,
        qubitLabel: `q${beforeAfter.after.qubitIndex}`,
      };
    }

    if (blochInput) {
      return {
        bloch: blochInput,
        qubitLabel: `q${blochInput.qubitIndex}`,
      };
    }

    return null;
  }, [beforeAfter, blochInput, resolvedSubsystems, selectedQubitIndex]);

  function handleSelectQubit(qubitIndex: number) {
    if (controlledQubitIndex === undefined) {
      setInternalQubitIndex(qubitIndex);
    }
    onSelectQubit?.(qubitIndex);
  }

  function handleSelectPreset(preset: BlochViewPreset) {
    setActivePreset(preset);
    setCamera(CAMERA_PRESETS[preset]);
  }

  function handleCameraChange(nextCamera: BlochCameraAngles) {
    setActivePreset(null);
    setCamera(nextCamera);
  }

  function handleResetView() {
    handleSelectPreset("perspective");
  }

  const isMultiQubitContext =
    (state !== null && state.qubitCount > 1) || resolvedSubsystems.entries.length > 1;

  if (resolvedSubsystems.error) {
    return (
      <Panel
        aria-label={title}
        className={`bloch-module-panel bloch-module-panel--pending ${className}`.trim()}
      >
        <div className="bloch-panel-header">
          <div>
            <p className="section-kicker">REDUCED SINGLE-QUBIT VIEW</p>
            <h2>{title}</h2>
            <p className="bloch-panel-subtitle">{subtitle}</p>
          </div>
          <StatusIndicator label="ENGINE CALLBACK ERROR" status="error" />
        </div>
        <p className="bloch-pending-message" role="alert">
          The shared engine&apos;s Bloch reduction callback failed:{" "}
          <code>{resolvedSubsystems.error}</code>
        </p>
      </Panel>
    );
  }

  // Pending engine state: a QuantumState was supplied without a reduction resolver or precomputed input
  if (!activeSubsystem && state && !resolveBlochInput) {
    return (
      <Panel
        aria-label={title}
        className={`bloch-module-panel bloch-module-panel--pending ${className}`.trim()}
      >
        <div className="bloch-panel-header">
          <div>
            <p className="section-kicker">REDUCED SINGLE-QUBIT VIEW</p>
            <h2>{title}</h2>
            <p className="bloch-panel-subtitle">{subtitle}</p>
          </div>
          <StatusIndicator label="ENGINE API PENDING" status="planned" />
        </div>
        <p className="bloch-pending-message">
          A {state.qubitCount}-qubit state is loaded, but the shared engine&apos;s
          reduced-state Bloch resolver has not been connected yet. No local Bloch
          coordinates are fabricated.
        </p>
      </Panel>
    );
  }

  if (!activeSubsystem) {
    return (
      <Panel
        aria-label={title}
        className={`bloch-module-panel bloch-module-panel--empty ${className}`.trim()}
      >
        <div className="bloch-panel-header">
          <div>
            <p className="section-kicker">REDUCED SINGLE-QUBIT VIEW</p>
            <h2>{title}</h2>
            <p className="bloch-panel-subtitle">{subtitle}</p>
          </div>
          <StatusIndicator label="AWAITING STATE" status="planned" />
        </div>
        <p className="bloch-pending-message">
          Provide an engine-calculated <code>BlochSphereInput</code> or connect the
          shared simulator to inspect a qubit&apos;s state vector.
        </p>
      </Panel>
    );
  }

  const activeInput: BlochSphereInput = activeSubsystem.bloch;
  const activeBeforeCoords =
    beforeAfter && beforeAfter.before.qubitIndex === activeInput.qubitIndex
      ? beforeAfter.before.coordinates
      : null;

  const canvasAriaLabel = `3D Bloch sphere for qubit q${activeInput.qubitIndex}: vector (${formatCoordinate(activeInput.coordinates.x)}, ${formatCoordinate(activeInput.coordinates.y)}, ${formatCoordinate(activeInput.coordinates.z)}), theta ${formatAngleDegrees(activeInput.thetaRadians)}, phi ${formatAngleDegrees(activeInput.phiRadians)}`;

  return (
    <Panel aria-label={title} className={`bloch-module-panel ${className}`.trim()}>
      <div className="bloch-panel-header">
        <div>
          <p className="section-kicker">
            REDUCED SINGLE-QUBIT VIEW · q{activeInput.qubitIndex}
          </p>
          <h2>{title}</h2>
          <p className="bloch-panel-subtitle">{subtitle}</p>
        </div>
        <StatusIndicator
          label={isMultiQubitContext ? "REDUCED SUBSYSTEM" : "SINGLE QUBIT"}
          status="ready"
        />
      </div>

      <div className="bloch-workspace-grid">
        <BlochSphereCanvas
          animateTransitions={animateTransitions}
          animationTrigger={animationTrigger}
          ariaLabel={canvasAriaLabel}
          beforeCoordinates={activeBeforeCoords}
          camera={camera}
          coordinates={activeInput.coordinates}
          onCameraChange={handleCameraChange}
          onResetCamera={handleResetView}
          showBeforeState={showBeforeState}
        />

        <BlochControls
          activeInput={activeInput}
          activePreset={activePreset}
          beforeAfter={
            beforeAfter && beforeAfter.after.qubitIndex === activeInput.qubitIndex
              ? beforeAfter
              : null
          }
          isMixedOrEntangled={activeSubsystem.isMixedOrEntangled}
          isMultiQubitContext={isMultiQubitContext}
          onReplayTransition={() => setAnimationTrigger((count) => count + 1)}
          onResetView={handleResetView}
          onSelectPreset={handleSelectPreset}
          onSelectQubit={handleSelectQubit}
          onToggleBeforeState={() => setShowBeforeState((prev) => !prev)}
          purity={activeSubsystem.purity}
          qubits={
            resolvedSubsystems.entries.length > 0
              ? resolvedSubsystems.entries
              : undefined
          }
          selectedQubitIndex={activeInput.qubitIndex}
          showBeforeState={showBeforeState}
        />
      </div>
    </Panel>
  );
}
