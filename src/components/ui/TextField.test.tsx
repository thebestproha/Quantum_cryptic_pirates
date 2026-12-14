import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { TextField } from "./TextField";

describe("accessible text field", () => {
  it("connects validation errors to the labeled input", () => {
    render(<TextField error="Enter a valid angle." label="Rotation angle" />);

    const input = screen.getByRole("textbox", { name: "Rotation angle" });
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input).toHaveAccessibleDescription("Enter a valid angle.");
  });
});
