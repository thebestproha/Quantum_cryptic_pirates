import type { CircuitOperation, ComplexNumber } from "../../types";
import type { EntanglementExperimentSpec } from "./types";

export const ENTANGLEMENT_EXPERIMENTS: readonly EntanglementExperimentSpec[] = [
  {
    id: "phi-plus",
    title: "Bell state |Φ+⟩ (H → CNOT)",
    ketNotation: "(|00⟩ + |11⟩) / √2",
    description:
      "Applies H(q0) to create a product superposition, then CNOT(ctrl=q0, target=q1) to entangle the pair.",
    circuit: {
      qubitCount: 2,
      operations: [
        { gate: { type: "H", qubit: 0 } },
        { gate: { type: "CNOT", controlQubit: 0, targetQubit: 1 } },
      ],
    },
    expectedCorrelationNote:
      "Perfect positive Z-basis correlation: q1 and q0 always yield matching outcomes (00 or 11).",
  },
  {
    id: "phi-minus",
    title: "Bell state |Φ−⟩",
    ketNotation: "(|00⟩ − |11⟩) / √2",
    description:
      "Flips q0 with X before H → CNOT, introducing a relative minus sign between |00⟩ and |11⟩.",
    circuit: {
      qubitCount: 2,
      operations: [
        { gate: { type: "X", qubit: 0 } },
        { gate: { type: "H", qubit: 0 } },
        { gate: { type: "CNOT", controlQubit: 0, targetQubit: 1 } },
      ],
    },
    expectedCorrelationNote:
      "Identical Z-basis outcome probabilities to |Φ+⟩ (50% 00, 50% 11) with opposite relative phase.",
  },
  {
    id: "psi-plus",
    title: "Bell state |Ψ+⟩",
    ketNotation: "(|01⟩ + |10⟩) / √2",
    description:
      "Flips target q1 after H(q0) before CNOT(ctrl=q0, target=q1), producing anti-correlated outcomes.",
    circuit: {
      qubitCount: 2,
      operations: [
        { gate: { type: "H", qubit: 0 } },
        { gate: { type: "X", qubit: 1 } },
        { gate: { type: "CNOT", controlQubit: 0, targetQubit: 1 } },
      ],
    },
    expectedCorrelationNote:
      "Perfect Z-basis anti-correlation: measuring q0 as 1 guarantees q1 is 0 (01 or 10).",
  },
  {
    id: "psi-minus",
    title: "Bell state |Ψ−⟩ (Singlet)",
    ketNotation: "(|01⟩ − |10⟩) / √2",
    description:
      "Prepares |Ψ+⟩ then applies Z(q1) to invert the phase of |10⟩ relative to |01⟩.",
    circuit: {
      qubitCount: 2,
      operations: [
        { gate: { type: "H", qubit: 0 } },
        { gate: { type: "X", qubit: 1 } },
        { gate: { type: "CNOT", controlQubit: 0, targetQubit: 1 } },
        { gate: { type: "Z", qubit: 1 } },
      ],
    },
    expectedCorrelationNote:
      "Anti-correlated outcomes (01 or 10) with maximally mixed subsystems (Tr(ρ²) = 0.5).",
  },
  {
    id: "separable-demo",
    title: "Separable product |+⟩ ⊗ |+⟩",
    ketNotation: "(|00⟩ + |01⟩ + |10⟩ + |11⟩) / 2",
    description:
      "Applies independent Hadamards H(q0) and H(q1) with no entangling gate: the state factors cleanly.",
    circuit: {
      qubitCount: 2,
      operations: [
        { gate: { type: "H", qubit: 0 } },
        { gate: { type: "H", qubit: 1 } },
      ],
    },
    expectedCorrelationNote:
      "Uncorrelated independent qubits: all four outcomes 00, 01, 10, 11 appear with 25% probability, and Tr(ρ²) = 1.",
  },
];

export function formatCircuitOperation(operation: CircuitOperation): string {
  const { gate } = operation;
  if (gate.type === "CNOT") {
    return `CNOT(ctrl=q${gate.controlQubit}, target=q${gate.targetQubit})`;
  }
  if ("angleRadians" in gate) {
    return `${gate.type}(q${gate.qubit}, ${gate.angleRadians.toFixed(2)} rad)`;
  }
  return `${gate.type}(q${gate.qubit})`;
}

export function formatMatrixComplex(entry: ComplexNumber): string {
  const re = Math.abs(entry.real) < 0.0005 ? 0 : entry.real;
  const im = Math.abs(entry.imaginary) < 0.0005 ? 0 : entry.imaginary;

  if (im === 0) {
    return re.toFixed(3);
  }
  if (re === 0) {
    return `${im.toFixed(3)}i`;
  }
  const sign = im >= 0 ? "+" : "−";
  return `${re.toFixed(3)}${sign}${Math.abs(im).toFixed(3)}i`;
}
