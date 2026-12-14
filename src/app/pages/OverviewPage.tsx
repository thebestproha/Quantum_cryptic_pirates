import { ArrowDownRight, ArrowUpRight, Braces, Orbit, Waypoints } from "lucide-react";
import { Link } from "react-router-dom";
import { ButtonLink } from "../../components/ui/ButtonLink";
import { Panel } from "../../components/ui/Panel";
import { StatusIndicator } from "../../components/ui/StatusIndicator";
import { navigationItems } from "../navigation";

export function OverviewPage() {
  return (
    <div className="page-content overview-page">
      <div className="hero-section">
        <div className="hero-copy">
          <div className="eyebrow">
            <span className="eyebrow-line" />
            QUANTUM LEARN-A-THON · TRACK 07
          </div>
          <h1>
            From mathematics
            <br />
            to <span>quantum circuits.</span>
          </h1>
          <p className="hero-description">
            A shared simulator will connect matrices, quantum states, circuits, and
            measurement so each operation can be explored from every angle.
          </p>
          <ButtonLink to="/foundations">
            Explore the foundations
            <ArrowUpRight aria-hidden="true" size={16} />
          </ButtonLink>
        </div>

        <section
          aria-labelledby="representation-roadmap-title"
          className="representation-roadmap"
        >
          <div className="roadmap-heading">
            <div>
              <p className="section-kicker">THE LEARNING MODEL</p>
              <h2 id="representation-roadmap-title">
                One operation.
                <br />
                Four representations.
              </h2>
            </div>
            <StatusIndicator
              className="roadmap-status"
              label="PLANNED"
              status="planned"
            />
          </div>
          <ul className="representation-list">
            <li>
              <Braces aria-hidden="true" size={16} />
              <span>
                <strong>Mathematics</strong>
                <small>Matrices &amp; amplitudes</small>
              </span>
            </li>
            <li>
              <Orbit aria-hidden="true" size={16} />
              <span>
                <strong>Quantum state</strong>
                <small>Statevector &amp; Bloch coordinates</small>
              </span>
            </li>
            <li>
              <Waypoints aria-hidden="true" size={16} />
              <span>
                <strong>Circuit</strong>
                <small>Ordered gate operations</small>
              </span>
            </li>
            <li>
              <ArrowDownRight aria-hidden="true" size={16} />
              <span>
                <strong>Measurement</strong>
                <small>Probabilities &amp; outcomes</small>
              </span>
            </li>
          </ul>
          <p className="roadmap-footnote">
            Shared simulation and synchronized views are not implemented yet.
          </p>
        </section>
      </div>

      <section aria-labelledby="workspace-title" className="workspace-section">
        <div className="section-heading">
          <div>
            <p className="section-kicker">YOUR WORKSPACE</p>
            <h2 id="workspace-title">A connected learning environment</h2>
          </div>
          <span className="section-index">01 — 08</span>
        </div>

        <div className="module-grid">
          {navigationItems
            .filter((item) => item.path !== "/overview")
            .map(({ path, label, description, icon: Icon }, index) => (
              <Link className="module-card" key={path} to={path}>
                <span className="module-card-index">
                  {String(index + 2).padStart(2, "0")}
                </span>
                <span className="module-card-icon">
                  <Icon aria-hidden="true" size={18} strokeWidth={1.7} />
                </span>
                <span className="module-card-title">{label}</span>
                <span className="module-card-description">{description}</span>
                <ArrowUpRight
                  aria-hidden="true"
                  className="module-card-arrow"
                  size={15}
                />
              </Link>
            ))}
        </div>
      </section>

      <Panel aria-label="Project status" className="foundation-banner">
        <div className="foundation-banner-mark">
          <Braces aria-hidden="true" size={18} />
        </div>
        <div>
          <p className="foundation-banner-title">The foundation is in place.</p>
          <p className="foundation-banner-copy">
            Shared contracts and little-endian indexing are ready. Quantum calculations
            will appear here only when the simulation engine is implemented and
            verified.
          </p>
        </div>
        <StatusIndicator
          className="foundation-banner-status"
          label="ENGINE NOT YET IMPLEMENTED"
          status="planned"
        />
      </Panel>
    </div>
  );
}
