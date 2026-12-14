import { Link, type LinkProps } from "react-router-dom";
import type { ButtonSize, ButtonVariant } from "./Button";

export interface ButtonLinkProps extends Omit<LinkProps, "className"> {
  readonly className?: string;
  readonly size?: ButtonSize;
  readonly variant?: ButtonVariant;
}

export function ButtonLink({
  className = "",
  size = "medium",
  variant = "primary",
  ...props
}: ButtonLinkProps) {
  return (
    <Link
      className={`ui-button ui-button--${variant} ui-button--${size} ${className}`.trim()}
      {...props}
    />
  );
}
