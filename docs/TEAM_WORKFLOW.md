# Team workflow

## Ownership

| Teammate | Primary ownership                                                          | Suggested branch          |
| -------- | -------------------------------------------------------------------------- | ------------------------- |
| 1        | Complex arithmetic, matrices, gates, statevectors, simulation, measurement | `feature/quantum-engine`  |
| 2        | Design tokens, application shell, shared UI, Bloch sphere, visualizations  | `feature/design-system`   |
| 3        | Circuit model interactions, composer, execution interface                  | `feature/circuit-builder` |
| 4        | Decomposition/compiler, integration, and cross-module testing              | `feature/compiler`        |

Use `feature/bloch-sphere` when the Bloch explorer is developed as a separate
deliverable rather than under Member 2's integrated design-system branch.

These are ownership boundaries, not silos. Agree on shared contract changes
before editing them. Do not have two people independently edit the same
contracts, root configuration, navigation, or design-token files.

## GitHub workflow

1. Keep `main` as the stable integration branch.
2. Create a focused feature branch from current `main`.
3. Keep changes scoped to the owning module and its tests.
4. Open a pull request; request review from a teammate who owns a dependent
   module.
5. Resolve feedback and confirm checks before merging.
6. Never force-push shared branches or commit credentials, `node_modules`, or
   build output.

## Integration and conflict prevention

- Fetch the latest `main` before creating a feature branch; keep a feature
  branch focused on one ownership area.
- Agree on changes to `src/types/quantum.ts`, `src/engine/index.ts`,
  `src/app/navigation.ts`, and global design tokens before parallel edits.
- Keep each module's implementation and tests inside its owned paths. Export
  deliberate public entry points instead of importing another module's
  internals.
- Rebase or merge updated `main` into a feature branch using the team's agreed
  workflow; resolve conflicts locally and run the complete checks before
  opening or updating its PR.
- Integrate feature PRs through review. Do not have a feature worker push to
  `main` or merge another contributor's branch.
- Use the PR checklist in `.github/pull_request_template.md` to document scope,
  ownership, quantum conventions, and validation.

## Local quality checks

```sh
npm install
npm run dev
npm run typecheck
npm run lint
npm run format:check
npm test
npm run build
```

Run focused tests while iterating, then run all checks before requesting review.
The PR template lists the checks and asks contributors to verify module
ownership and quantum conventions.

## Shared files

- `src/types/quantum.ts`: cross-module contracts; coordinate every edit.
- `src/types/index.ts`: shared-contract public entry point; coordinate export
  changes with contract owners.
- `src/engine/bit-order.ts` and `docs/QUANTUM_CONVENTIONS.md`: shared index and
  bitstring semantics; do not introduce module-local alternatives.
- `src/styles/index.css`: global tokens and responsive primitives; coordinate
  global token or breakpoint changes.
- `src/app/navigation.ts` and `src/app/App.tsx`: routes and shell integration;
  coordinate feature route additions.
- Root package, TypeScript, Vite, ESLint, and Prettier configuration: coordinate
  tooling changes.
