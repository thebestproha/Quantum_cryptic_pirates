import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Tooltip } from "./Tooltip";

describe("keyboard-accessible tooltip", () => {
  it("provides an accessible description for its focusable trigger", () => {
    render(
      <Tooltip content="Explains the operation">
        <span aria-hidden="true">?</span>
      </Tooltip>,
    );

    const trigger = screen.getByText("?");
    const tooltip = screen.getByRole("tooltip");
    expect(trigger.parentElement).toHaveAttribute("aria-describedby", tooltip.id);
    expect(tooltip).toHaveTextContent("Explains the operation");
  });

  it("positions an active tooltip inside the viewport", () => {
    render(
      <Tooltip content="Explains the operation">
        <span aria-hidden="true">?</span>
      </Tooltip>,
    );

    const trigger = screen.getByText("?").parentElement;
    const tooltip = screen.getByRole("tooltip");
    if (!trigger) {
      throw new Error("Tooltip trigger was not rendered");
    }
    const originalWidth = window.innerWidth;
    const originalHeight = window.innerHeight;
    Object.defineProperty(window, "innerWidth", {
      configurable: true,
      value: 390,
    });
    Object.defineProperty(window, "innerHeight", {
      configurable: true,
      value: 844,
    });

    try {
      vi.spyOn(trigger, "getBoundingClientRect").mockReturnValue(
        new DOMRect(350, 20, 20, 20),
      );
      vi.spyOn(tooltip, "getBoundingClientRect").mockReturnValue(
        new DOMRect(0, 0, 180, 40),
      );

      fireEvent.focus(trigger);

      expect(tooltip).toHaveStyle({ left: "202px", top: "47px" });
    } finally {
      Object.defineProperty(window, "innerWidth", {
        configurable: true,
        value: originalWidth,
      });
      Object.defineProperty(window, "innerHeight", {
        configurable: true,
        value: originalHeight,
      });
      vi.restoreAllMocks();
    }
  });
});
