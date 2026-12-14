import type { ComplexNumber, QuantumState } from "../../types";
import type { FoundationsLessonSpec } from "./types";

export interface BasisPreset {
  readonly id: string;
  readonly label: string;
  readonly ketNotation: string;
  readonly description: string;
  readonly qubitCount: number;
  readonly operations: readonly {
    readonly gate: { readonly type: "X" | "H" | "Z"; readonly qubit: number };
  }[];
}

export const BASIS_PRESETS: readonly BasisPreset[] = [
  {
    id: "zero-1q",
    label: "|0⟩ (1 qubit)",
    ketNotation: "|0⟩",
    description: "Ground computational basis state for q0.",
    qubitCount: 1,
    operations: [],
  },
  {
    id: "one-1q",
    label: "|1⟩ (1 qubit)",
    ketNotation: "|1⟩",
    description: "Excited basis state prepared by X on q0.",
    qubitCount: 1,
    operations: [{ gate: { type: "X", qubit: 0 } }],
  },
  {
    id: "01-2q",
    label: "|01⟩ (q1=0, q0=1)",
    ketNotation: "|01⟩",
    description:
      "Little-endian basis index 1: q0 is the least-significant bit on the right.",
    qubitCount: 2,
    operations: [{ gate: { type: "X", qubit: 0 } }],
  },
  {
    id: "10-2q",
    label: "|10⟩ (q1=1, q0=0)",
    ketNotation: "|10⟩",
    description:
      "Little-endian basis index 2: q1 is the most-significant bit on the left.",
    qubitCount: 2,
    operations: [{ gate: { type: "X", qubit: 1 } }],
  },
];

export interface SuperpositionPreset {
  readonly id: string;
  readonly label: string;
  readonly description: string;
  readonly circuit: {
    readonly qubitCount: number;
    readonly operations: readonly (
      | {
          readonly gate: {
            readonly type: "H" | "X" | "Y" | "Z";
            readonly qubit: number;
          };
        }
      | {
          readonly gate: {
            readonly type: "RY" | "RX" | "RZ";
            readonly qubit: number;
            readonly angleRadians: number;
          };
        }
    )[];
  };
}

export const SUPERPOSITION_PRESETS: readonly SuperpositionPreset[] = [
  {
    id: "hadamard-1q",
    label: "Equal superposition |+⟩ = H|0⟩",
    description:
      "Amplitudes 1/√2 and 1/√2 yield 50% / 50% computational basis probabilities.",
    circuit: {
      qubitCount: 1,
      operations: [{ gate: { type: "H", qubit: 0 } }],
    },
  },
  {
    id: "biased-ry",
    label: "Biased superposition RY(π/3)|0⟩",
    description:
      "Amplitudes cos(π/6) ≈ 0.866 and sin(π/6) = 0.500 yield 75% / 25% probabilities.",
    circuit: {
      qubitCount: 1,
      operations: [{ gate: { type: "RY", qubit: 0, angleRadians: Math.PI / 3 } }],
    },
  },
  {
    id: "uniform-2q",
    label: "Two-qubit uniform (H ⊗ H)|00⟩",
    description:
      "All four little-endian basis outcomes |00⟩, |01⟩, |10⟩, |11⟩ share amplitude 1/2 and P = 0.25.",
    circuit: {
      qubitCount: 2,
      operations: [
        { gate: { type: "H", qubit: 0 } },
        { gate: { type: "H", qubit: 1 } },
      ],
    },
  },
];

export interface PhasePreset {
  readonly id: string;
  readonly label: string;
  readonly category: "global" | "relative";
  readonly explanation: string;
  readonly circuit: SuperpositionPreset["circuit"];
}

export const PHASE_PRESETS: readonly PhasePreset[] = [
  {
    id: "plus-ref",
    label: "|+⟩ = H|0⟩ (φ = 0)",
    category: "relative",
    explanation:
      "Reference equal superposition with relative phase 0 along +X on the Bloch equator.",
    circuit: {
      qubitCount: 1,
      operations: [{ gate: { type: "H", qubit: 0 } }],
    },
  },
  {
    id: "minus-rel",
    label: "|−⟩ = Z(H|0⟩) (relative φ = π)",
    category: "relative",
    explanation:
      "Probabilities remain P(0) = 0.5 and P(1) = 0.5, yet flipping the relative phase moves the Bloch vector from +X to −X.",
    circuit: {
      qubitCount: 1,
      operations: [
        { gate: { type: "H", qubit: 0 } },
        { gate: { type: "Z", qubit: 0 } },
      ],
    },
  },
  {
    id: "plus-i-rel",
    label: "|+i⟩ = RZ(π/2)(H|0⟩) (relative φ = π/2)",
    category: "relative",
    explanation:
      "An imaginary relative phase (+i on |1⟩) leaves Z-basis probabilities at 50%/50% while rotating to +Y on the Bloch sphere.",
    circuit: {
      qubitCount: 1,
      operations: [
        { gate: { type: "H", qubit: 0 } },
        { gate: { type: "RZ", qubit: 0, angleRadians: Math.PI / 2 } },
      ],
    },
  },
  {
    id: "global-phase-one",
    label: "−|1⟩ = RZ(π)X|0⟩ (global phase only)",
    category: "global",
    explanation:
      "Multiplying the whole state by a global factor e^{iφ} changes neither measurement probabilities nor Bloch coordinates.",
    circuit: {
      qubitCount: 1,
      operations: [
        { gate: { type: "X", qubit: 0 } },
        { gate: { type: "RZ", qubit: 0, angleRadians: Math.PI } },
      ],
    },
  },
];

