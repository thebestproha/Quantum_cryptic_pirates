# File and module ownership

Ownership keeps parallel work independent. A module owner may make scoped
changes in their paths and tests; shared-contract, application-shell, global
style, dependency, and CI changes require advance coordination with the
repository owner. Do not have separate branches edit the same shared file
without agreeing on a combined change.

## Feature ownership

| Member | Owns                                                                                                                                            | Suggested branch                         |
| ------ | ----------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------- |
| 1      | Quantum engine, complex arithmetic, matrices, gates, statevector simulator, measurement, quantum lab/shared state, and integration coordination | `feature/quantum-core-integration`       |
| 2      | Circuit composer, gate interactions, and circuit execution UI                                                                                   | `feature/circuit-composer`               |
| 3      | Bloch sphere, visualizations, foundations, and entanglement experiences                                                                         | `feature/bloch-foundations-entanglement` |
| 4      | Compiler/decomposition, tutorials, challenges, and cross-module testing                                                                         | `feature/compiler-extras`                |

The branch owner is responsible for a focused PR and its tests. Branch names
identify the initial work area, not exclusive ownership of shared contracts.

## Shared and protected paths

Coordinate changes to these paths in the PR before implementation:

| Paths                                                                                         | Coordination owner                          | Rule                                                                            |
| --------------------------------------------------------------------------------------------- | ------------------------------------------- | ------------------------------------------------------------------------------- |
| `src/types/**`, `src/modules/*/index.ts`                                                      | Repository owner and affected module owners | Agree on contract shape, invariants, and compatibility before editing.          |
| `src/engine/index.ts`, `src/engine/bit-order.ts`, `docs/QUANTUM_CONVENTIONS.md`               | Member 1 and affected owners                | Preserve one little-endian implementation and its tests.                        |
| `src/app/**`, `src/components/layout/**`, `src/components/ui/**`, `src/styles/**`             | Member 1 and affected UI owners             | Coordinate routes, shared shell, component APIs, and global tokens.             |
| `package.json`, `package-lock.json`, TypeScript/Vite/ESLint/Prettier config                   | Repository owner                            | Propose dependency/tool changes in a PR; update the lockfile with the manifest. |
| `.github/**`, `docs/TEAM_CONTRACTS.md`, `docs/FILE_OWNERSHIP.md`, `docs/INTEGRATION_GUIDE.md` | Repository owner                            | Keep review, automation, ownership, and interfaces consistent.                  |

Feature source and its tests should remain in the feature owner's module
directory. The engine is presentation-independent and must not import React,
the app, or feature modules. Features depend on shared types and the engine's
public API, not another feature's internal files.

## Current implementation boundary

The eight module entry points expose the implemented learning features and
their shared contracts. They use the single state-vector simulator through
`src/engine`; the engine remains independent of React, app code, and feature
modules. Gate Laboratory reuses Foundations' `GateExplorer` rather than
maintaining a duplicate gate implementation. See
[`ARCHITECTURE.md`](./ARCHITECTURE.md) for the current tree and
[`TEAM_CONTRACTS.md`](./TEAM_CONTRACTS.md) for interface invariants and
simulator limitations.
