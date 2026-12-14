import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it } from "vitest";
import { Dialog } from "./Dialog";

function ControlledDialog() {
  const [open, setOpen] = useState(true);

  return (
    <Dialog onOpenChange={setOpen} open={open} title="Experiment settings">
      <p>Choose the experiment settings.</p>
    </Dialog>
  );
}

describe("native dialog primitive", () => {
  it("opens as a modal and closes through its labeled control", () => {
    const prototype = HTMLDialogElement.prototype;
    const originalShowModal = Object.getOwnPropertyDescriptor(prototype, "showModal");
    const originalClose = Object.getOwnPropertyDescriptor(prototype, "close");

    Object.defineProperty(prototype, "showModal", {
      configurable: true,
      value(this: HTMLDialogElement) {
        this.setAttribute("open", "");
      },
    });
    Object.defineProperty(prototype, "close", {
      configurable: true,
      value(this: HTMLDialogElement) {
        this.removeAttribute("open");
      },
    });

    try {
      render(<ControlledDialog />);

      expect(
        screen.getByRole("dialog", { name: "Experiment settings" }),
      ).toBeInTheDocument();
      fireEvent.click(screen.getByRole("button", { name: "Close dialog" }));
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    } finally {
      if (originalShowModal) {
        Object.defineProperty(prototype, "showModal", originalShowModal);
      } else {
        Reflect.deleteProperty(prototype, "showModal");
      }

      if (originalClose) {
        Object.defineProperty(prototype, "close", originalClose);
      } else {
        Reflect.deleteProperty(prototype, "close");
      }
    }
  });
});
