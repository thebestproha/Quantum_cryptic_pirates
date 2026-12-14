# Module contracts

Shared public TypeScript interfaces are defined once in `src/types/quantum.ts`
and re-exported from `src/types/index.ts`. They are intentionally data-only and
do not import React or implementation code. Cross-module code should import
contracts from the `src/types` public entry point.

## Public contracts

- `ComplexNumber`: real and imaginary components.
- `QuantumState`: qubit count and amplitudes in canonical basis-index order.
- `QuantumGate`: H, X, Y, Z, CNOT, Rx, Ry, or Rz with explicit qubit indices.
- `Circuit` / `CircuitOperation`: ordered operations over a declared register.
- `SimulationResult`: calculated state and per-step states.
- `MeasurementResult`: shot count, outcome counts, and probabilities.
- `BlochCoordinates`: x, y, and z coordinates.
- `UnitaryMatrix`: row-major entries and qubit count.
- `DecompositionResult`: source unitary, operations, and global-phase-aware
  equivalence information.

`src/engine/index.ts` is the engine's public entry point.
`src/engine/bit-order.ts` is the canonical shared utility for index conversion,
display conversion, and basis-state CNOT behavior. Feature code must import
these shared functions rather than reimplementing bit shifts or reversing
strings independently.

## Contract invariants

- `QuantumState.amplitudes` has length `2 ** qubitCount`; element `i` is the
  amplitude for little-endian basis index `i`.
- Gate qubit indices are zero-based. CNOT control and target are distinct.
- `Circuit.operations` are applied in array order.
- A `UnitaryMatrix` has `2 ** qubitCount` rows and columns in the documented
  row-major, column-vector convention.
- Measurement counts use display-order bitstring keys and sum to `shotCount`;
  probabilities use the same keys and sum to one (within numeric tolerance).
- `DecompositionResult.equivalentUpToGlobalPhase` describes equivalence, not
  exact matrix equality; `globalPhase` is null only when it was not calculated.

These are contracts for implementations and tests; current interfaces describe
the data shapes but do not validate or calculate these invariants.

## Ownership, exports, and allowed imports

| Module                 | Owns                                                | Intended public exports                                         | May import                                 |
| ---------------------- | --------------------------------------------------- | --------------------------------------------------------------- | ------------------------------------------ |
| `engine/complex`       | Complex arithmetic                                  | Add, multiply, conjugate, and magnitude functions               | Shared types                               |
| `engine/matrix`        | Matrix operations and validation                    | Matrix multiplication and matrix-vector operations              | Complex utilities, shared types            |
| `engine/gates`         | Gate matrices and gate application primitives       | Gate matrices and indexed gate application                      | Matrix, complex, bit-order, shared types   |
| `engine/statevector`   | State initialization, normalization, basis indexing | State constructors and validated state operations               | Complex, gates, bit-order, shared types    |
| `engine/simulator`     | Ordered circuit execution and step results          | Circuit simulation returning `SimulationResult`                 | Engine public APIs, shared types           |
| `engine/measurement`   | Outcome probabilities and sampling                  | Probability calculation and measurement sampling                | Statevector, bit-order, shared types       |
| `engine/bloch`         | Single-qubit Bloch coordinates/reduced states       | Reduced-state and Bloch-coordinate calculation                  | Statevector, matrix, shared types          |
| `engine/decomposition` | Unitary synthesis and equivalence                   | Decomposition and global-phase-aware equivalence verification   | Gates, matrix, complex, shared types       |
| `modules/*`            | Feature experience and user interaction             | Feature page/components through a deliberate module entry point | Engine public API, shared types, common UI |
| `app` / `components`   | Routes, shell, design-system presentation           | Application shell and shared UI primitives                      | Feature public APIs and shared UI          |

The “intended public exports” describe the future API shape and are not claims
that these calculation modules already exist. The current engine public entry
point exposes the bit-order helpers only.

The engine must never import React, the app, or a feature module. A feature must
not calculate its own quantum results. Avoid importing another module's
internal files; add a deliberate public entry point when cross-module reuse is
needed. These contracts are boundaries for future work, not claims that those
modules are already implemented.
