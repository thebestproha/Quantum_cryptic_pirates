import { useId, type InputHTMLAttributes } from "react";

export interface TextFieldProps extends Omit<
  InputHTMLAttributes<HTMLInputElement>,
  "aria-describedby" | "aria-invalid" | "id"
> {
  readonly error?: string;
  readonly helperText?: string;
  readonly id?: string;
  readonly label: string;
}

export function TextField({
  error,
  helperText,
  id: providedId,
  label,
  ...props
}: TextFieldProps) {
  const generatedId = useId();
  const id = providedId ?? generatedId;
  const descriptionId = `${id}-description`;
  const description = error ?? helperText;

  return (
    <div className="ui-field">
      <label className="ui-field-label" htmlFor={id}>
        {label}
      </label>
      <input
        aria-describedby={description ? descriptionId : undefined}
        aria-invalid={error ? true : undefined}
        className="ui-input"
        id={id}
        {...props}
      />
      {description && (
        <p
          className={`ui-field-description${error ? " is-error" : ""}`}
          id={descriptionId}
        >
          {description}
        </p>
      )}
    </div>
  );
}
