# Qubit Studio

**From Mathematics to Quantum Circuits.**

Qubit Studio is a browser-first learning workspace for connecting quantum
mathematics, states, circuits, and measurement. It includes a classical
state-vector simulator, an interactive Circuit Composer and Quantum Lab, and
learning modules for foundations, Bloch states, entanglement, compilation,
tutorials, and challenges. The simulator is educational software; it does not
execute circuits on quantum hardware.

The simulator supports H, X, Y, Z, CNOT, RX, RY, and RZ for registers of up to
16 qubits. It models ideal gate operations and computational-basis measurement;
it does not model device noise or hardware constraints. State-vector storage
grows exponentially with qubit count, so this is intended for small educational
circuits.

## Requirements

- Node.js `^22.12.0` or `^24.0.0` (the current Vite and Vitest versions require
  modern Node.js).
- npm.

The supported Node range is also declared in `package.json`.

## Run locally

```sh
npm install
npm run dev
```

## Checks

```sh
npm run typecheck
npm run lint
npm run format:check
npm test
npm run build
```

## Architecture and conventions

- [Architecture](./docs/ARCHITECTURE.md)
- [Design system](./docs/DESIGN_SYSTEM.md)
- [Team workflow](./docs/TEAM_WORKFLOW.md)
- [Module contracts](./docs/MODULE_CONTRACTS.md)
- [Shared team contracts](./docs/TEAM_CONTRACTS.md)
- [File ownership](./docs/FILE_OWNERSHIP.md)
- [Integration guide](./docs/INTEGRATION_GUIDE.md)
- [Quantum conventions](./docs/QUANTUM_CONVENTIONS.md)
- [Hackathon demo guide](./docs/DEMO_GUIDE.md)
- [Historical foundation audit (Prompt 01 snapshot)](./docs/FOUNDATION_AUDIT.md)

## Dependency choices

React, TypeScript, and Vite provide the typed browser application and build.
Tailwind CSS v4 is integrated through its Vite plugin; application-wide visual
tokens are CSS custom properties. React Router provides real route navigation.
Lucide React supplies consistent interface icons. Anime.js is included for
future advanced presentation animation; CSS handles simple transitions and
reduced-motion behavior. Shared button, panel, status, text-field, tooltip,
tabs, and dialog primitives are in `src/components/ui/`.

The foundation uses local accessible primitives rather than installing
shadcn/ui: the current shell needs only a small component set and already has
project-specific CSS tokens. The app's small cross-feature quantum-state lifecycle uses React state; a
separate state-management dependency is not needed for it.

Three.js, React Three Fiber, Drei, Recharts, KaTeX, and state-management
libraries remain deferred. The Bloch sphere uses the existing canvas
visualization, and circuit probabilities are rendered from shared simulator
results without introducing charting dependencies.

Development-only sample states, circuits, and measurement data are explicitly
tagged in `src/dev/quantum-fixtures.ts`; the module rejects production imports
and is not a simulator. See
[`TEAM_CONTRACTS.md`](./docs/TEAM_CONTRACTS.md#development-fixtures).
