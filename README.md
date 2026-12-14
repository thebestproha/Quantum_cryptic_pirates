# Qubit Studio

**From Mathematics to Quantum Circuits.**

Qubit Studio is a browser-first learning workspace for connecting quantum
mathematics, states, circuits, and measurement. This repository currently
contains the application foundation, shared contracts, and tested
little-endian indexing utilities. The quantum simulator and interactive
visualizations are not implemented yet; the UI labels this status explicitly.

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
- [Quantum conventions](./docs/QUANTUM_CONVENTIONS.md)
- [Foundation audit checklist](./docs/FOUNDATION_AUDIT.md)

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
project-specific CSS tokens. A shared state-management package is also deferred
until there is cross-feature application state to manage.

Three.js, React Three Fiber, Drei, Recharts, KaTeX, and state-management
libraries are intentionally deferred until their feature modules need them.
This keeps the foundation smaller and avoids presenting unimplemented
visualizations as working product features.
