import type { HTMLAttributes } from "react";

export type PanelProps = HTMLAttributes<HTMLElement>;

export function Panel({ className = "", ...props }: PanelProps) {
  return <section className={`ui-panel ${className}`.trim()} {...props} />;
}
