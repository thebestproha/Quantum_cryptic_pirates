import type { QuantumState } from "../../types";
import type { QuantumChallenge } from "./types";

const ZERO = { real: 0, imaginary: 0 } as const;
const ONE = { real: 1, imaginary: 0 } as const;
const INV_SQRT2 = Math.SQRT1_2;
const PLUS_AMP = { real: INV_SQRT2, imaginary: 0 } as const;
const MINUS_AMP = { real: -INV_SQRT2, imaginary: 0 } as const;

const STATE_ZERO_1Q: QuantumState = {
  qubitCount: 1,
  amplitudes: [ONE, ZERO],
};

const STATE_ONE_1Q: QuantumState = {
  qubitCount: 1,
  amplitudes: [ZERO, ONE],
};

const STATE_MINUS_1Q: QuantumState = {
  qubitCount: 1,
  amplitudes: [PLUS_AMP, MINUS_AMP],
};

// Little-endian index 1 -> q0=1, q1=0 -> displayed ket |01>
const STATE_KET_01_2Q: QuantumState = {
  qubitCount: 2,
  amplitudes: [ZERO, ONE, ZERO, ZERO],
};

// |Phi+> = (|00> + |11>) / sqrt(2) -> indices 0 and 3
const STATE_BELL_PHI_PLUS: QuantumState = {
  qubitCount: 2,
  amplitudes: [PLUS_AMP, ZERO, ZERO, PLUS_AMP],
};

// |Psi+> = (|01> + |10>) / sqrt(2) -> indices 1 and 2
const STATE_BELL_PSI_PLUS: QuantumState = {
  qubitCount: 2,
  amplitudes: [ZERO, PLUS_AMP, PLUS_AMP, ZERO],
};

