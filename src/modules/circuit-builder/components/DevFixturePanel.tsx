import { FlaskConical } from "lucide-react";
import { useState } from "react";
import { Button, StatusIndicator } from "../../../components/ui";
import { formatBasisBitstring } from "../../../engine";
import type { Circuit, SimulationResponse } from "../../../types";
import {
  loadQuantumFixtures,
  type QuantumFixturesModule,
} from "../dev/load-dev-fixtures";

export interface DevFixturePanelProps {
  readonly currentCircuit: Circuit;
  readonly onLoadFixtureCircuit: (circuit: Circuit, label: string) => void;
}

export function DevFixturePanel({
  currentCircuit,
  onLoadFixtureCircuit,
}: DevFixturePanelProps) {
  const [cannedOutput, setCannedOutput] = useState<{
    readonly label: string;
    readonly response: SimulationResponse;
  } | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  async function withFixtures(handler: (fixtures: QuantumFixturesModule) => void) {
    setIsLoading(true);
    setLoadError(null);
    try {
      const fixtures = await loadQuantumFixtures();
      if (!fixtures) {
        setLoadError("Development fixtures are unavailable outside DEV mode.");
        return;
      }
      handler(fixtures);
    } catch (error) {
      setLoadError(
        error instanceof Error ? error.message : "Failed to load dev fixtures.",
      );
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <section aria-labelledby="cb-dev-fixture-heading" className="cb-dev-panel">
      <div className="cb-dev-header">
        <div className="cb-dev-title-row">
          <FlaskConical aria-hidden="true" size={15} />
          <h3 className="cb-section-label" id="cb-dev-fixture-heading">
            Dev Fixture Preview
          </h3>
          <span className="cb-dev-badge">DEVELOPMENT FIXTURE — NOT SIMULATED</span>
        </div>
        <p className="cb-inspector-meta">
          Loads static sample circuits and canned responses from{" "}
          <code>src/dev/quantum-fixtures.ts</code> in dev mode only. These are not
          calculated from your circuit.
        </p>
      </div>

      <div className="cb-dev-actions">
        <Button
          disabled={isLoading}
          onClick={() =>
            void withFixtures((fixtures) => {
              onLoadFixtureCircuit(
                fixtures.exampleOneQubitCircuit.value,
                fixtures.exampleOneQubitCircuit.label,
              );
            })
          }
          size="small"
          variant="secondary"
        >
          Load 1-qubit H fixture
        </Button>
        <Button
          disabled={isLoading}
          onClick={() =>
            void withFixtures((fixtures) => {
              onLoadFixtureCircuit(
                fixtures.exampleTwoQubitCircuit.value,
                fixtures.exampleTwoQubitCircuit.label,
              );
            })
          }
          size="small"
          variant="secondary"
        >
          Load 2-qubit Bell fixture
        </Button>
        <Button
          disabled={isLoading}
          onClick={() =>
            void withFixtures((fixtures) => {
              const result = fixtures.fixtureSimulatorAdapter.simulate({
                circuit: currentCircuit,
              });
              setCannedOutput({
                label: result.label,
                response: result.value,
              });
            })
          }
          size="small"
          variant="ghost"
        >
          Preview canned fixture output
        </Button>
      </div>

      {loadError && (
        <p className="ui-field-description is-error" role="alert">
          {loadError}
        </p>
      )}

      {cannedOutput && (
        <div className="cb-dev-output">
          <div className="cb-execution-result-header">
            <StatusIndicator
              label="DEVELOPMENT FIXTURE — NOT SIMULATED"
              status="in-progress"
            />
            <span className="cb-inspector-meta">{cannedOutput.label}</span>
          </div>
          {cannedOutput.response.ok && (
            <ul aria-label="Canned fixture amplitudes" className="cb-amplitude-list">
              {cannedOutput.response.result.state.amplitudes.map((amp, index) => {
                const state = cannedOutput.response.ok
                  ? cannedOutput.response.result.state
                  : null;
                const bitstring = formatBasisBitstring(
                  index,
                  state ? state.qubitCount : 1,
                );
                const imagSign = amp.imaginary < 0 ? "-" : "+";
                return (
                  <li className="cb-amplitude-item" key={bitstring}>
                    <code className="cb-basis-ket">|{bitstring}&gt;</code>
                    <code className="cb-amplitude-value">
                      {amp.real.toFixed(4)} {imagSign}{" "}
                      {Math.abs(amp.imaginary).toFixed(4)}i
                    </code>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}
