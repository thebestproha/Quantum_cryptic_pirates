export type {
  ComplexMatrix,
  DecompositionResult,
  QuantumGate,
  UnitaryMatrix,
} from "../../types";

export type {
  CanonicalZyzDecomposition,
  CompilationBasis,
  CompilationMetrics,
  CompilationStep,
  CompilerError,
  CompilerErrorCode,
  CompilerOptions,
  CompilerResponse,
  EquivalenceQuality,
  EulerAngles,
  GlobalPhaseEquivalenceResult,
  MatrixInput,
  SingleQubitCompilationResult,
  VerificationReport,
} from "./types";

export {
  COMPLEX_ONE,
  COMPLEX_ZERO,
  addComplex,
  complex,
  computeUnitarityError,
  conjugateComplex,
  conjugateTranspose,
  createUnitaryMatrix,
  estimateGlobalPhase,
  expI,
  identityMatrix,
  isFiniteComplex,
  magnitude,
  magnitudeSquared,
  maxEntryDifference,
  multiplyComplex,
  multiplyMatrices,
  reconstructSingleQubitMatrix,
  scaleComplex,
  scaleMatrix,
  singleQubitGateMatrix,
  subtractComplex,
  wrapAngleRadians,
} from "./complex-matrix";

export { SINGLE_QUBIT_UNITARIES } from "./presets";

export {
  DEFAULT_COMPILER_TOLERANCE,
  DEFAULT_EXACT_TOLERANCE,
  compareMatricesUpToGlobalPhase,
  compileSingleQubitUnitary,
  computeCanonicalZyzAngles,
  computeCircuitMetrics,
  validateSingleQubitUnitary,
} from "./zyz-compiler";

export type {
  CompilerPreset,
  CompilerPresetId,
  GridParseErrors,
  MatrixCellDraft,
  MatrixGridDraft,
  ParseScalarResult,
} from "./input-parser";

export {
  COMPILER_PRESETS,
  buildPresetGridDraft,
  formatComplexDisplay,
  formatGateBadge,
  parseMatrixGridDraft,
  parseScalarExpression,
} from "./input-parser";

export type { CompilerWorkbenchProps } from "./CompilerWorkbench";
export { CompilerWorkbench } from "./CompilerWorkbench";
