import type { HTMLAttributes } from "react";

export type StatusKind = "ready" | "in-progress" | "planned" | "error";

export interface StatusIndicatorProps extends HTMLAttributes<HTMLSpanElement> {
  readonly label: string;
  readonly status: StatusKind;
}

export function StatusIndicator({
  className = "",
  label,
  status,
  ...props
}: StatusIndicatorProps) {
  return (
    <span className={`ui-status ui-status--${status} ${className}`.trim()} {...props}>
      <span aria-hidden="true" className="ui-status-dot" />
      {label}
    </span>
  );
}
