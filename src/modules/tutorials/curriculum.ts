import type { TutorialLesson } from "./types";

export const TUTORIAL_CURRICULUM: readonly TutorialLesson[] = [
  {
    id: "qubits-and-basis",
    order: 1,
    title: "Qubits & Basis States",
    subtitle: "From classical bits to normalized complex statevectors",
    difficulty: "beginner",
    estimatedMinutes: 5,
    objectives: [
      "Represent |0> and |1> as 2D column vectors.",
      "Read probability amplitudes and check state normalization.",
      "Apply the Pauli-X bit-flip gate in circuit order.",
    ],
    steps: [
      {
        id: "qubits-basis-intro",
        title: "Computational Basis Vectors",
        summary: "A single qubit state lives in a 2D complex vector space.",
        paragraphs: [
          "A classical bit is strictly 0 or 1. A single qubit has two computational basis states, written |0> and |1>, corresponding to the column vectors [1, 0]^T and [0, 1]^T.",
          "Any pure single-qubit state is a linear combination |psi> = alpha|0> + beta|1>, where alpha and beta are complex numbers called probability amplitudes.",
          "Because measurement probabilities must sum to 1, a valid physical state always satisfies |alpha|^2 + |beta|^2 = 1.",
        ],
        keyTakeaway:
          "Amplitudes are complex numbers; measurement probabilities are their squared magnitudes |alpha|^2 and |beta|^2.",
        exercise: {
          id: "ex-normalization-check",
          kind: "multiple-choice",
          prompt:
            "If a qubit is in state |psi> = (1/sqrt(2))|0> + (i/sqrt(2))|1>, what is the probability of measuring |1>?",
          options: [
            { id: "a", label: "0.5 (50%), because |i / sqrt(2)|^2 = 1/2" },
            { id: "b", label: "-0.5, because i^2 = -1" },
            { id: "c", label: "1 / sqrt(2) (about 70.7%)" },
            { id: "d", label: "0, because imaginary amplitudes do not count" },
          ],
          correctOptionId: "a",
          hint: "Compute the squared magnitude |beta|^2 = Re(beta)^2 + Im(beta)^2, not beta^2.",
          explanation:
            "The amplitude of |1> is beta = 0 + (1/sqrt(2))i, so |beta|^2 = 0^2 + (1/sqrt(2))^2 = 0.5.",
        },
      },
      {
        id: "qubits-pauli-x",
        title: "Worked Example: Pauli-X Bit Flip",
        summary: "The X gate swaps |0> and |1> just like a classical NOT gate.",
        paragraphs: [
          "Quantum gates are unitary matrices that act on column statevectors by left multiplication: |psi'> = U |psi>.",
          "The Pauli-X matrix has 0s on the diagonal and 1s off the diagonal, swapping the |0> and |1> amplitudes.",
        ],
        keyTakeaway:
          "Applying X to |0> produces |1>, and applying X twice restores |0> because X^2 = I.",
        workedExample: {
          title: "Bit-flip circuit on q0",
          circuit: {
            qubitCount: 1,
            operations: [{ gate: { type: "X", qubit: 0 } }],
          },
          gateNotes: [
            {
              gate: { type: "X", qubit: 0 },
              role: "Bit flip",
              intuition: "Swaps the amplitudes of |0> and |1> on qubit 0.",
            },
          ],
          mathematicalWalkthrough: [
            "Start in the default initial state |0> = [1, 0]^T.",
            "Left-multiply by X = [[0, 1], [1, 0]]: X|0> = [0, 1]^T = |1>.",
          ],
          expectedFinalKetNote:
            "Conceptual final state: |1> (100% probability of outcome 1).",
        },
      },
    ],
  },
  {
    id: "superposition-hadamard",
    order: 2,
    title: "Superposition & Hadamard",
    subtitle: "Creating superposition and observing quantum interference",
    difficulty: "beginner",
    estimatedMinutes: 6,
    objectives: [
      "Use the Hadamard gate H to map |0> to |+> and |1> to |->.",
      "Distinguish quantum interference (H followed by H) from classical coin flips.",
    ],
    steps: [
      {
        id: "hadamard-superposition",
        title: "Building |+> and |-> with H",
        summary: "Hadamard puts a basis state into an equal superposition.",
        paragraphs: [
          "The Hadamard matrix H = (1/sqrt(2)) [[1, 1], [1, -1]] maps |0> to |+> = (|0> + |1>)/sqrt(2) and |1> to |-> = (|0> - |1>)/sqrt(2).",
          "Both |+> and |-> yield 50% |0> and 50% |1> when measured in the computational basis, yet they are distinct quantum states because of the sign (relative phase) on |1>.",
        ],
        keyTakeaway:
          "Superposition is not ignorance about whether a bit is 0 or 1; relative signs encode interference information.",
      },
      {
        id: "hadamard-interference",
        title: "Worked Example: Interference with H -> H",
        summary: "Two Hadamards cancel out to return deterministically to |0>.",
        paragraphs: [
          "If Hadamard merely tossed a fair coin, applying H twice would still give a 50/50 outcome.",
          "Instead, amplitudes add and cancel coherently: the |1> contributions from |0> and |1> have opposite signs and destructively interfere to zero.",
        ],
        keyTakeaway:
          "Circuit operations execute in array order; H followed by H yields H * H * |0> = I|0> = |0>.",
        workedExample: {
          title: "Double-Hadamard interference on q0",
          circuit: {
            qubitCount: 1,
            operations: [
              { gate: { type: "H", qubit: 0 } },
              { gate: { type: "H", qubit: 0 } },
            ],
          },
          gateNotes: [
            {
              gate: { type: "H", qubit: 0 },
              role: "Create superposition",
              intuition: "Splits |0> into (|0> + |1>)/sqrt(2).",
            },
            {
              gate: { type: "H", qubit: 0 },
              role: "Recombine via interference",
              intuition:
                "Constructively reinforces |0> and destructively cancels |1> back to 0.",
            },
          ],
          mathematicalWalkthrough: [
            "Step 0: |0>.",
            "After gate 1 (H): (|0> + |1>) / sqrt(2) = |+>.",
            "After gate 2 (H): ( (|0>+|1>)/sqrt(2) + (|0>-|1>)/sqrt(2) ) / sqrt(2) = |0>.",
          ],
          expectedFinalKetNote:
            "Conceptual final state: |0> (amplitude 1 on |0>, 0 on |1>).",
        },
        exercise: {
          id: "ex-hh-interference",
          kind: "multiple-choice",
          prompt:
            "Starting from |0>, why does applying H then H always produce |0> instead of a 50/50 split?",
          options: [
            {
              id: "a",
              label:
                "The +1/2 and -1/2 amplitudes on |1> destructively interfere and cancel to 0.",
            },
            { id: "b", label: "The second H gate is ignored after superposition." },
            { id: "c", label: "Hadamard only flips |0> to |1>." },
            { id: "d", label: "Measurement resets the qubit before the second gate." },
          ],
          correctOptionId: "a",
          hint: "Expand H|+> = (H|0> + H|1>)/sqrt(2) and watch the signs on |1>.",
          explanation:
            "H|+> = (|0> + |1> + |0> - |1>) / 2 = |0>. Opposite-sign amplitudes on |1> cancel completely.",
        },
      },
    ],
  },
  {
    id: "pauli-and-rotations",
    order: 3,
    title: "Pauli, Phase & Rotation Gates",
    subtitle: "Relative phase with Z and continuous Bloch rotations RX, RY, RZ",
    difficulty: "beginner",
    estimatedMinutes: 7,
    objectives: [
      "Understand how Z flips the relative phase of |1> without changing |0>/|1> probabilities alone.",
      "Use radians with RX(theta), RY(theta), and RZ(theta) rotations.",
    ],
    steps: [
      {
        id: "pauli-z-phase",
        title: "Relative Phase & the Z Gate",
        summary: "Z leaves |0> unchanged and multiplies |1> by -1.",
        paragraphs: [
          "The Pauli-Z matrix diag(1, -1) flips the sign of |1>. On |0> or |1> alone, this looks invisible to computational-basis measurement.",
          "However, placed between two Hadamards (H -> Z -> H), Z turns |+> into |->, and the second H maps |-> to |1>. Relative phase controls interference!",
        ],
        keyTakeaway:
          "Global phase e^(i*alpha) cannot be measured, but relative phase between |0> and |1> drives interference.",
      },
      {
        id: "continuous-rotations",
        title: "Worked Example: RY and RZ Rotations",
        summary: "Rotation gates rotate the qubit smoothly by angleRadians.",
        paragraphs: [
          "In Qubit Studio, all rotation parameters angleRadians are in radians and follow R_k(theta) = exp(-i * (theta/2) * sigma_k).",
          "For example, RY(pi/2) rotates |0> to |+> = (|0> + |1>)/sqrt(2), and a subsequent RZ(pi/4) shifts the relative phase between |0> and |1> by pi/4.",
        ],
        keyTakeaway:
          "Rotation angles use radians; half-angles (theta/2) appear inside the rotation matrix.",
        workedExample: {
          title: "Prepare superposition then shift phase",
          circuit: {
            qubitCount: 1,
            operations: [
              { gate: { type: "RY", qubit: 0, angleRadians: Math.PI / 2 } },
              { gate: { type: "RZ", qubit: 0, angleRadians: Math.PI / 4 } },
            ],
          },
          gateNotes: [
            {
              gate: { type: "RY", qubit: 0, angleRadians: Math.PI / 2 },
              role: "Polar tilt",
              intuition: "Rotates |0> by 90° around Y into equal superposition.",
            },
            {
              gate: { type: "RZ", qubit: 0, angleRadians: Math.PI / 4 },
              role: "Azimuthal phase",
              intuition: "Applies e^(-i*pi/8) to |0> and e^(+i*pi/8) to |1>.",
            },
          ],
          mathematicalWalkthrough: [
            "Start in |0>.",
            "After RY(pi/2): cos(pi/4)|0> + sin(pi/4)|1> = (|0> + |1>)/sqrt(2).",
            "After RZ(pi/4): (e^(-i*pi/8)|0> + e^(i*pi/8)|1>) / sqrt(2).",
          ],
          expectedFinalKetNote:
            "Conceptual final state: equal 50/50 basis probabilities with relative phase pi/4.",
        },
        exercise: {
          id: "ex-hz-h-identity",
          kind: "multiple-choice",
          prompt: "What single gate is equivalent to the circuit [H, Z, H] on qubit 0?",
          options: [
            { id: "a", label: "Pauli-X (it flips |0> to |1> and |1> to |0>)" },
            { id: "b", label: "Identity I (nothing changes)" },
            { id: "c", label: "Pauli-Z" },
            { id: "d", label: "RY(pi/2)" },
          ],
          correctOptionId: "a",
          hint: "Track |0> -> |+> under H, then |+> -> |-> under Z, then |-> -> |1> under H.",
          explanation:
            "H Z H = X: Z turns |+> into |->, and the second H maps |-> to |1>.",
        },
      },
    ],
  },
  {
    id: "little-endian-entanglement",
    order: 4,
    title: "Little-Endian Indexing & Entanglement",
    subtitle: "How q0 is the least-significant bit and how CNOT builds Bell states",
    difficulty: "intermediate",
    estimatedMinutes: 8,
    objectives: [
      "Read multi-qubit labels |q(n-1)...q1 q0> using the shared little-endian convention.",
      "Trace CNOT(control=q0, target=q1) on two qubits to form the Bell state.",
    ],
    steps: [
      {
        id: "little-endian-convention",
        title: "Qubit 0 is Always the Rightmost Bit (LSB)",
        summary:
          "Basis index = q0*2^0 + q1*2^1 + ... while display strings put q0 on the right.",
        paragraphs: [
          "Across Qubit Studio, qubit indices are zero-based and q0 is the least-significant bit (LSB).",
          "In a two-qubit register with q0 = 1 and q1 = 0, the array index is 1*2^0 + 0*2^1 = 1, and the displayed ket is |q1 q0> = |01>.",
          "Use the interactive bit-order explorer below—powered directly by the shared engine bit-order helpers—to see how bit values map to basis index and ket label.",
        ],
        keyTakeaway:
          "Never reverse bitstrings locally: q0 is index weight 2^0 and sits on the far right of |q(n-1)...q0>.",
        includesBitOrderExplorer: true,
        exercise: {
          id: "ex-little-endian-label",
          kind: "bitstring-order",
          prompt:
            "In a 2-qubit register where q0 = 0 and q1 = 1, what are the basis index and displayed ket?",
          options: [
            { id: "a", label: "Basis index 2, displayed ket |10>" },
            { id: "b", label: "Basis index 1, displayed ket |01>" },
            { id: "c", label: "Basis index 2, displayed ket |01>" },
            { id: "d", label: "Basis index 3, displayed ket |11>" },
          ],
          correctOptionId: "a",
          hint: "Compute index = q0 * 1 + q1 * 2 and format |q1 q0>.",
          explanation:
            "With q0 = 0 and q1 = 1, index = 0*1 + 1*2 = 2, and |q1 q0> displays as |10>.",
        },
      },
      {
        id: "bell-state-cnot",
        title: "Worked Example: Bell State (H + CNOT)",
        summary:
          "Hadamard on q0 followed by CNOT(control=q0, target=q1) creates entanglement.",
        paragraphs: [
          "A CNOT gate flips targetQubit only when controlQubit is 1. Always read controlQubit and targetQubit explicitly rather than assuming wire order.",
          "Applying H to q0 prepares (|00> + |01>)/sqrt(2) (since q0 is the rightmost bit!). Next, CNOT(control=q0, target=q1) flips q1 only on |01>, turning it into |11>.",
          "The resulting Bell state (|00> + |11>)/sqrt(2) cannot be written as |psi_1> ⊗ |psi_0>: measuring q0 immediately determines q1.",
        ],
        keyTakeaway:
          "H(q0) then CNOT(control=q0, target=q1) maps |00> -> (|00> + |01>)/sqrt(2) -> (|00> + |11>)/sqrt(2).",
        workedExample: {
          title: "Bell state preparation",
          circuit: {
            qubitCount: 2,
            operations: [
              { gate: { type: "H", qubit: 0 } },
              { gate: { type: "CNOT", controlQubit: 0, targetQubit: 1 } },
            ],
          },
          gateNotes: [
            {
              gate: { type: "H", qubit: 0 },
              role: "Superpose control qubit q0",
              intuition:
                "Creates (|00> + |01>)/sqrt(2); notice index 1 corresponds to |01> (q0=1, q1=0).",
            },
            {
              gate: { type: "CNOT", controlQubit: 0, targetQubit: 1 },
              role: "Entangle q0 and q1",
              intuition:
                "Leaves |00> unchanged (q0=0) and flips q1 on |01> to produce |11>.",
            },
          ],
          mathematicalWalkthrough: [
            "Start in |00> (index 0).",
            "After H(q0): (|00> + |01>) / sqrt(2) (indices 0 and 1).",
            "After CNOT(c=0, t=1): index 0 stays 0 (|00>); index 1 flips target bit q1 to index 3 (|11>).",
          ],
          expectedFinalKetNote:
            "Conceptual final state: (|00> + |11>)/sqrt(2), giving outcomes '00' (50%) and '11' (50%).",
        },
      },
    ],
  },
  {
    id: "euler-compilation",
    order: 5,
    title: "From Unitaries to Circuits (ZYZ)",
    subtitle:
      "Connecting matrix decomposition and execution order to the Quantum Compiler",
    difficulty: "intermediate",
    estimatedMinutes: 6,
    objectives: [
      "Factor any single-qubit unitary as e^(i*alpha) * RZ(phi) * RY(theta) * RZ(lambda).",
      "Match left-to-right circuit execution order with left-multiplication matrix products.",
    ],
    steps: [
      {
        id: "zyz-factorization",
        title: "Universal Single-Qubit Decomposition",
        summary: "Every 2x2 unitary compiles into at most three RZ/RY rotations.",
        paragraphs: [
          "Hardware quantum computers typically implement only a small native gate set, such as RZ and RY rotations.",
          "Euler ZYZ decomposition guarantees that any valid 2x2 unitary U can be factored as U = e^(i*alpha) * RZ(phi) * RY(theta) * RZ(lambda), matching U up to global phase e^(i*alpha).",
          "Because global phase does not change any measurement probability, compiler verification checks equivalence up to that unit-magnitude factor.",
        ],
        keyTakeaway:
          "Any single-qubit gate—including H, X, Y, S, T, and RX—can be compiled into RZ and RY rotations.",
      },
      {
        id: "execution-vs-matrix-order",
        title: "Worked Example: Hadamard as RZ -> RY",
        summary:
          "Circuit operations run left-to-right while matrices multiply on the left.",
        paragraphs: [
          "For Hadamard, ZYZ decomposition finds phi = 0, theta = pi/2, lambda = pi, and global phase i.",
          "Thus the matrix product is i * RY(pi/2) * RZ(pi) = H. In circuit execution order, the state sees RZ(pi) FIRST and RY(pi/2) SECOND.",
        ],
        keyTakeaway:
          "Array order [op0, op1] executes op0 first, corresponding to matrix product U(op1) * U(op0).",
        workedExample: {
          title: "Compiled Hadamard in ZYZ rotations",
          circuit: {
            qubitCount: 1,
            operations: [
              { gate: { type: "RZ", qubit: 0, angleRadians: Math.PI } },
              { gate: { type: "RY", qubit: 0, angleRadians: Math.PI / 2 } },
            ],
          },
          gateNotes: [
            {
              gate: { type: "RZ", qubit: 0, angleRadians: Math.PI },
              role: "Inner Z rotation (executes 1st)",
              intuition:
                "Applies RZ(pi) = diag(-i, i) first to the incoming statevector.",
            },
            {
              gate: { type: "RY", qubit: 0, angleRadians: Math.PI / 2 },
              role: "Middle Y rotation (executes 2nd)",
              intuition: "Rotates the state so RY(pi/2) * RZ(pi) = (-i) * H.",
            },
          ],
          mathematicalWalkthrough: [
            "Start in |0>.",
            "After gate 1 (RZ(pi)): e^(-i*pi/2)|0> = -i|0>.",
            "After gate 2 (RY(pi/2)): -i * (|0> + |1>) / sqrt(2), matching H|0> = |+> up to global phase -i.",
          ],
          expectedFinalKetNote:
            "Conceptual final state: (-i)|+>, physically identical to H|0> up to global phase -i.",
        },
        exercise: {
          id: "ex-matrix-order",
          kind: "multiple-choice",
          prompt:
            "If a circuit's operations array is [RZ(lambda), RY(theta), RZ(phi)], which matrix product represents the whole circuit?",
          options: [
            { id: "a", label: "RZ(phi) * RY(theta) * RZ(lambda)" },
            { id: "b", label: "RZ(lambda) * RY(theta) * RZ(phi)" },
            { id: "c", label: "RY(theta) * RZ(phi) * RZ(lambda)" },
            { id: "d", label: "Order never matters because rotations commute" },
          ],
          correctOptionId: "a",
          hint: "Each later gate multiplies on the left of the current statevector: U_last * ... * U_first * |psi>.",
          explanation:
            "RZ(lambda) acts first on |psi>, then RY(theta), then RZ(phi) on the far left: RZ(phi) * RY(theta) * RZ(lambda) * |psi>.",
        },
      },
    ],
  },
];