export const FOUNDATIONS_LESSONS: readonly FoundationsLessonSpec[] = [
  {
    id: "qubits",
    title: "Qubits & Basis States",
    subtitle: "Computational basis vectors and little-endian ordering",
    summary:
      "A single qubit state is a unit vector α|0⟩ + β|1⟩ in C². Multi-qubit registers order q0 as the least-significant bit on the right: |q(n−1)...q1q0⟩.",
    takeaways: [
      "Qubit index 0 is the least-significant bit (rightmost character in |q1q0⟩).",
      "Complex amplitudes αᵢ are vectors in C, not directly observable probabilities.",
      "Every physical pure state satisfies Σ |αᵢ|² = 1.",
    ],
  },
  {
    id: "superposition-measurement",
    title: "Superposition & Measurement",
    subtitle: "From complex amplitudes αᵢ to Born-rule probabilities P(i) = |αᵢ|²",
    summary:
      "Superposition combines basis states with complex weights. Measuring in the computational basis projects onto |i⟩ with probability P(i) = |αᵢ|².",
    takeaways: [
      "Opposite-signed amplitudes (+1/√2 vs −1/√2) produce identical Z-basis probabilities.",
      "Shot histograms sample discrete outcomes whose empirical frequencies approach P(i).",
    ],
  },
  {
    id: "phase",
    title: "Global vs. Relative Phase",
    subtitle:
      "Why e^{iγ}|ψ⟩ is physically identical while relative phase drives interference",
    summary:
      "A global factor e^{iγ} cancels in both probabilities and Bloch expectation values. A relative phase between |0⟩ and |1⟩ changes the azimuthal angle φ around the Bloch Z-axis.",
    takeaways: [
      "Global phase is unobservable in single-system measurements and Bloch vectors.",
      "Relative phase determines interference and position along the Bloch equator.",
    ],
  },
  {
    id: "gates",
    title: "Single-Qubit Quantum Gates",
    subtitle: "Unitary rotations H, X, Y, Z, RX, RY, RZ on the Bloch sphere",
    summary:
      "Single-qubit gates are reversible unitary matrices U (U†U = I) that rotate pure states along the surface of the Bloch sphere.",
    takeaways: [
      "Pauli X, Y, Z rotate by π radians around their respective Bloch axes.",
      "Hadamard (H) swaps the Z and X axes, mapping |0⟩ → |+⟩ and |1⟩ → |−⟩.",
      "Continuous rotations RX(θ), RY(θ), RZ(θ) take angles in radians.",
    ],
  },
  {
    id: "bloch",
    title: "Bloch Sphere Intuition",
    subtitle: "Connecting statevectors, θ/φ angles, and reduced multi-qubit states",
    summary:
      "Any pure single-qubit state up to global phase maps to a point on the unit sphere via θ (polar from +Z) and φ (azimuth from +X). Multi-qubit views show reduced single-qubit states only.",
    takeaways: [
      "North pole (+Z) is |0⟩; south pole (−Z) is |1⟩; equator states are equal superpositions.",
      "At the poles (|0⟩, |1⟩) or maximally mixed states (||r|| = 0), φ is undefined (null).",
    ],
  },
];

export function formatComplexAmplitude(value: ComplexNumber): string {
  const re = Math.abs(value.real) < 0.0005 ? 0 : value.real;
  const im = Math.abs(value.imaginary) < 0.0005 ? 0 : value.imaginary;

  if (im === 0) {
    return re.toFixed(3);
  }
  if (re === 0) {
    return `${im.toFixed(3)}i`;
  }
  const sign = im >= 0 ? "+" : "−";
  return `${re.toFixed(3)} ${sign} ${Math.abs(im).toFixed(3)}i`;
}

/**
 * Computes computational basis probability P(i) = |alpha_i|^2 strictly from an
 * already-calculated QuantumState amplitude.
 */
export function amplitudeProbability(amplitude: ComplexNumber): number {
  return amplitude.real * amplitude.real + amplitude.imaginary * amplitude.imaginary;
}

export function amplitudePhaseRadians(amplitude: ComplexNumber): number | null {
  if (amplitudeProbability(amplitude) < 1e-9) {
    return null;
  }
  return Math.atan2(amplitude.imaginary, amplitude.real);
}

export function extractProbabilityRows(state: QuantumState): readonly {
  readonly index: number;
  readonly amplitude: ComplexNumber;
  readonly probability: number;
  readonly phaseRadians: number | null;
}[] {
  return state.amplitudes.map((amplitude, index) => ({
    index,
    amplitude,
    probability: amplitudeProbability(amplitude),
    phaseRadians: amplitudePhaseRadians(amplitude),
  }));
}
