import { StatusIndicator } from "../../../components/ui";
import type { CircuitValidationResult } from "../model";

export interface ValidationSummaryPanelProps {
  readonly validation: CircuitValidationResult;
  readonly qubitCount: number;
  readonly operationCount: number;
}

export function ValidationSummaryPanel({
  validation,
  qubitCount,
  operationCount,
}: ValidationSummaryPanelProps) {
  const statusLabel = validation.isValid
    ? operationCount === 0
      ? "Circuit valid (empty)"
      : "Circuit valid"
    : "Circuit invalid";

  const issues = [...validation.errors, ...validation.warnings];

  return (
    <section aria-labelledby="cb-validation-heading" className="cb-validation-panel">
      <div className="cb-validation-header">
        <h3 className="cb-section-label" id="cb-validation-heading">
          Circuit Validation
        </h3>
        <StatusIndicator
          label={statusLabel}
          status={validation.isValid ? "ready" : "error"}
        />
      </div>

      <p className="cb-validation-summary">
        {qubitCount} {qubitCount === 1 ? "qubit" : "qubits"} · {operationCount}{" "}
        {operationCount === 1 ? "operation" : "operations"}
      </p>

      {issues.length > 0 ? (
        <ul aria-label="Validation issues" className="cb-validation-list">
          {issues.map((issue, index) => (
            <li
              className={`cb-validation-item cb-validation-item--${issue.severity}`}
              key={`${issue.code}-${issue.gateId ?? issue.operationIndex ?? index}`}
            >
              <span className="cb-validation-badge">
                {issue.severity === "error" ? "Error" : "Note"}
              </span>
              <span>
                {issue.message}
                {issue.gateId ? ` (${issue.gateId})` : ""}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="cb-validation-ok">
          All gate indices, CNOT connections, and rotation angles are valid.
        </p>
      )}
    </section>
  );
}
