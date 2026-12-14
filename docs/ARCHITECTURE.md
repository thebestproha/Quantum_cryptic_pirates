# Architecture

Qubit Studio is a browser-first React and TypeScript application. The quantum
engine is a pure TypeScript layer: it must not import React, browser UI code, or
visualization libraries. UI modules consume engine results and never reproduce
quantum calculations.

## Runtime flow

1. A user action creates or updates a typed circuit in the application state.
2. The simulator evaluates that circuit using the conventions in
   [QUANTUM_CONVENTIONS.md](./QUANTUM_CONVENTIONS.md).
3. A simulation result becomes the single source of truth for state, amplitudes,
   probabilities, and later visualization inputs.
4. The Bloch sphere, circuit view, and measurement view render that result.
5. Anime.js and CSS may animate transitions to calculated values; animation must
   never calculate or change a quantum result.

## Dependency direction

```text
app and shared UI
  -> feature modules
      -> engine public API and shared types
          -> complex, matrix, gates, statevector, simulator, measurement, bloch
```

The engine may depend on its own lower-level engine modules and shared types.
Feature modules may depend on the engine's public API. The engine may not depend
on feature modules, React, or presentation code. Shared types must not import
feature implementations. Avoid cycles; expose stable APIs from module entry
points rather than reaching into another module's internals.

## Target structure

```text
src/
  app/                 App routes, shell, error boundary, page composition
  components/
    common/            Cross-feature presentation primitives
    layout/            Shared shell and navigation
    ui/                Reusable design-system primitives
  modules/
    foundations/       Quantum concepts and guided explanations
    bloch-sphere/      Bloch-coordinate rendering and interaction
    gate-lab/          Single-gate experiments
    circuit-builder/   Circuit editing and execution controls
    simulator/         Simulation-facing UI, not simulation mathematics
    entanglement/      Multi-qubit learning experiences
    compiler/          Unitary decomposition experience
    challenges/        Practice activities
  engine/
    complex/ matrix/ gates/ statevector/
    simulator/ measurement/ bloch/ decomposition/
    index.ts           Stable public engine entry point
    bit-order.ts       Canonical indexing and bitstring utilities
  store/               Shared UI state and simulation-result lifecycle
  hooks/               Reusable React hooks
  types/               Cross-module contracts and public type entry point
  constants/ utils/    Shared non-domain utilities
  styles/              Global CSS and design tokens
tests/
  engine/              Mathematical and convention tests
  integration/         Cross-module and user-flow tests
docs/
```

The current tree includes the app shell, rendering error boundary, reusable UI
primitives, shared contracts, and the canonical bit-order utility exported from
`src/engine/index.ts`. Feature modules and quantum calculation layers beyond
bit-order utilities should be added when their first implementation is ready;
empty folders are intentionally not committed.

## State ownership

The future simulator owns calculated quantum state. The application store may
own the selected circuit, user preferences, and the latest immutable simulation
result. Visualizations derive their inputs from that result and must not keep
independent quantum state. Animation state is presentation-only.
