import type {
  BlochSphereInput,
  Circuit,
  ComplexMatrix,
  MeasurementRequest,
  MeasurementResult,
  QuantumSimulator,
  QuantumState,
} from "../../types";

export type BellStateId = "phi-plus" | "phi-minus" | "psi-plus" | "psi-minus";

export interface ReducedDensityMatrixResult {
  readonly qubitIndex: number;
  readonly matrix: ComplexMatrix;
  readonly purity: number;
  readonly vonNeumannEntropy?: number;
  readonly isSeparable?: boolean;
}

export interface EntanglementEngineBridge {
  readonly simulator?: QuantumSimulator;
  readonly measure?: (request: MeasurementRequest) => MeasurementResult;
  readonly resolveBlochInput?: (
    state: QuantumState,
    qubitIndex: number,
  ) => BlochSphereInput;
  readonly computeReducedDensityMatrix?: (
    state: QuantumState,
    qubitIndex: number,
  ) => ReducedDensityMatrixResult;
}

export interface EntanglementExperimentSpec {
  readonly id: BellStateId | "separable-demo";
  readonly title: string;
  readonly ketNotation: string;
  readonly description: string;
  readonly circuit: Circuit;
  readonly expectedCorrelationNote: string;
}

export interface EntanglementViewProps {
  readonly engine?: EntanglementEngineBridge;
  readonly initialExperiment?: BellStateId | "separable-demo";
  readonly className?: string;
}

export type { MeasurementRequest, MeasurementResult, QuantumState };
