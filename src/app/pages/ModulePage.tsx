import { ArrowLeft, ArrowUpRight, Construction } from "lucide-react";
import { Link } from "react-router-dom";
import { ButtonLink } from "../../components/ui/ButtonLink";
import { Panel } from "../../components/ui/Panel";
import type { NavigationItem } from "../navigation";

interface ModulePageProps {
  readonly item: NavigationItem;
}

export function ModulePage({ item }: ModulePageProps) {
  const Icon = item.icon;

  return (
    <div className="page-content module-page">
      <Link className="back-link" to="/overview">
        <ArrowLeft aria-hidden="true" size={15} />
        Workspace overview
      </Link>
      <div className="module-page-heading">
        <div className="module-page-icon">
          <Icon aria-hidden="true" size={22} strokeWidth={1.6} />
        </div>
        <div>
          <p className="section-kicker">QUANTUM LEARNING MODULE</p>
          <h1>{item.label}</h1>
          <p className="module-page-description">{item.description}</p>
        </div>
      </div>

      <Panel aria-labelledby="module-status-title" className="module-status">
        <div className="module-status-symbol">
          <Construction aria-hidden="true" size={20} />
        </div>
        <div className="module-status-copy">
          <p className="section-kicker">FOUNDATION READY · MODULE IN PROGRESS</p>
          <h2 id="module-status-title">This workspace is ready to build on.</h2>
          <p>
            This module has its navigation and shared interface contract. Its
            interactive quantum behavior has not been implemented yet; no simulated
            results are being shown.
          </p>
          <ButtonLink size="small" to="/overview" variant="secondary">
            Return to the workspace
            <ArrowUpRight aria-hidden="true" size={15} />
          </ButtonLink>
        </div>
      </Panel>
    </div>
  );
}
