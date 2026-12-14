import { useEffect, useMemo, useState } from "react";
import { Info } from "lucide-react";
import {
  Button,
  Panel,
  StatusIndicator,
  Tabs,
  TextField,
  Tooltip,
  type StatusKind,
  type TabItem,
} from "../../components/ui";
import type { ComplexMatrix, QuantumGate } from "../../types";
import {
  buildPresetGridDraft,
  COMPILER_PRESETS,
  formatComplexDisplay,
  formatGateBadge,
  parseMatrixGridDraft,
  parseScalarExpression,
  type CompilerPresetId,
  type MatrixGridDraft,
} from "./input-parser";
import type {
  CompilationBasis,
  CompilerResponse,
  EquivalenceQuality,
  SingleQubitCompilationResult,
} from "./types";
import { compileSingleQubitUnitary, DEFAULT_COMPILER_TOLERANCE } from "./zyz-compiler";
import "./compiler-workbench.css";

export interface CompilerWorkbenchProps {
  readonly initialPreset?: CompilerPresetId;
  readonly initialBasis?: CompilationBasis;
  readonly initialTolerance?: number;
  readonly onCompile?: (response: CompilerResponse) => void;
}

const BASIS_OPTIONS: readonly {
  readonly id: CompilationBasis;
  readonly label: string;
  readonly hint: string;
}[] = [
  {
    id: "zyz",
    label: "ZYZ (Minimal)",
    hint: "Emits RZ and RY gates while omitting negligible (~0 rad) identity rotations.",
  },
  {
    id: "zyz-canonical",
    label: "ZYZ Canonical",
    hint: "Always emits the full 3-gate Euler chain [RZ(lambda), RY(theta), RZ(phi)].",
  },
  {
    id: "simplified",
    label: "Native Simplified",
    hint: "Matches exact fixed gates (I, X, Y, Z, H) within tolerance, falling back to ZYZ.",
  },
];

const TOLERANCE_PRESETS = ["1e-12", "1e-9", "1e-6", "1e-3"] as const;

function mapStatusIndicator(equivalenceQuality: EquivalenceQuality | "error"): {
  readonly status: StatusKind;
  readonly label: string;
} {
  switch (equivalenceQuality) {
    case "exact-within-tolerance":
      return { status: "ready", label: "EXACT WITHIN TOLERANCE" };
    case "approximate":
      return { status: "in-progress", label: "APPROXIMATE MATCH" };
    case "mismatch":
      return { status: "error", label: "EQUIVALENCE MISMATCH" };
    case "error":
      return { status: "error", label: "VALIDATION ERROR" };
  }
}

function MatrixReadOnlyCard({
  matrix,
  title,
}: {
  readonly matrix: ComplexMatrix;
  readonly title: string;
}) {
  return (
    <div className="compiler-matrix-card">
      <h3>{title}</h3>
      <div aria-label={title} className="compiler-readonly-matrix">
        {matrix.entries.flatMap((row, rIdx) =>
          row.map((cell, cIdx) => (
            <div className="compiler-readonly-cell" key={`${rIdx}-${cIdx}`}>
              {formatComplexDisplay(cell)}
            </div>
          )),
        )}
      </div>
    </div>
  );
}

function GateSequenceStrip({
  operations,
  qubit,
}: {
  readonly operations: readonly QuantumGate[];
  readonly qubit: number;
}) {
  return (
    <div aria-label="Compiled gate sequence" className="compiler-circuit-strip">
      <p className="compiler-section-label">
        Execution-Order Gate Sequence
        <Tooltip content="Operations execute left-to-right on the qubit wire. In matrix multiplication, later gates multiply on the left.">
          <Info aria-label="Execution order info" size={12} />
        </Tooltip>
      </p>
      <div className="compiler-wire-row">
        <span className="compiler-wire-label">q{qubit}</span>
        {operations.length === 0 ? (
          <span className="compiler-empty-gates">
            Identity — no gates required (equivalent within tolerance)
          </span>
        ) : (
          operations.map((gate, index) => {
            const badge = formatGateBadge(gate);
            return (
              <div
                className="compiler-wire-row"
                key={`${gate.type}-${index}`}
                style={{ marginTop: 0 }}
              >
                {index > 0 && (
                  <span aria-hidden="true" className="compiler-gate-arrow">
                    →
                  </span>
                )}
                <div className="compiler-gate-chip">
                  <strong>{badge.symbol}</strong>
                  <small>{badge.detail}</small>
                </div>
              </div>
            );
          })
        )}
      </div>
      <p className="compiler-order-note">
        Circuit order runs left-to-right (
        {operations.length === 0 ? "I" : operations.map((g) => g.type).join(" → ")}).
        {operations.length > 1
          ? ` Equivalent matrix product: ${[...operations]
              .reverse()
              .map((g) => g.type)
              .join(" · ")}.`
          : ""}
      </p>
    </div>
  );
}

