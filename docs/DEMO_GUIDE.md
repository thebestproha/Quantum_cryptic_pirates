# Hackathon demo guide

## Project introduction

Qubit Studio is a browser-based quantum learning workspace. It connects
quantum-state notation, circuit operations, simulation results, and
visualization in one application.

## Problem it addresses

Quantum concepts are easier to learn when the math, gates, state changes, and
measurement outcomes can be explored together. Qubit Studio gives learners an
interactive way to follow those connections without requiring access to
quantum hardware.

## Main features

- **Quantum Lab and Circuit Composer:** build circuits, edit operations, run
  the shared simulator, and inspect amplitudes and measurement probabilities.
- **Foundations and Gate Laboratory:** explore basis states, superposition,
  phase, and supported gate operations.
- **Entanglement Lab and Bloch Sphere:** inspect multi-qubit correlations,
  reduced single-qubit states, and their Bloch representation.
- **Quantum Compiler:** decompose and numerically verify a single-qubit
  unitary, then execute the emitted gate sequence in the shared simulator.
- **Tutorials and Challenges:** tutorials explain concepts and evaluate lesson
  exercises against expected answers; worked tutorial circuits use the shared
  simulator. Circuit challenges use the shared simulator to verify submitted
  circuits.

## Recommended 7-minute demo

1. **Introduction — 30 seconds.** Explain that the app connects the math,
   circuit, state, and measurement views, and clarify that it is a classical
   educational simulator.
2. **Foundations — 1 minute.** Show `|0⟩`, apply H, and connect equal
   amplitudes to 50/50 computational-basis probabilities.
3. **Quantum Lab — 2 minutes.** Build a Bell circuit with H(q0) followed by
   CNOT(control=q0, target=q1). Run it and show the `|00⟩`/`|11⟩` outcomes.
4. **Entanglement and Bloch Sphere — 1 minute.** Explain that the Bell pair's
   joint outcomes are correlated, while either single-qubit reduced state is
   maximally mixed and therefore has a zero-length Bloch vector.
5. **Compiler — 1.5 minutes.** Compile a single-qubit unitary, review the
   ZYZ rotations and phase-aligned numerical verification, then run its
   emitted circuit through the shared simulator.
6. **Tutorials or Challenges — 1 minute.** Complete a short reasoning or
   circuit exercise and show its verification feedback.

## Quantum concepts demonstrated

- Complex probability amplitudes and Born-rule probabilities.
- Superposition, relative phase, and interference.
- Circuit execution order and gate transformations.
- Measurement sampling and little-endian qubit indexing (`q0` is the
  least-significant, rightmost bit).
- Bell-state entanglement, correlations, reduced density matrices, and Bloch
  vectors.
- Single-qubit unitary decomposition and equivalence up to global phase.

## What is technically interesting

The application routes its interactive modules through one shared
state-vector simulator rather than giving each page a separate simulation
implementation. The same results feed circuit output, probabilities, and
reduced-state visualizations. The compiler checks its emitted gate sequence
numerically, including equivalence up to global phase, and that sequence can
then be run through the shared engine. Tests cover the simulator's gates,
measurement, bit ordering, Bell states, and compiler reconstruction.

## Honest limitations

- This is classical, ideal state-vector simulation; it does not submit work to
  quantum hardware and does not model hardware noise or decoherence.
- The simulator supports H, X, Y, Z, CNOT, RX, RY, and RZ, and is capped at
  16 qubits. State-vector storage grows exponentially, so the cap is not a
  promise of practical performance at the maximum size.
- The compiler handles single-qubit unitary decomposition. Its numerical
  verification is not a proof of hardware behavior.
- Measurement shots are samples; finite-shot frequencies can differ from the
  exact probabilities.

## Likely judge questions

**Does this run on a real quantum computer?**

No. The application uses a classical state-vector simulator in the browser.
It is for learning and does not claim quantum-hardware execution.

**How many qubits can it simulate?**

The simulator validates registers up to 16 qubits. Since a state vector has
`2^n` amplitudes, computation and memory grow exponentially; practical
interactive circuits should be much smaller.

**Why does the Bloch vector disappear for one qubit of a Bell pair?**

The Bloch view shows that qubit's reduced state, not the full two-qubit state.
For a Bell pair the individual qubit is maximally mixed, so its Bloch vector is
zero, even though the pair has strong joint correlations.

**What does the compiler verify?**

It decomposes a 2×2 unitary into single-qubit rotations and compares the
reconstructed matrix numerically, allowing for global phase. It does not
compile for a specific hardware device.

**Are measurement probabilities the same as sampled counts?**

No. Probabilities are calculated from squared amplitude magnitudes. Counts
come from a finite number of samples and can fluctuate around the calculated
probabilities.

For the indexing and gate conventions, see
[`QUANTUM_CONVENTIONS.md`](./QUANTUM_CONVENTIONS.md). For simulator contracts
and limits, see [`TEAM_CONTRACTS.md`](./TEAM_CONTRACTS.md).
