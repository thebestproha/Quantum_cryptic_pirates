# Architecture

Qubit Studio is a browser-first React and TypeScript application built with
Vite. The app shell routes to the existing learning modules and uses a shared
classical state-vector simulator for circuit execution, measurement sampling,
single-qubit Bloch reductions, and reduced density matrices. This is
educational simulation software, not quantum hardware execution.

## Current runtime

`src/main.tsx` starts the React application. Navigation includes Overview,
Quantum Lab, Circuit Composer, Foundations, Bloch Sphere, Gate Lab,
Entanglement, Compiler, Tutorials, and Challenges. Routes use the existing
module views rather than the retired construction placeholder. Shared
contracts live in `src/types/quantum.ts`; the state-vector implementation and
little-endian helpers are exposed through `src/engine/index.ts`.

The simulator supports H, X, Y, Z, CNOT, RX, RY, and RZ gates, validates
circuits and normalized initial states, records a state after each operation,
and samples computational-basis outcomes. The engine also calculates
single-qubit reductions for Bloch visualizations and density-matrix lessons.
The compiler independently checks unitary decompositions; its emitted gates
can also be executed with the shared simulator. The simulator is limited to 16
qubits; state-vector storage grows exponentially, so it is designed for small
educational circuits rather than large-scale simulation.

The explicitly labeled samples in `src/dev/quantum-fixtures.ts` are available
only in Vite development mode. They are test/development examples, not runtime
simulation output, and are not part of the production UI.

## Intended dependency direction

```text
app and shared UI
  -> feature modules
      -> engine public API and shared types
          -> pure TypeScript calculation modules
```

The engine may depend on its own lower-level modules and shared types. Feature
modules may depend on the engine's public API. The engine must not depend on
feature modules, React, or presentation code. Shared types must not import
feature implementations. Avoid cycles; expose stable APIs from module entry
points rather than reaching into another module's internals.

## Current source organization

```text
src/
  app/                 App routes, shell, error boundary, navigation
  components/          Shared layout and reusable UI primitives
  dev/                 Development-only fixtures and fixture tests
  engine/              Canonical little-endian helpers and public barrel
  modules/
    quantum-lab/       Integrated circuit workspace and result views
    circuit-builder/   Interactive circuit editing and execution controls
    bloch-sphere/      Reduced-state visualization
    foundations/       Guided concepts and gate exploration
    entanglement/      Multi-qubit and reduced-state experiments
    compiler/          Single-qubit unitary decomposition and verification
    tutorials/         Guided curriculum and worked examples
    challenges/        Practice and circuit verification
  styles/              Global CSS and design tokens
  types/               Cross-module contracts and public type entry point
```

Gate Laboratory reuses the existing `GateExplorer` from Foundations; it does
not add a duplicate module or gate implementation. Generic matrix and
decomposition logic remains in the Compiler module rather than being
duplicated in the simulator.

## Intended calculation and state flow

User actions update a typed circuit or request; the pure TypeScript engine
calculates a result using
[`QUANTUM_CONVENTIONS.md`](./QUANTUM_CONVENTIONS.md). That immutable result
is the source for state, amplitudes, probabilities, and visualization
inputs. Views must not reproduce quantum calculations or maintain competing
quantum state. CSS and Anime.js may animate transitions to already-calculated
values; animation must never calculate or change a quantum result.

## State ownership

The simulator owns calculated quantum state. The app currently retains the
latest state emitted by the Circuit Composer or Compiler so the Bloch Sphere
route can visualize the same state. Foundations, Entanglement, Tutorials, and
Challenges call the same simulator for their own selected lesson or task.
Visualizations derive inputs from those results; animation state remains
presentation-only. The small shared state lifecycle is handled by React rather
than an additional state-management package.

See [`TEAM_CONTRACTS.md`](./TEAM_CONTRACTS.md) for shared interface invariants
and [`FILE_OWNERSHIP.md`](./FILE_OWNERSHIP.md) for change ownership.