function CompiledResultInspector({
  result,
  qubit,
}: {
  readonly result: SingleQubitCompilationResult;
  readonly qubit: number;
}) {
  const { decomposition, eulerAngles, metrics, verification, steps } = result;
  const globalPhaseDisplay = decomposition.globalPhase
    ? formatComplexDisplay(decomposition.globalPhase, 5)
    : "null";

  const tabs: readonly TabItem[] = [
    {
      id: "verification",
      label: "Reconstruction & Phase",
      content: (
        <div>
          <div className="compiler-matrix-cards">
            <MatrixReadOnlyCard matrix={decomposition.source} title="Target Source U" />
            <MatrixReadOnlyCard
              matrix={result.reconstructedMatrix}
              title="Reconstructed U_gates"
            />
            <MatrixReadOnlyCard
              matrix={result.phaseAlignedMatrix}
              title="Phase-Aligned e^(iα) · U_gates"
            />
          </div>

          <div className="compiler-phase-callout">
            <strong>Global phase factor ({result.globalPhaseOrientation}):</strong>{" "}
            {globalPhaseDisplay} (α = {result.globalPhaseRadians.toFixed(4)} rad).
            Satisfies <code>U ≈ globalPhase · U_reconstructed</code>.
          </div>

          <div className="compiler-verification-stats">
            <div className="compiler-stat-row">
              <span>Unitarity error (max |U†U - I|)</span>
              <span>{verification.maxUnitarityError.toExponential(3)}</span>
            </div>
            <div className="compiler-stat-row">
              <span>Accepted tolerance</span>
              <span>{verification.tolerance.toExponential(2)}</span>
            </div>
            <div className="compiler-stat-row">
              <span>Phase-aligned reconstruction error</span>
              <span>
                {verification.maxReconstructionErrorWithGlobalPhase.toExponential(3)}
              </span>
            </div>
            <div className="compiler-stat-row">
              <span>Raw matrix error (no phase)</span>
              <span>{verification.maxExactMatrixError.toExponential(3)}</span>
            </div>
          </div>
        </div>
      ),
    },
    {
      id: "steps",
      label: "Step-by-step Guide",
      content: (
        <ol className="compiler-steps-list">
          {steps.map((step, index) => (
            <li className="compiler-step-card" key={step.id}>
              <div className="compiler-step-head">
                <span aria-hidden="true" className="compiler-step-index">
                  {index + 1}
                </span>
                <h3 className="compiler-step-title">{step.title}</h3>
              </div>
              <p className="compiler-step-summary">{step.summary}</p>
              <p className="compiler-step-detail">{step.detail}</p>
            </li>
          ))}
        </ol>
      ),
    },
    {
      id: "conventions",
      label: "Conventions",
      content: (
        <div className="compiler-step-card">
          <h3 className="compiler-step-title">Shared Quantum Conventions</h3>
          <p className="compiler-step-detail">
            Matrices are row-major and act on column statevectors via left
            multiplication (|ψ′⟩ = U|ψ⟩). Rotation gates follow R_k(θ) = exp(-i · θ/2 ·
            σ_k). Qubit indices are zero-based with q0 as the least-significant bit.
          </p>
          <p className="compiler-step-detail">
            Extracted Euler angles: φ = {eulerAngles.phiRadians.toFixed(5)} rad, θ ={" "}
            {eulerAngles.thetaRadians.toFixed(5)} rad, λ ={" "}
            {eulerAngles.lambdaRadians.toFixed(5)} rad.
          </p>
        </div>
      ),
    },
  ];

  return (
    <>
      <div className="compiler-metrics-strip">
        <div className="compiler-metric-card">
          <span className="compiler-metric-label">Gate Count</span>
          <span className="compiler-metric-value">{metrics.gateCount}</span>
        </div>
        <div className="compiler-metric-card">
          <span className="compiler-metric-label">Circuit Depth</span>
          <span className="compiler-metric-value">{metrics.circuitDepth}</span>
        </div>
        <div className="compiler-metric-card">
          <span className="compiler-metric-label">Rotations</span>
          <span className="compiler-metric-value">{metrics.rotationCount}</span>
        </div>
        <div className="compiler-metric-card">
          <span className="compiler-metric-label">Euler θ</span>
          <span className="compiler-metric-value">
            {eulerAngles.thetaRadians.toFixed(3)} rad
          </span>
        </div>
      </div>

      <GateSequenceStrip operations={decomposition.operations} qubit={qubit} />

      <div className="compiler-tabs-wrap">
        <Tabs
          ariaLabel="Compilation verification and explanation tabs"
          defaultTabId="verification"
          tabs={tabs}
        />
      </div>
    </>
  );
}

