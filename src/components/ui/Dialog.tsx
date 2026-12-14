import { useEffect, useId, useRef, type PropsWithChildren } from "react";
import { Button } from "./Button";

export interface DialogProps extends PropsWithChildren {
  readonly onOpenChange: (open: boolean) => void;
  readonly open: boolean;
  readonly title: string;
}

export function Dialog({ children, onOpenChange, open, title }: DialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) {
      return;
    }

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  return (
    <dialog
      aria-labelledby={titleId}
      className="ui-dialog"
      onCancel={(event) => {
        event.preventDefault();
        onOpenChange(false);
      }}
      onClose={() => onOpenChange(false)}
      ref={dialogRef}
    >
      <div className="ui-dialog-header">
        <h2 id={titleId}>{title}</h2>
        <Button
          aria-label="Close dialog"
          onClick={() => onOpenChange(false)}
          size="small"
          variant="ghost"
        >
          Close
        </Button>
      </div>
      <div className="ui-dialog-content">{children}</div>
    </dialog>
  );
}
