# Shared team contracts

This document is the coordination point for cross-module data contracts. Their
canonical definitions live in [`src/types/quantum.ts`](../src/types/quantum.ts)
and are re-exported by [`src/types/index.ts`](../src/types/index.ts). The
runtime implementation in `src/engine` validates inputs at simulator and
measurement boundaries; the TypeScript interfaces alone cannot enforce those
invariants.

## Numeric and state conventions

- `ComplexNumber` stores real and imaginary components. Numerical entry points
  validate that both are finite; the type alone cannot enforce this.
- `ComplexMatrix` stores explicit row and column counts and row-major entries.
  Vectors are columns; matrix-vector application is `U * state`.
- `UnitaryMatrix` uses a `2^qubitCount` square matrix. Runtime code must check
  dimensions and unitarity where required.
- `QuantumState` has `qubitCount` qubits and exactly `2^qubitCount`
  amplitudes. Amplitude array index `i` is little-endian computational basis
  index `i`; see [`QUANTUM_CONVENTIONS.md`](./QUANTUM_CONVENTIONS.md). A
  physical state is normalized; simulator and measurement entry points validate
  normalization within their documented numerical tolerance rather than
  silently normalizing malformed input.
- Gate indices are zero-based. Rotation angles are in radians. A CNOT names
  its control and target; they must be different and within the circuit's
  register.
- A `Circuit`'s operations run in array order. The later operation is applied
  on the left when composing the equivalent matrix product.

## Simulator boundary

`SimulationRequest` contains a circuit and an optional initial state. When
omitted, the initial state is the all-zero computational basis state. The
simulator validates that state and circuit against their declared register,
including state dimension, finite amplitudes, normalization, and gate indices.

`QuantumSimulator.simulate` returns a `SimulationResponse` discriminated by
`ok`: success contains a `SimulationResult`; expected input or numerical
failures contain a typed `SimulationError`. `operationIndex` is present when
an error can be attributed to a circuit operation. Implementations must not
silently return a default state or convert unexpected programming errors into
success-shaped results.

On success, `SimulationResult.state` is the final state and `stepStates`
contains one state after each operation, in circuit order. Thus its length
equals the operation count; for an empty circuit the final state is the
validated initial state and `stepStates` is empty.

The shared `StateVectorSimulator` supports H, X, Y, Z, CNOT, RX, RY, and RZ,
uses q0 as the least-significant bit, and supports circuits up to 16 qubits.
Initial states must be normalized within a `1e-8` amplitude-norm tolerance.
Per-operation results are normalized to compensate for floating-point drift.
This is classical state-vector simulation for learning, not quantum hardware
execution.

## Measurement boundary

`MeasurementRequest` specifies a state and a positive integer number of shots.
`MeasurementResult.shotCount` is the number of completed shots. Each `counts`
value is a non-negative integer, counts sum to `shotCount`, and probabilities
use exactly the same displayed basis-string keys and sum to one within
floating-point tolerance. Display strings are `q(n-1)...q0`; use the shared
bit-order functions rather than a local reversal.

## Bloch-sphere boundary

`BlochSphereInput.qubitIndex` is a zero-based qubit index under the shared
little-endian convention. `coordinates` are Cartesian Bloch-vector
coordinates. The spherical angles, when defined, are radians: theta is the
polar angle from +z in `[0, pi]`, and phi is the azimuth `atan2(y, x)` wrapped
to `(-pi, pi]`. A null angle means it is undefined (for example, phi at a
pole); the zero vector has no defined direction and both angles are null.
Multi-qubit coordinates must describe that qubit's reduced state, not one
selected statevector amplitude.

The engine's single-qubit reduced density matrix is formed by tracing out all
other qubits. For a pure global state, reduced-state purity near one indicates
that the selected qubit is separable from the rest; lower purity indicates
entanglement across that partition. A Bloch vector describes only this reduced
state, not the complete multi-qubit state.

## Compiler and global phase

`DecompositionResult.source` is the input unitary. `operations` are the
decomposition in execution order. `equivalentUpToGlobalPhase` states whether
the decomposition matches up to one unit-magnitude global factor;
`globalPhase` contains that factor when calculated and is null when it was not
calculated. Exact matrix equality is not required when equivalence up to
global phase is reported. The factor's orientation must be stated by any
concrete comparison API; the current shared type does not encode orientation.

## Development fixtures

[`src/dev/quantum-fixtures.ts`](../src/dev/quantum-fixtures.ts) contains
explicitly labeled example states, circuits, simulator-shaped output, and
measurement probabilities for UI and contract development. It throws if
imported in a non-development Vite build. Fixtures are not simulator output,
must not be imported by production modules, and the fixture adapter does not
implement `QuantumSimulator`.

## Public module entry points

The `src/modules/*/index.ts` barrels expose the existing module views,
utilities, and shared types. They are the public import boundaries for the
implemented learning features.

| Module            | Public shared types                                           |
| ----------------- | ------------------------------------------------------------- |
| `quantum-lab`     | Circuit, state, simulation request/result/response, simulator |
| `circuit-builder` | Circuit, operations, gates                                    |
| `bloch-sphere`    | Bloch coordinates/input and state                             |
| `foundations`     | Complex number, gate, and state                               |
| `entanglement`    | State and measurement request/result                          |
| `compiler`        | Complex/unitary matrices, decomposition, gates                |
| `tutorials`       | State and simulation result                                   |
| `challenges`      | Circuit, measurement request/result, simulation result        |

Coordinate any shared type or barrel-export change with the repository owner
before implementation. See [`FILE_OWNERSHIP.md`](./FILE_OWNERSHIP.md) and
[`INTEGRATION_GUIDE.md`](./INTEGRATION_GUIDE.md).
