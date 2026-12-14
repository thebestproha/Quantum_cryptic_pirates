import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AppErrorBoundary } from "./AppErrorBoundary";

function BrokenView(): never {
  throw new Error("render failed");
}

describe("application error boundary", () => {
  it("shows a clear recovery action and logs the rendering error", () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});

    render(
      <AppErrorBoundary>
        <BrokenView />
      </AppErrorBoundary>,
    );

    expect(
      screen.getByRole("heading", {
        name: "Qubit Studio could not load this view.",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Reload application" }),
    ).toBeInTheDocument();
    expect(consoleError).toHaveBeenCalledWith(
      "Qubit Studio encountered a rendering error.",
      expect.any(Error),
      expect.any(Object),
    );

    consoleError.mockRestore();
  });
});