export function CompilerWorkbench({
  initialPreset = "H",
  initialBasis = "zyz",
  initialTolerance = DEFAULT_COMPILER_TOLERANCE,
  onCompile,
}: CompilerWorkbenchProps) {
  const [activePreset, setActivePreset] = useState<CompilerPresetId | "custom">(
    initialPreset,
  );
  const [angleDraft, setAngleDraft] = useState("pi/2");
  const [gridDraft, setGridDraft] = useState<MatrixGridDraft>(() =>
    buildPresetGridDraft(initialPreset),
  );
  const [basis, setBasis] = useState<CompilationBasis>(initialBasis);
  const [qubitDraft, setQubitDraft] = useState("0");
  const [toleranceDraft, setToleranceDraft] = useState(String(initialTolerance));

  const angleParsed = useMemo(() => parseScalarExpression(angleDraft), [angleDraft]);

  const activePresetMeta = COMPILER_PRESETS.find((p) => p.id === activePreset);
  const isParameterizedPreset = Boolean(activePresetMeta?.parameterized);

  function handleSelectPreset(presetId: CompilerPresetId) {
    setActivePreset(presetId);
    const meta = COMPILER_PRESETS.find((p) => p.id === presetId);
    if (meta?.parameterized) {
      const nextAngleText = meta.defaultAngle ?? "pi/2";
      setAngleDraft(nextAngleText);
      const parsed = parseScalarExpression(nextAngleText);
      setGridDraft(
        buildPresetGridDraft(presetId, parsed.ok ? parsed.value : Math.PI / 2),
      );
    } else {
      setGridDraft(buildPresetGridDraft(presetId));
    }
  }

  function handleAngleChange(nextAngle: string) {
    setAngleDraft(nextAngle);
    if (isParameterizedPreset && activePreset !== "custom") {
      const parsed = parseScalarExpression(nextAngle);
      if (parsed.ok) {
        setGridDraft(buildPresetGridDraft(activePreset, parsed.value));
      }
    }
  }

  function handleCellChange(
    rowIndex: 0 | 1,
    colIndex: 0 | 1,
    part: "real" | "imaginary",
    value: string,
  ) {
    setActivePreset("custom");
    setGridDraft((prev) => {
      const next = prev.map((row, r) =>
        row.map((cell, c) =>
          r === rowIndex && c === colIndex ? { ...cell, [part]: value } : cell,
        ),
      );
      return [
        [next[0][0], next[0][1]],
        [next[1][0], next[1][1]],
      ];
    });
  }

  const parsedGrid = useMemo(() => parseMatrixGridDraft(gridDraft), [gridDraft]);

  const qubitParsed = useMemo(() => {
    const trimmed = qubitDraft.trim();
    if (!/^\d+$/.test(trimmed)) {
      return {
        ok: false as const,
        error: "Qubit index must be a non-negative integer.",
      };
    }
    return { ok: true as const, value: Number(trimmed) };
  }, [qubitDraft]);

  const toleranceParsed = useMemo(() => {
    const value = Number(toleranceDraft.trim());
    if (!Number.isFinite(value) || value <= 0) {
      return {
        ok: false as const,
        error: "Tolerance must be a positive finite number (e.g. 1e-9).",
      };
    }
    return { ok: true as const, value };
  }, [toleranceDraft]);

  const compilation = useMemo((): {
    readonly inputError: string | null;
    readonly response: CompilerResponse | null;
    readonly targetQubit: number;
  } => {
    if (isParameterizedPreset && !angleParsed.ok) {
      return {
        inputError: `Rotation angle: ${angleParsed.error}`,
        response: null,
        targetQubit: 0,
      };
    }
    if (!parsedGrid.ok) {
      return {
        inputError: parsedGrid.errors.summary,
        response: null,
        targetQubit: 0,
      };
    }
    if (!qubitParsed.ok) {
      return {
        inputError: qubitParsed.error,
        response: null,
        targetQubit: 0,
      };
    }
    if (!toleranceParsed.ok) {
      return {
        inputError: toleranceParsed.error,
        response: null,
        targetQubit: qubitParsed.value,
      };
    }

    const response = compileSingleQubitUnitary(parsedGrid.matrix, {
      basis,
      qubit: qubitParsed.value,
      tolerance: toleranceParsed.value,
    });

    return {
      inputError: null,
      response,
      targetQubit: qubitParsed.value,
    };
  }, [
    angleParsed,
    basis,
    isParameterizedPreset,
    parsedGrid,
    qubitParsed,
    toleranceParsed,
  ]);

  useEffect(() => {
    if (compilation.response && onCompile) {
      onCompile(compilation.response);
    }
  }, [compilation.response, onCompile]);

  const statusMeta =
    compilation.inputError || !compilation.response || !compilation.response.ok
      ? mapStatusIndicator("error")
      : mapStatusIndicator(compilation.response.result.verification.equivalenceQuality);

  const cellErrors = parsedGrid.ok ? null : parsedGrid.errors.cells;

  return (
    <div className="compiler-workbench">
      <div className="compiler-grid">
        <Panel aria-labelledby="compiler-input-heading" className="compiler-panel">
          <div className="compiler-panel-header">
            <div>
              <h2 className="compiler-panel-title" id="compiler-input-heading">
                Single-Qubit Unitary Input
              </h2>
              <p className="compiler-panel-subtitle">
                Select a standard gate preset or enter a 2×2 complex matrix using
                decimals or expressions like <code>1/sqrt(2)</code> and{" "}
                <code>pi/2</code>.
              </p>
            </div>
          </div>

          <div>
            <p className="compiler-section-label">Gate Presets</p>
            <div
              className="compiler-preset-grid"
              role="group"
              aria-label="Gate presets"
            >
              {COMPILER_PRESETS.map((preset) => {
                const selected = activePreset === preset.id;
                return (
                  <Button
                    aria-pressed={selected}
                    className={`compiler-preset-btn${selected ? " is-selected" : ""}`}
                    key={preset.id}
                    onClick={() => handleSelectPreset(preset.id)}
                    size="small"
                    title={preset.description}
                    variant="secondary"
                  >
                    {preset.label}
                  </Button>
                );
              })}
            </div>

            {isParameterizedPreset && (
              <div className="compiler-angle-row">
                <TextField
                  error={angleParsed.ok ? undefined : angleParsed.error}
                  helperText="Angle in radians (supports expressions like pi/2, -pi/4, 1.25)."
                  label={`${activePreset} angle (radians)`}
                  onChange={(event) => handleAngleChange(event.target.value)}
                  value={angleDraft}
                />
              </div>
            )}
          </div>

          <div className="compiler-matrix-editor">
            <p className="compiler-section-label">2×2 Complex Matrix (U)</p>
            <div className="compiler-matrix-bracket">
              {([0, 1] as const).flatMap((row) =>
                ([0, 1] as const).map((col) => {
                  const cell = gridDraft[row][col];
                  const cellErr = cellErrors?.[row][col];
                  return (
                    <div className="compiler-matrix-cell" key={`${row}-${col}`}>
                      <span className="compiler-matrix-cell-coord">
                        U[{row},{col}]
                      </span>
                      <div className="compiler-matrix-cell-inputs">
                        <TextField
                          error={cellErr?.real || undefined}
                          label={`U(${row},${col}) Re`}
                          onChange={(event) =>
                            handleCellChange(row, col, "real", event.target.value)
                          }
                          value={cell.real}
                        />
                        <TextField
                          error={cellErr?.imaginary || undefined}
                          label={`U(${row},${col}) Im`}
                          onChange={(event) =>
                            handleCellChange(row, col, "imaginary", event.target.value)
                          }
                          value={cell.imaginary}
                        />
                      </div>
                    </div>
                  );
                }),
              )}
            </div>
          </div>

          <div className="compiler-controls-grid">
            <div>
              <p className="compiler-section-label">
                Target Basis
                <Tooltip content="Choose minimal ZYZ, canonical 3-gate ZYZ, or native fixed-gate simplification.">
                  <Info aria-label="Target basis info" size={12} />
                </Tooltip>
              </p>
              <div
                aria-label="Target basis"
                className="compiler-basis-group"
                role="group"
              >
                {BASIS_OPTIONS.map((option) => {
                  const selected = basis === option.id;
                  return (
                    <Button
                      aria-pressed={selected}
                      className={`compiler-basis-btn${selected ? " is-selected" : ""}`}
                      key={option.id}
                      onClick={() => setBasis(option.id)}
                      size="small"
                      title={option.hint}
                      variant="secondary"
                    >
                      {option.label}
                    </Button>
                  );
                })}
              </div>
            </div>

            <div className="compiler-two-col-controls">
              <div>
                <p className="compiler-section-label">Numerical Tolerance</p>
                <div
                  aria-label="Tolerance presets"
                  className="compiler-tolerance-presets"
                  role="group"
                >
                  {TOLERANCE_PRESETS.map((presetTol) => {
                    const selected = toleranceDraft.trim() === presetTol;
                    return (
                      <Button
                        aria-pressed={selected}
                        className={`compiler-preset-btn${selected ? " is-selected" : ""}`}
                        key={presetTol}
                        onClick={() => setToleranceDraft(presetTol)}
                        size="small"
                        variant="secondary"
                      >
                        {presetTol}
                      </Button>
                    );
                  })}
                </div>
                <TextField
                  error={toleranceParsed.ok ? undefined : toleranceParsed.error}
                  helperText="Approximate inputs only pass when unitarity error <= tolerance."
                  label="Custom tolerance"
                  onChange={(event) => setToleranceDraft(event.target.value)}
                  value={toleranceDraft}
                />
              </div>

              <TextField
                error={qubitParsed.ok ? undefined : qubitParsed.error}
                helperText="Zero-based target wire."
                label="Target qubit"
                onChange={(event) => setQubitDraft(event.target.value)}
                value={qubitDraft}
              />
            </div>
          </div>
        </Panel>

        <Panel aria-labelledby="compiler-output-heading" className="compiler-panel">
          <div className="compiler-panel-header">
            <div>
              <h2 className="compiler-panel-title" id="compiler-output-heading">
                Decomposition & Verification
              </h2>
              <p className="compiler-panel-subtitle">
                ZYZ Euler factorization, reconstructed unitary, and global-phase
                equivalence check.
              </p>
            </div>
          </div>

          <div className="compiler-status-bar">
            <StatusIndicator
              className="compiler-status-badge"
              label={statusMeta.label}
              status={statusMeta.status}
            />
            {compilation.response?.ok && (
              <span className="compiler-panel-subtitle" style={{ margin: 0 }}>
                Basis: <strong>{basis}</strong> · Tolerance:{" "}
                <strong>
                  {compilation.response.result.verification.tolerance.toExponential(1)}
                </strong>
              </span>
            )}
          </div>

          {compilation.inputError ? (
            <div className="compiler-error-box" role="alert">
              <div className="compiler-error-code">INPUT PARSE ERROR</div>
              <p className="compiler-error-message">{compilation.inputError}</p>
            </div>
          ) : compilation.response && !compilation.response.ok ? (
            <div className="compiler-error-box" role="alert">
              <div className="compiler-error-code">
                {compilation.response.error.code}
              </div>
              <p className="compiler-error-message">
                {compilation.response.error.message}
              </p>
            </div>
          ) : compilation.response?.ok ? (
            <CompiledResultInspector
              qubit={compilation.targetQubit}
              result={compilation.response.result}
            />
          ) : null}
        </Panel>
      </div>
    </div>
  );
}
