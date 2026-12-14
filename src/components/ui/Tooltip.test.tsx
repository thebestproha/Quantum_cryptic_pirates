import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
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
});
