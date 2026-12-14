import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import App from "./App";
import { navigationItems } from "./navigation";

describe("application navigation", () => {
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
      screen.getByRole("heading", {
        name: item.path === "/overview" ? /From mathematics/ : item.label,
      }),
    ).toBeInTheDocument();

    if (item.path !== "/overview") {
      expect(
        screen.getByText(/interactive quantum behavior has not been implemented yet/i),
      ).toBeInTheDocument();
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
});
