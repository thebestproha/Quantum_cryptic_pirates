import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Tabs } from "./Tabs";

describe("accessible tabs", () => {
  it("changes the selected panel with click and arrow-key navigation", () => {
    render(
      <Tabs
        ariaLabel="Representation"
        tabs={[
          { id: "math", label: "Math", content: "Matrix representation" },
          { id: "state", label: "State", content: "State representation" },
        ]}
      />,
    );

    const mathTab = screen.getByRole("tab", { name: "Math" });
    const stateTab = screen.getByRole("tab", { name: "State" });
    expect(mathTab).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tabpanel")).toHaveTextContent("Matrix representation");

    fireEvent.keyDown(mathTab, { key: "ArrowRight" });

    expect(stateTab).toHaveFocus();
    expect(stateTab).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tabpanel")).toHaveTextContent("State representation");
  });
});
