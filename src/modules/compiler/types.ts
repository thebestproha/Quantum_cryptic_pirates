import type {
  ComplexMatrix,
  ComplexNumber,
  DecompositionResult,
  QuantumGate,
  RotationGate,
  UnitaryMatrix,
} from "../../types";

/**
 * Compilation target basis for single-qubit unitary decomposition.
 * - `"zyz"`: Decomposes into RZ and RY gates, omitting negligible (~0) rotations.
 * - `"zyz-canonical"`: Always emits the 3-gate execution sequence [RZ(lambda), RY(theta), RZ(phi)].
 * - `"simplified"`: Matches exact fixed single-qubit gates (I, X, Y, Z, H) when within tolerance,
 *   falling back to `"zyz"` otherwise.
 */
export type CompilationBasis = "zyz" | "zyz-canonical" | "simplified";

export interface CompilerOptions {
  /** Target qubit index in the parent register (default: 0). */
  readonly qubit?: number;
  /** Target basis strategy (default: `"zyz"`). */
  readonly basis?: CompilationBasis;
  /**
   * Maximum allowed Frobenius/entry error for unitarity and equivalence checks
   * (default: `1e-9`).
   */
  readonly tolerance?: number;
  /**
   * Stricter threshold below which a match is labeled `"exact-within-tolerance"`
   * instead of `"approximate"` (default: `1e-12`, or `tolerance` if smaller).
   */
  readonly exactTolerance?: number;
}

export type CompilerErrorCode =
  | "INVALID_DIMENSIONS"
  | "NON_FINITE_ENTRY"
  | "INVALID_QUBIT_COUNT"
  | "INVALID_QUBIT_INDEX"
  | "INVALID_TOLERANCE"
  | "UNSUPPORTED_MULTI_QUBIT"
  | "NON_UNITARY";

export interface CompilerError {
  readonly code: CompilerErrorCode;
  readonly message: string;
  readonly tolerance?: number;
  readonly maxUnitarityError?: number;
}

export interface EulerAngles {
  /** Outer Z rotation angle in radians (applied last in circuit execution). */
  readonly phiRadians: number;
  /** Middle Y rotation angle in radians in [0, pi]. */
  readonly thetaRadians: number;
  /** Inner Z rotation angle in radians (applied first in circuit execution). */
  readonly lambdaRadians: number;
}

export interface CompilationMetrics {
  readonly gateCount: number;
  readonly circuitDepth: number;
  readonly rotationCount: number;
}

export type EquivalenceQuality = "exact-within-tolerance" | "approximate" | "mismatch";

export interface VerificationReport {
  readonly tolerance: number;
  readonly exactTolerance: number;
  readonly maxUnitarityError: number;
  readonly maxExactMatrixError: number;
  readonly maxReconstructionErrorWithGlobalPhase: number;
  readonly isExactMatrixMatch: boolean;
  readonly isEquivalentUpToGlobalPhase: boolean;
  readonly equivalenceQuality: EquivalenceQuality;
}

export interface CompilationStep {
  readonly id: string;
  readonly title: string;
  readonly summary: string;
  readonly detail: string;
  readonly gates?: readonly QuantumGate[];
}

export interface GlobalPhaseEquivalenceResult {
  /**
   * Unit-magnitude complex factor g such that `target ≈ g * candidate`.
   * Orientation: maps the candidate/decomposition matrix to the target/source matrix.
   */
  readonly globalPhase: ComplexNumber;
  readonly globalPhaseRadians: number;
  readonly globalPhaseOrientation: "decomposition-to-source";
  readonly maxExactMatrixError: number;
  readonly maxErrorWithGlobalPhase: number;
  readonly isExactMatrixMatch: boolean;
  readonly isEquivalentUpToGlobalPhase: boolean;
  readonly equivalenceQuality: EquivalenceQuality;
}

export interface SingleQubitCompilationResult {
  readonly decomposition: DecompositionResult;
  readonly eulerAngles: EulerAngles;
  readonly globalPhaseRadians: number;
  /** States explicitly that `source ≈ globalPhase * reconstructedMatrix`. */
  readonly globalPhaseOrientation: "decomposition-to-source";
  readonly reconstructedMatrix: UnitaryMatrix;
  readonly phaseAlignedMatrix: UnitaryMatrix;
  readonly metrics: CompilationMetrics;
  readonly verification: VerificationReport;
  readonly steps: readonly CompilationStep[];
}

export type CompilerResponse =
  | { readonly ok: true; readonly result: SingleQubitCompilationResult }
  | { readonly ok: false; readonly error: CompilerError };

export interface CanonicalZyzDecomposition {
  readonly eulerAngles: EulerAngles;
  readonly canonicalOperations: readonly [RotationGate, RotationGate, RotationGate];
  readonly globalPhase: ComplexNumber;
  readonly globalPhaseRadians: number;
}

export type MatrixInput = ComplexMatrix | UnitaryMatrix;