export const CHALLENGE_CATALOG: readonly QuantumChallenge[] = [
  {
    kind: "reasoning",
    id: "predict-hz-h-outcome",
    category: "predict-outcome",
    title: "Predict Interference: H → Z → H",
    difficulty: "beginner",
    prompt:
      "Starting from |0>, you apply H, then Z, then H on qubit 0. What computational basis outcome is measured?",
    contextLines: [
      "Initial state: |0> = [1, 0]^T",
      "Circuit execution order: H(q0) -> Z(q0) -> H(q0)",
    ],
    referenceCircuit: {
      qubitCount: 1,
      operations: [
        { gate: { type: "H", qubit: 0 } },
        { gate: { type: "Z", qubit: 0 } },
        { gate: { type: "H", qubit: 0 } },
      ],
    },
    options: [
      { id: "a", label: "|1> with 100% probability (outcome '1')" },
      { id: "b", label: "|0> with 100% probability (outcome '0')" },
      { id: "c", label: "50% '0' and 50% '1'" },
      { id: "d", label: "|-> with 50% '0' and 50% '1'" },
    ],
    correctOptionId: "a",
    hint: "Track |0> -> |+> after the first H, then see what Z does to |+>.",
    explanation:
      "H maps |0> to |+>, Z flips |+> to |->, and the second H maps |-> to |1>. Thus HZH = X.",
  },
  {
    kind: "reasoning",
    id: "predict-cnot-little-endian",
    category: "predict-outcome",
    title: "Predict 2-Qubit Little-Endian Outcome",
    difficulty: "beginner",
    prompt:
      "On a 2-qubit register initially in |00>, you apply X(q0) followed by CNOT(control=q0, target=q1). What is the displayed ket and measurement string?",
    contextLines: [
      "Qubit 0 is the least-significant bit (rightmost in |q1 q0>).",
      "Operations: X(q0), then CNOT(control=q0, target=q1).",
    ],
    referenceCircuit: {
      qubitCount: 2,
      operations: [
        { gate: { type: "X", qubit: 0 } },
        { gate: { type: "CNOT", controlQubit: 0, targetQubit: 1 } },
      ],
    },
    options: [
      { id: "a", label: "|11> (measurement string '11')" },
      { id: "b", label: "|01> (measurement string '01')" },
      { id: "c", label: "|10> (measurement string '10')" },
      { id: "d", label: "|00> (measurement string '00')" },
    ],
    correctOptionId: "a",
    hint: "X(q0) puts |00> into |01> (q0=1, q1=0). Then CNOT checks control q0.",
    explanation:
      "X(q0) flips q0 from 0 to 1, giving |01> (basis index 1). Because control q0 is 1, CNOT flips target q1 from 0 to 1, giving |11> ('11').",
  },
  {
    kind: "reasoning",
    id: "identify-pauli-z",
    category: "gate-identification",
    title: "Gate Identification: Phase Behavior",
    difficulty: "beginner",
    prompt:
      "Which single-qubit gate leaves |0> unchanged, maps |1> to -|1>, and transforms |+> into |->?",
    contextLines: ["U|0> = |0>", "U|1> = -|1>", "U|+> = (|0> - |1>)/sqrt(2) = |->"],
    options: [
      { id: "z", label: "Pauli-Z" },
      { id: "x", label: "Pauli-X" },
      { id: "h", label: "Hadamard (H)" },
      { id: "y", label: "Pauli-Y" },
    ],
    correctOptionId: "z",
    hint: "Look for a diagonal matrix with +1 on |0> and -1 on |1>.",
    explanation:
      "Pauli-Z = diag(1, -1) leaves |0> alone and negates |1>, turning |+> into |->.",
  },
  {
    kind: "circuit",
    id: "build-target-minus",
    category: "build-state",
    title: "Build Target State |->",
    difficulty: "beginner",
    prompt:
      "Starting from |0>, construct a 1-qubit circuit that prepares the state |-> = (|0> - |1>)/sqrt(2).",
    qubitCount: 1,
    allowedGateTypes: ["H", "X", "Z"],
    minOperations: 1,
    maxOperations: 3,
    tolerance: 1e-6,
    testCases: [
      {
        label: "From |0> prepare |->",
        initialState: STATE_ZERO_1Q,
        expectedState: STATE_MINUS_1Q,
        expectedMeasurementKeys: ["0", "1"],
      },
    ],
    hint: "Either flip |0> to |1> with X and apply H, or apply H then Z.",
    explanation:
      "Both [X(q0), H(q0)] and [H(q0), Z(q0)] prepare |-> = (|0> - |1>)/sqrt(2) from |0>.",
  },
  {
    kind: "circuit",
    id: "build-target-01-little-endian",
    category: "build-state",
    title: "Prepare Little-Endian |01>",
    difficulty: "beginner",
    prompt:
      "Starting from |00>, prepare the 2-qubit state |01> (q0 = 1, q1 = 0, basis index 1).",
    qubitCount: 2,
    allowedGateTypes: ["X", "H", "Z", "CNOT"],
    minOperations: 1,
    maxOperations: 2,
    tolerance: 1e-6,
    testCases: [
      {
        label: "From |00> prepare |01>",
        expectedState: STATE_KET_01_2Q,
        expectedMeasurementKeys: ["01"],
      },
    ],
    hint: "Remember q0 is the rightmost bit in |q1 q0>.",
    explanation:
      "Applying X to q0 flips the rightmost (LSB) bit so |00> becomes |01> (basis index 1).",
  },
  {
    kind: "circuit",
    id: "bell-phi-plus",
    category: "bell-state",
    title: "Bell State |Phi+>",
    difficulty: "beginner",
    prompt:
      "Construct the entangled Bell state |Phi+> = (|00> + |11>)/sqrt(2) from |00>.",
    qubitCount: 2,
    allowedGateTypes: ["H", "X", "Z", "CNOT"],
    minOperations: 2,
    maxOperations: 4,
    tolerance: 1e-6,
    testCases: [
      {
        label: "From |00> prepare |Phi+>",
        expectedState: STATE_BELL_PHI_PLUS,
        expectedMeasurementKeys: ["00", "11"],
      },
    ],
    hint: "Put one qubit into superposition with H, then entangle with CNOT.",
    explanation:
      "H(q0) creates (|00> + |01>)/sqrt(2), and CNOT(control=q0, target=q1) flips q1 on |01> to produce (|00> + |11>)/sqrt(2).",
  },
  {
    kind: "circuit",
    id: "bell-psi-plus",
    category: "bell-state",
    title: "Bell State |Psi+>",
    difficulty: "intermediate",
    prompt:
      "Construct the odd-parity Bell state |Psi+> = (|01> + |10>)/sqrt(2) from |00>.",
    qubitCount: 2,
    allowedGateTypes: ["H", "X", "Z", "CNOT"],
    minOperations: 2,
    maxOperations: 4,
    tolerance: 1e-6,
    testCases: [
      {
        label: "From |00> prepare |Psi+>",
        expectedState: STATE_BELL_PSI_PLUS,
        expectedMeasurementKeys: ["01", "10"],
      },
    ],
    hint: "Start from |Phi+> and flip one of the qubits with X (or flip target before CNOT).",
    explanation:
      "Applying H(q0), CNOT(c=q0, t=q1), and X(q1) (or X(q1) before CNOT) maps |00> to (|01> + |10>)/sqrt(2), where q0 and q1 always measure opposite values.",
  },
  {
    kind: "circuit",
    id: "construct-x-via-hz",
    category: "circuit-construction",
    title: "Synthesize Pauli-X Using Only {H, Z}",
    difficulty: "intermediate",
    prompt:
      "Without using X, build a 1-qubit circuit using only H and Z gates that acts identically to Pauli-X on both |0> and |1>.",
    qubitCount: 1,
    allowedGateTypes: ["H", "Z"],
    minOperations: 3,
    maxOperations: 5,
    tolerance: 1e-6,
    testCases: [
      {
        label: "Input |0> -> |1>",
        initialState: STATE_ZERO_1Q,
        expectedState: STATE_ONE_1Q,
        expectedMeasurementKeys: ["1"],
      },
      {
        label: "Input |1> -> |0>",
        initialState: STATE_ONE_1Q,
        expectedState: STATE_ZERO_1Q,
        expectedMeasurementKeys: ["0"],
      },
    ],
    hint: "Conjugate Z by Hadamard: H -> Z -> H.",
    explanation:
      "Because H Z H = X, the three-gate sequence [H(q0), Z(q0), H(q0)] maps |0> to |1> and |1> to |0>.",
  },
];
