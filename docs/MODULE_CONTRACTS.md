# Module contracts

Shared public TypeScript interfaces are defined once in
[`src/types/quantum.ts`](../src/types/quantum.ts) and re-exported from
[`src/types/index.ts`](../src/types/index.ts). They are data-only and import no
React or implementation code. Import shared contracts from `src/types`; use a
module's `src/modules/<name>` barrel for module-specific shared type imports.

## Canonical shared types

The shared contracts include `ComplexNumber`, `QuantumState`, `ComplexMatrix`,
the `QuantumGate` variants, `Circuit` / `CircuitOperation`,
`SimulationRequest` / `SimulationResponse` / `SimulationResult` and typed
errors, `MeasurementRequest` / `MeasurementResult`, `BlochCoordinates` /
`BlochSphereInput`, `UnitaryMatrix`, and `DecompositionResult`. There are no
duplicate module-local definitions.

The full simulator boundary, input/output invariants, units, and fixture
limitations are specified in [`TEAM_CONTRACTS.md`](./TEAM_CONTRACTS.md).
Project-wide indexing, tensor ordering, display, execution, Bloch, and global
phase conventions are specified in
[`QUANTUM_CONVENTIONS.md`](./QUANTUM_CONVENTIONS.md).

## Current implementation

`src/engine/index.ts` exposes little-endian helpers and the shared classical
state-vector simulator. The simulator supports H, X, Y, Z, CNOT, RX, RY, and RZ
gates, plus measurement sampling, reduced density matrices, and Bloch inputs.
It validates circuit structure, gate indices, state dimensions, and state
normalization. Its maximum register size is 16 qubits; larger simulations are
not supported.

Module barrels expose their existing views and shared contracts. The app shell
owns route registration and the small shared state lifecycle. Feature modules
consume the engine public API; the engine must not import React, app code, or a
feature module. Visualizations derive their quantum values from engine output,
and development fixtures are not a substitute for simulation.

The Compiler module performs single-qubit unitary decomposition and
verification. Its emitted gate sequence can be run by the shared simulator;
the simulator does not duplicate compiler matrix decomposition.

## Module ownership and public contract entry points

| Module          | Feature responsibility                                | Current public contract entry point |
| --------------- | ----------------------------------------------------- | ----------------------------------- |
| Quantum lab     | Engine integration, simulation request/result display | `src/modules/quantum-lab`           |
| Circuit builder | Circuit editing, gates, execution controls            | `src/modules/circuit-builder`       |
| Bloch sphere    | Reduced-state visualization                           | `src/modules/bloch-sphere`          |
| Foundations     | Guided quantum concepts                               | `src/modules/foundations`           |
| Entanglement    | Multi-qubit learning experiences                      | `src/modules/entanglement`          |
| Compiler        | Unitary decomposition and verification                | `src/modules/compiler`              |
| Tutorials       | Guided activities                                     | `src/modules/tutorials`             |
| Challenges      | Practice activities                                   | `src/modules/challenges`            |

Team ownership and protected paths are in
[`FILE_OWNERSHIP.md`](./FILE_OWNERSHIP.md). For branches, review, and
integration, see [`INTEGRATION_GUIDE.md`](./INTEGRATION_GUIDE.md).
