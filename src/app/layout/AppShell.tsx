import { Activity, Orbit } from "lucide-react";
import { Link, NavLink, useLocation } from "react-router-dom";
import type { PropsWithChildren } from "react";
import { StatusIndicator } from "../../components/ui/StatusIndicator";
import { navigationItems } from "../navigation";

export function AppShell({ children }: PropsWithChildren) {
  const { pathname } = useLocation();
  const activeItem =
    navigationItems.find((item) => item.path === pathname) ?? navigationItems[0];

  return (
    <div className="app-frame">
      <aside className="sidebar">
        <Link aria-label="Qubit Studio home" className="brand" to="/overview">
          <span className="brand-mark">
            <Orbit aria-hidden="true" size={21} strokeWidth={1.8} />
          </span>
          <span className="brand-copy">
            <span className="brand-name">qubit studio</span>
            <span className="brand-edition">LEARN · EXPERIMENT · UNDERSTAND</span>
          </span>
        </Link>

        <div className="workspace-context">
          <span aria-hidden="true" className="workspace-indicator" />
          <span className="workspace-copy">
            <span className="workspace-label">WORKSPACE</span>
            <span className="workspace-name">Quantum fundamentals</span>
          </span>
        </div>

        <nav aria-label="Main navigation" className="primary-navigation">
          <p className="navigation-heading">LEARN & BUILD</p>
          {navigationItems.map(({ path, label, description, icon: Icon }) => (
            <NavLink
              aria-label={`${label}: ${description}`}
              className={({ isActive }) =>
                `navigation-link${isActive ? " is-active" : ""}`
              }
              key={path}
              to={path}
            >
              <Icon aria-hidden="true" className="navigation-icon" size={17} />
              <span>{label}</span>
              {path === "/overview" && (
                <span aria-hidden="true" className="navigation-shortcut">
                  01
                </span>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-spacer" />

        <div className="convention-note">
          <div className="convention-note-icon">
            <Activity aria-hidden="true" size={15} />
          </div>
          <div>
            <p className="convention-note-title">One source of truth</p>
            <p className="convention-note-copy">
              A future engine will provide the state each view reads.
            </p>
          </div>
        </div>

        <div className="sidebar-footer">
          <Orbit aria-hidden="true" size={15} />
          <span>Quantum Learn-A-Thon 2026</span>
        </div>
      </aside>

      <div className="main-column">
        <header className="topbar">
          <nav aria-label="Breadcrumb" className="breadcrumb">
            <span>Qubit Studio</span>
            <span aria-hidden="true" className="breadcrumb-separator">
              /
            </span>
            <span className="breadcrumb-current">{activeItem.label}</span>
          </nav>
          <div className="topbar-meta">
            <StatusIndicator
              className="build-status"
              label="FOUNDATION"
              status="in-progress"
            />
            <span className="topbar-divider" />
            <span className="team-label">TEAM WORKSPACE</span>
          </div>
        </header>
        <main className="main-content">{children}</main>
      </div>
    </div>
  );
}
