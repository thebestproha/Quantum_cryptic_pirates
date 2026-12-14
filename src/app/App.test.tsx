import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it } from "vitest";
import App from "./App";
import { navigationItems } from "./navigation";

describe("application navigation", () => {
  beforeEach(() => {
    window.localStorage.removeItem("qubit-studio-theme");
  });

  const routeHeadings: Readonly<Record<string, RegExp>> = {
    "/overview": /From mathematics/,
    "/quantum-lab": /Quantum Lab/,
    "/foundations": /Quantum Foundations/,
    "/bloch-sphere": /Bloch sphere/,
    "/gate-lab": /Gate laboratory/,
    "/circuit-builder": /Circuit Composer/,
    "/entanglement": /Entanglement & Partial Trace/,
    "/compiler": /Quantum Compiler/,
    "/challenges": /Quantum Challenges/,
    "/tutorials": /Quantum Tutorials/,
  };

  it.each(navigationItems)("renders the $label route", (item) => {
    render(
      <MemoryRouter initialEntries={[item.path]}>
        <App />
      </MemoryRouter>,
    );

    expect(
      screen.getByRole("navigation", { name: "Main navigation" }),
    ).toBeInTheDocument();
    expect(
      screen.getAllByRole("heading", {
        name: routeHeadings[item.path],
      }).length,
    ).toBeGreaterThan(0);

    if (item.path !== "/overview") {
      expect(
        screen.queryByText(
          /interactive quantum behavior has not been implemented yet/i,
        ),
      ).not.toBeInTheDocument();
    } else {
      expect(
        screen.getByText(/shared classical state-vector simulator/i),
      ).toBeInTheDocument();
      expect(screen.queryByText(/engine not yet implemented/i)).not.toBeInTheDocument();
    }
  });

  it("redirects unknown routes to the workspace overview", () => {
    render(
      <MemoryRouter initialEntries={["/not-a-module"]}>
        <App />
      </MemoryRouter>,
    );

    expect(
      screen.getByRole("heading", { name: /From mathematics/ }),
    ).toBeInTheDocument();
  });

  it("defaults to light, starts an experiment directly, and persists theme choice", () => {
    const { unmount } = render(
      <MemoryRouter initialEntries={["/overview"]}>
        <App />
      </MemoryRouter>,
    );

    expect(document.documentElement).toHaveAttribute("data-theme", "light");
    expect(screen.getByRole("link", { name: /Start an experiment/i })).toHaveAttribute(
      "href",
      "/quantum-lab",
    );

    fireEvent.click(screen.getByRole("button", { name: "Switch to dark theme" }));
    expect(document.documentElement).toHaveAttribute("data-theme", "dark");
    expect(window.localStorage.getItem("qubit-studio-theme")).toBe("dark");
    expect(
      screen.getByRole("button", { name: "Switch to light theme" }),
    ).toHaveAttribute("aria-pressed", "true");

    unmount();
    render(
      <MemoryRouter initialEntries={["/overview"]}>
        <App />
      </MemoryRouter>,
    );
    expect(document.documentElement).toHaveAttribute("data-theme", "dark");
  });

  it("updates the shared simulation when a circuit gate is added", () => {
    render(
      <MemoryRouter initialEntries={["/quantum-lab"]}>
        <App />
      </MemoryRouter>,
    );

    const probabilityList = screen.getByRole("list", {
      name: "State probabilities",
    });
    expect(within(probabilityList).getByText("|00⟩")).toBeInTheDocument();
    expect(within(probabilityList).getByText("|11⟩")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Pauli-X (X) gate" }));
    fireEvent.click(screen.getByRole("button", { name: "Add step" }));
    fireEvent.click(screen.getAllByRole("button", { name: /^Place X gate on q/ })[0]);

    expect(within(probabilityList).queryByText("|00⟩")).not.toBeInTheDocument();
    expect(within(probabilityList).getByText("|01⟩")).toBeInTheDocument();
    expect(within(probabilityList).getByText("|10⟩")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Sample 1,024 measurements" }));
    expect(screen.getByText(/^Sampled 1024 shots:/)).toBeInTheDocument();
  });

  it("uses compiler execution output as the state shown by the Bloch route", async () => {
    render(
      <MemoryRouter initialEntries={["/compiler"]}>
        <App />
      </MemoryRouter>,
    );

    expect(await screen.findByText("SIMULATED", { exact: true })).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole("link", {
        name: "Bloch sphere: Explore a single-qubit state",
      }),
    );

    expect(
      await screen.findByLabelText(
        /3D Bloch sphere for qubit q0: vector \(1\.000, 0\.000, 0\.000\)/,
      ),
    ).toBeInTheDocument();
  });
});
