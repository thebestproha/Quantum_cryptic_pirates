import { useId, type PropsWithChildren, type ReactNode } from "react";

export interface TooltipProps extends PropsWithChildren {
  readonly content: ReactNode;
}

export function Tooltip({ children, content }: TooltipProps) {
  const id = useId();

  return (
    <span className="ui-tooltip">
      <span aria-describedby={id} className="ui-tooltip-trigger" tabIndex={0}>
        {children}
      </span>
      <span className="ui-tooltip-content" id={id} role="tooltip">
        {content}
      </span>
    </span>
  );
}
