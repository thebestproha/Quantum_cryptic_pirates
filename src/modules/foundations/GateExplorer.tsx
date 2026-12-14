import { useMemo, useState } from "react";
import { Button } from "../../components/ui/Button";
import { StatusIndicator } from "../../components/ui/StatusIndicator";
import { TextField } from "../../components/ui/TextField";
import type {
  Circuit,
  FixedGateType,
  QuantumGate,
  RotationGateType,
} from "../../types";
import { BlochSphereView } from "../bloch-sphere";
import { AmplitudeBreakdown } from "./AmplitudeBreakdown";
import type { FoundationsEngineBridge } from "./types";

export interface GateExplorerProps {
  readonly engine?: FoundationsEngineBridge;
}

type InitialBasisId = "zero" | "one" | "plus";

const FIXED_GATES: readonly FixedGateType[] = ["H", "X", "Y", "Z"];
const ROTATION_GATES: readonly RotationGateType[] = ["RX", "RY", "RZ"];
const ALL_SINGLE_GATES: readonly (FixedGateType | RotationGateType)[] = [
  ...FIXED_GATES,
  ...ROTATION_GATES,
];

const INITIAL_PREP: Readonly<
  Record<
    InitialBasisId,
    { readonly label: string; readonly ops: Circuit["operations"] }
  >
> = {
  zero: { label: "Start |0⟩", ops: [] },
  one: { label: "Start |1⟩", ops: [{ gate: { type: "X", qubit: 0 } }] },
  plus: { label: "Start |+⟩", ops: [{ gate: { type: "H", qubit: 0 } }] },
};

const ANGLE_PRESETS = [
  { label: "π/4", radians: Math.PI / 4 },
  { label: "π/2", radians: Math.PI / 2 },
  { label: "π", radians: Math.PI },
] as const;

function isRotationGate(
  gateType: FixedGateType | RotationGateType,
): gateType is RotationGateType {
  return gateType === "RX" || gateType === "RY" || gateType === "RZ";
}

export function GateExplorer({ engine }: GateExplorerProps) {
  const [initialBasis, setInitialBasis] = useState<InitialBasisId>("zero");
  const [selectedGate, setSelectedGate] = useState<FixedGateType | RotationGateType>(
    "H",
  );
  const [angleText, setAngleText] = useState<string>((Math.PI / 2).toFixed(3));

  const parsedAngle = Number(angleText);
  const angleValid = Number.isFinite(parsedAngle);

  const selectedOperationGate = useMemo<QuantumGate>(() => {
    if (isRotationGate(selectedGate)) {
      return {
        type: selectedGate,
        qubit: 0,
        angleRadians: angleValid ? parsedAngle : 0,
      };
    }
    return { type: selectedGate, qubit: 0 };
  }, [angleValid, parsedAngle, selectedGate]);

  const prepOps = INITIAL_PREP[initialBasis].ops;
  const beforeCircuit: Circuit = { qubitCount: 1, operations: prepOps };
  const afterCircuit: Circuit = {
    qubitCount: 1,
    operations: [...prepOps, { gate: selectedOperationGate }],
  };

  const beforeSim = engine?.simulator?.simulate({ circuit: beforeCircuit });
  const afterSim = engine?.simulator?.simulate({ circuit: afterCircuit });

  const beforeState = beforeSim && beforeSim.ok ? beforeSim.result.state : null;
  const afterState = afterSim && afterSim.ok ? afterSim.result.state : null;
  const simError = afterSim && !afterSim.ok ? afterSim.error : null;

  const gateDisplayLabel = isRotationGate(selectedGate)
    ? `${selectedGate}(${(angleValid ? parsedAngle : 0).toFixed(2)} rad)`
    : `${selectedGate}(q0)`;

  const beforeAfter =
    beforeState && afterState && engine?.resolveBlochInput
      ? {
          before: engine.resolveBlochInput(beforeState, 0),
          after: engine.resolveBlochInput(afterState, 0),
          gateLabel: gateDisplayLabel,
        }
      : null;

  return (
    <div className="foundations-topic-stack">
      <div className="foundations-gate-toolbar">
        <div className="foundations-control-group">
          <span className="section-kicker">INITIAL STATE</span>
          <div
            className="foundations-preset-bar"
            role="group"
            aria-label="Initial state"
          >
            {(Object.keys(INITIAL_PREP) as InitialBasisId[]).map((id) => (
              <Button
                aria-pressed={initialBasis === id}
                key={id}
                onClick={() => setInitialBasis(id)}
                size="small"
                variant={initialBasis === id ? "primary" : "secondary"}
              >
                {INITIAL_PREP[id].label}
              </Button>
            ))}
          </div>
        </div>

        <div className="foundations-control-group">
          <span className="section-kicker">SINGLE-QUBIT GATE</span>
          <div className="foundations-preset-bar" role="group" aria-label="Select gate">
            {ALL_SINGLE_GATES.map((gate) => (
              <Button
                aria-pressed={selectedGate === gate}
                key={gate}
                onClick={() => setSelectedGate(gate)}
                size="small"
                variant={selectedGate === gate ? "primary" : "secondary"}
              >
                {gate}
              </Button>
            ))}
          </div>
        </div>

        {isRotationGate(selectedGate) && (
          <div className="foundations-control-group foundations-angle-group">
            <TextField
              error={angleValid ? undefined : "Enter a finite angle in radians."}
              helperText="Rotation angles use radians per project convention."
              label="Angle (radians)"
              onChange={(event) => setAngleText(event.target.value)}
              step="0.05"
              type="number"
              value={angleText}
            />
            <div className="foundations-preset-bar">
              {ANGLE_PRESETS.map((preset) => (
                <Button
                  key={preset.label}
                  onClick={() => setAngleText(preset.radians.toFixed(4))}
                  size="small"
                  variant="ghost"
                >
                  {preset.label}
                </Button>
              ))}
            </div>
          </div>
        )}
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
          state={afterState}
          title={`Output state after ${gateDisplayLabel}`}
        />
        <BlochSphereView
          beforeAfter={beforeAfter}
          resolveBlochInput={engine?.resolveBlochInput}
          state={afterState}
          subtitle="Visualizing pre-computed before/after statevectors from the simulator"
          title={`Gate trajectory: ${gateDisplayLabel}`}
        />
      </div>
    </div>
  );
}
