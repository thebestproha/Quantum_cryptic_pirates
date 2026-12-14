# Quantum conventions

These rules are project-wide. The shared implementation is
`src/engine/bit-order.ts`; the tests in `src/engine/bit-order.test.ts` are
executable examples. A module must not reverse or reinterpret bit order without
using an explicitly named conversion at its presentation boundary.

## Qubit indexing and computational basis

- Qubit indices are zero-based.
- Qubit 0 is the least-significant bit (LSB).
- For bits `q0` through `q(n-1)`, the computational basis index is:

  ```text
  index = q0 * 2^0 + q1 * 2^1 + ... + q(n-1) * 2^(n-1)
  ```

- `basisIndexFromBits([q0, q1, ...])` accepts bits in qubit-index order.
- `bitsFromBasisIndex(index, n)` returns bits in the same `[q0, q1, ...]`
  order.
- `applyCnotToBasisIndex(index, control, target, n)` takes control and target
  as the same zero-based qubit indices and flips the target exactly when the
  control bit is one. Control and target must differ.

For example, bits `[1, 0]` mean `q0=1, q1=0`, basis index `1`, and displayed
label `|01>`.

## Tensor products

For register bits written `q0, q1, ...`, statevector amplitudes use basis index
weights from q0 upward. The corresponding ket is ordered with the highest
qubit on the left:

```text
|q(n-1)> ⊗ ... ⊗ |q1> ⊗ |q0>
```

For two qubits this is `|q1> ⊗ |q0>`. The first tensor factor is not a different
qubit-index convention; its bit contributes the larger basis-index weight.

## Displayed basis states and measurement strings

Human-readable basis labels and measurement outcomes display the most
significant qubit on the left and q0 on the right:

```text
display bits = q(n-1) ... q1 q0
```

Thus a two-qubit basis index of `1` is displayed `|01>` and its measurement
bitstring is `"01"`. `formatBasisBitstring` and
`formatMeasurementBitstring` are the canonical conversion functions. A
visualization may label individual wires by qubit index, but must not silently
reverse the state or outcome string.

## Matrices, gates, and execution

- Complex numbers are represented as `{ real, imaginary }`.
- Vectors are column vectors.
- Matrices are stored as row arrays (`entries[row][column]`).
- Applying a gate to a state means left multiplication: `state' = U * state`.
- Circuit operations execute in listed order. If a sequence is expressed as one
  matrix product, the later operation appears farther left.
- Rotation-gate parameters `angleRadians` are measured in radians.
- A controlled gate names control and target explicitly; CNOT control is not
  inferred from visual wire position.

## Measurement and Bloch coordinates

- Measurement probability for a basis outcome is the squared magnitude of its
  amplitude.
- Measurement outcomes use the display string order above; probabilities and
  counts must refer to the same strings.
- Bloch coordinates use `|psi> = alpha|0> + beta|1>`:

  ```text
  x = 2 Re(conjugate(alpha) * beta)
  y = 2 Im(conjugate(alpha) * beta)
  z = |alpha|^2 - |beta|^2
  ```

- Multi-qubit Bloch views describe a reduced single-qubit state, not an
  arbitrarily selected amplitude. The reduction must be computed by the engine.
- `BlochCoordinates` are Cartesian coordinates. When spherical values are
  supplied, theta is the polar angle from +z in `[0, pi]`, and phi is
  `atan2(y, x)` wrapped to `(-pi, pi]`; both are in radians. An undefined angle
  is `null` (phi at a pole, and both angles for the zero vector).

## Global phase and decomposition

Two pure states or unitaries that differ only by a unit-magnitude global phase
are physically equivalent. Exact element-by-element equality is not the
equivalence criterion for compiler verification. A decomposition reports
whether equivalence is up to global phase and retains the unit-magnitude
complex factor when calculated. A concrete comparison API must specify whether
its reported factor maps the source to the decomposition or the decomposition
to the source; the current shared type does not encode that orientation.

## Tests and enforcement

The indexing utility rejects invalid bit values, register sizes, and qubit
indices. Tests cover two-qubit and multi-qubit round trips, display ordering,
measurement ordering, and CNOT control/target behavior. New engine and feature
tests must use these helpers for any basis-state conversion.
