import {
  ArrowDownRight,
  ArrowUpRight,
  Braces,
  Orbit,
  Play,
  Waypoints,
} from "lucide-react";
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
            Explore quantum states, circuits, and measurement through the shared
            classical state-vector simulator.
          </p>
          <div className="hero-actions">
            <ButtonLink to="/quantum-lab">
              <Play aria-hidden="true" size={15} />
              Start an experiment
            </ButtonLink>
            <ButtonLink to="/foundations" variant="secondary">
              Explore foundations
              <ArrowUpRight aria-hidden="true" size={16} />
            </ButtonLink>
          </div>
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
              label="ENGINE CONNECTED"
              status="ready"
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
            Gate operations, probabilities, and reduced Bloch states use shared engine
            results.
          </p>
        </section>
      </div>

      <section aria-labelledby="workspace-title" className="workspace-section">
        <div className="section-heading">
          <div>
            <p className="section-kicker">YOUR WORKSPACE</p>
            <h2 id="workspace-title">A connected learning environment</h2>
          </div>
          <span className="section-index">01 — 10</span>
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
          <p className="foundation-banner-title">The learning modules are connected.</p>
          <p className="foundation-banner-copy">
            Shared circuits and module exercises run through a local classical
            state-vector simulator. No quantum hardware execution is claimed.
          </p>
        </div>
        <StatusIndicator
          className="foundation-banner-status"
          label="EDUCATIONAL SIMULATOR"
          status="ready"
        />
      </Panel>
    </div>
  );
}
