import {
  Atom,
  BookOpen,
  CircleDot,
  FlaskConical,
  Layers,
  Network,
  Sparkles,
  Workflow,
  type LucideIcon,
} from "lucide-react";

export interface NavigationItem {
  readonly path: string;
  readonly label: string;
  readonly description: string;
  readonly icon: LucideIcon;
}

export const navigationItems: readonly NavigationItem[] = [
  {
    path: "/overview",
    label: "Overview",
    description: "Your quantum workspace",
    icon: Layers,
  },
  {
    path: "/quantum-lab",
    label: "Quantum lab",
    description: "Simulate circuits and inspect shared state",
    icon: Atom,
  },
  {
    path: "/foundations",
    label: "Foundations",
    description: "States, amplitudes, and notation",
    icon: BookOpen,
  },
  {
    path: "/bloch-sphere",
    label: "Bloch sphere",
    description: "Explore a single-qubit state",
    icon: CircleDot,
  },
  {
    path: "/gate-lab",
    label: "Gate laboratory",
    description: "Study quantum operations",
    icon: FlaskConical,
  },
  {
    path: "/circuit-builder",
    label: "Circuit composer",
    description: "Arrange gates into circuits",
    icon: Workflow,
  },
  {
    path: "/entanglement",
    label: "Entanglement lab",
    description: "Explore multi-qubit states",
    icon: Network,
  },
  {
    path: "/compiler",
    label: "Quantum compiler",
    description: "Decompose and verify unitaries",
    icon: Atom,
  },
  {
    path: "/challenges",
    label: "Challenges",
    description: "Practice quantum reasoning",
    icon: Sparkles,
  },
  {
    path: "/tutorials",
    label: "Tutorials",
    description: "Learn quantum computing step by step",
    icon: BookOpen,
  },
];
