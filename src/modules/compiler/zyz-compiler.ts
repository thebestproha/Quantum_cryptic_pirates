import type {
  ComplexMatrix,
  ComplexNumber,
  DecompositionResult,
  QuantumGate,
  RotationGate,
  SingleQubitGate,
  UnitaryMatrix,
} from "../../types";
import {
  COMPLEX_ONE,
  complex,
  computeUnitarityError,
  conjugateComplex,
  createUnitaryMatrix,
  estimateGlobalPhase,
  identityMatrix,
  isFiniteComplex,
  maxEntryDifference,
  multiplyComplex,
  reconstructSingleQubitMatrix,
  scaleMatrix,
  singleQubitGateMatrix,
  subtractComplex,
  wrapAngleRadians,
} from "./complex-matrix";
import type {
  CanonicalZyzDecomposition,
  CompilationBasis,
  CompilationMetrics,
  CompilationStep,
  CompilerError,
  CompilerOptions,
  CompilerResponse,
  EquivalenceQuality,
  EulerAngles,
  GlobalPhaseEquivalenceResult,
  MatrixInput,
  SingleQubitCompilationResult,
  VerificationReport,
} from "./types";

export const DEFAULT_COMPILER_TOLERANCE = 1e-9;
export const DEFAULT_EXACT_TOLERANCE = 1e-12;
const POLE_SIN_COS_THRESHOLD = 1e-12;

function isPowerOfTwo(value: number): boolean {
  return Number.isInteger(value) && value >= 1 && (value & (value - 1)) === 0;
}

function cleanZero(value: number): number {
  return Object.is(value, -0) || Math.abs(value) === 0 ? 0 : value;
}

function formatRadians(angleRadians: number): string {
  const degrees = (angleRadians * 180) / Math.PI;
  return `${angleRadians.toFixed(4)} rad (${degrees.toFixed(1)}°)`;
}

function formatComplexNumber(value: ComplexNumber): string {
  const realPart = cleanZero(Number(value.real.toFixed(4)));
  const imagPart = cleanZero(Number(value.imaginary.toFixed(4)));
  const sign = imagPart >= 0 ? "+" : "-";
  return `${realPart} ${sign} ${Math.abs(imagPart)}i`;
}

function formatGateLabel(gate: QuantumGate): string {
  if (gate.type === "CNOT") {
    return `CNOT(c=q${gate.controlQubit}, t=q${gate.targetQubit})`;
  }
  if (gate.type === "RX" || gate.type === "RY" || gate.type === "RZ") {
    return `${gate.type}(${gate.angleRadians.toFixed(4)} rad) on q${gate.qubit}`;
  }
  return `${gate.type} on q${gate.qubit}`;
}

function resolveTolerances(
  options?: CompilerOptions,
):
  | { readonly ok: true; readonly tolerance: number; readonly exactTolerance: number }
  | { readonly ok: false; readonly error: CompilerError } {
  const tolerance = options?.tolerance ?? DEFAULT_COMPILER_TOLERANCE;
  if (!Number.isFinite(tolerance) || tolerance <= 0) {
    return {
      ok: false,
      error: {
        code: "INVALID_TOLERANCE",
        message: "Tolerance must be a finite positive number.",
      },
    };
  }

  const exactTolerance =
    options?.exactTolerance ?? Math.min(tolerance, DEFAULT_EXACT_TOLERANCE);
  if (
    !Number.isFinite(exactTolerance) ||
    exactTolerance <= 0 ||
    exactTolerance > tolerance
  ) {
    return {
      ok: false,
      error: {
        code: "INVALID_TOLERANCE",
        message:
          "exactTolerance must be a finite positive number less than or equal to tolerance.",
        tolerance,
      },
    };
  }

  return { ok: true, tolerance, exactTolerance };
}

function resolveTargetQubit(
  options?: CompilerOptions,
):
  | { readonly ok: true; readonly qubit: number }
  | { readonly ok: false; readonly error: CompilerError } {
  const qubit = options?.qubit ?? 0;
  if (!Number.isSafeInteger(qubit) || qubit < 0) {
    return {
      ok: false,
      error: {
        code: "INVALID_QUBIT_INDEX",
        message: "Target qubit index must be a non-negative integer.",
      },
    };
  }
  return { ok: true, qubit };
}

/**
 * Validates that the input is a 2x2 single-qubit unitary matrix with finite
 * complex entries and unitarity error U†U ≈ I within `tolerance`.
 */
export function validateSingleQubitUnitary(
  matrix: MatrixInput,
  options?: CompilerOptions,
):
  | {
      readonly ok: true;
      readonly unitary: UnitaryMatrix;
      readonly tolerance: number;
      readonly exactTolerance: number;
      readonly maxUnitarityError: number;
    }
  | { readonly ok: false; readonly error: CompilerError } {
  const toleranceResolution = resolveTolerances(options);
  if (!toleranceResolution.ok) {
    return toleranceResolution;
  }
  const { tolerance, exactTolerance } = toleranceResolution;

  if ("qubitCount" in matrix) {
    if (!Number.isInteger(matrix.qubitCount) || matrix.qubitCount < 1) {
      return {
        ok: false,
        error: {
          code: "INVALID_QUBIT_COUNT",
          message: "qubitCount must be a positive integer.",
        },
      };
    }
    if (matrix.qubitCount > 1) {
      return {
        ok: false,
        error: {
          code: "UNSUPPORTED_MULTI_QUBIT",
          message: `Received a ${matrix.qubitCount}-qubit unitary. The single-qubit compiler currently supports qubitCount === 1 (2x2 matrices) only.`,
        },
      };
    }
  }

  if (
    !Number.isInteger(matrix.rows) ||
    !Number.isInteger(matrix.columns) ||
    matrix.rows < 1 ||
    matrix.columns < 1 ||
    matrix.entries.length !== matrix.rows ||
    matrix.entries.some((row) => row.length !== matrix.columns)
  ) {
    return {
      ok: false,
      error: {
        code: "INVALID_DIMENSIONS",
        message: "Matrix dimensions do not match its row/column entries.",
      },
    };
  }

  if (matrix.rows === matrix.columns && matrix.rows >= 4 && isPowerOfTwo(matrix.rows)) {
    const inferredQubits = Math.log2(matrix.rows);
    return {
      ok: false,
      error: {
        code: "UNSUPPORTED_MULTI_QUBIT",
        message: `Received a ${matrix.rows}x${matrix.columns} (${inferredQubits}-qubit) matrix. The single-qubit compiler currently supports 2x2 (1-qubit) matrices only.`,
      },
    };
  }

  if (matrix.rows !== 2 || matrix.columns !== 2) {
    return {
      ok: false,
      error: {
        code: "INVALID_DIMENSIONS",
        message: `Expected a 2x2 single-qubit matrix, received ${matrix.rows}x${matrix.columns}.`,
      },
    };
  }

  for (let row = 0; row < 2; row += 1) {
    for (let col = 0; col < 2; col += 1) {
      if (!isFiniteComplex(matrix.entries[row][col])) {
        return {
          ok: false,
          error: {
            code: "NON_FINITE_ENTRY",
            message: `Matrix entry at (${row}, ${col}) contains a non-finite real or imaginary component.`,
          },
        };
      }
    }
  }

  const unitary = createUnitaryMatrix(1, matrix.entries);
  const maxUnitarityError = computeUnitarityError(unitary);

  if (maxUnitarityError > tolerance) {
    return {
      ok: false,
      error: {
        code: "NON_UNITARY",
        message: `Matrix is not unitary within tolerance ${tolerance}: max |U†U - I| / |UU† - I| entry error is ${maxUnitarityError}.`,
        tolerance,
        maxUnitarityError,
      },
    };
  }

  return {
    ok: true,
    unitary,
    tolerance,
    exactTolerance,
    maxUnitarityError,
  };
}

/**
 * Compares two 2x2 matrices up to a unit-magnitude global phase factor.
 *
 * Orientation convention: `globalPhase` maps `candidate` to `target`,
 * i.e. `target ≈ globalPhase * candidate`.
 */
export function compareMatricesUpToGlobalPhase(
  target: ComplexMatrix,
  candidate: ComplexMatrix,
  tolerance = DEFAULT_COMPILER_TOLERANCE,
  exactTolerance = Math.min(tolerance, DEFAULT_EXACT_TOLERANCE),
  maxUnitarityError = 0,
): GlobalPhaseEquivalenceResult {
  const maxExactMatrixError = maxEntryDifference(target, candidate);
  const globalPhase = estimateGlobalPhase(target, candidate);
  const globalPhaseRadians = cleanZero(
    wrapAngleRadians(Math.atan2(globalPhase.imaginary, globalPhase.real)),
  );
  const alignedCandidate = scaleMatrix(candidate, globalPhase);
  const maxErrorWithGlobalPhase = maxEntryDifference(target, alignedCandidate);

  const isExactMatrixMatch = maxExactMatrixError <= tolerance;
  const isEquivalentUpToGlobalPhase = maxErrorWithGlobalPhase <= tolerance;

  let equivalenceQuality: EquivalenceQuality = "mismatch";
  if (isEquivalentUpToGlobalPhase) {
    const isExact =
      maxErrorWithGlobalPhase <= exactTolerance && maxUnitarityError <= exactTolerance;
    equivalenceQuality = isExact ? "exact-within-tolerance" : "approximate";
  }

  return {
    globalPhase,
    globalPhaseRadians,
    globalPhaseOrientation: "decomposition-to-source",
    maxExactMatrixError,
    maxErrorWithGlobalPhase,
    isExactMatrixMatch,
    isEquivalentUpToGlobalPhase,
    equivalenceQuality,
  };
}

/**
 * Computes canonical ZYZ Euler angles (phi, theta, lambda) such that:
 *   U = e^(i*alpha) * RZ(phi) * RY(theta) * RZ(lambda)
 *
 * In circuit execution order, `operations` run left-to-right:
 *   [RZ(lambda), RY(theta), RZ(phi)]
 * because later gates multiply on the left of the statevector.
 */
export function computeCanonicalZyzAngles(
  unitary: UnitaryMatrix,
  qubit = 0,
): CanonicalZyzDecomposition {
  const [[u00, u01], [u10, u11]] = unitary.entries;

  const cosHalfTheta = Math.min(
    1,
    (Math.hypot(u00.real, u00.imaginary) + Math.hypot(u11.real, u11.imaginary)) / 2,
  );
  const sinHalfTheta = Math.min(
    1,
    (Math.hypot(u10.real, u10.imaginary) + Math.hypot(u01.real, u01.imaginary)) / 2,
  );

  const thetaRadians = cleanZero(2 * Math.atan2(sinHalfTheta, cosHalfTheta));

  let phiRadians: number;
  let lambdaRadians: number;

  if (sinHalfTheta <= POLE_SIN_COS_THRESHOLD) {
    // Diagonal case (theta ≈ 0): RZ(phi) * RZ(lambda) = RZ(phi + lambda).
    const zGamma = multiplyComplex(u11, conjugateComplex(u00));
    phiRadians = cleanZero(wrapAngleRadians(Math.atan2(zGamma.imaginary, zGamma.real)));
    lambdaRadians = 0;
  } else if (cosHalfTheta <= POLE_SIN_COS_THRESHOLD) {
    // Anti-diagonal case (theta ≈ pi): phase depends only on (phi - lambda).
    const zDelta = multiplyComplex(u10, conjugateComplex(u01));
    phiRadians = cleanZero(
      wrapAngleRadians(Math.atan2(-zDelta.imaginary, -zDelta.real)),
    );
    lambdaRadians = 0;
  } else {
    // General case: extract phi and lambda directly without half-angle division
    // to avoid +/- pi branch-cut mismatches between diagonal and off-diagonal blocks.
    const zPhi = subtractComplex(
      multiplyComplex(u10, conjugateComplex(u00)),
      multiplyComplex(u11, conjugateComplex(u01)),
    );
    const zLambda = subtractComplex(
      multiplyComplex(u11, conjugateComplex(u10)),
      multiplyComplex(u01, conjugateComplex(u00)),
    );
    phiRadians = cleanZero(wrapAngleRadians(Math.atan2(zPhi.imaginary, zPhi.real)));
    lambdaRadians = cleanZero(
      wrapAngleRadians(Math.atan2(zLambda.imaginary, zLambda.real)),
    );
  }

  const canonicalOperations: readonly [RotationGate, RotationGate, RotationGate] = [
    { type: "RZ", qubit, angleRadians: lambdaRadians },
    { type: "RY", qubit, angleRadians: thetaRadians },
    { type: "RZ", qubit, angleRadians: phiRadians },
  ];

  const su2Matrix = reconstructSingleQubitMatrix(canonicalOperations, qubit);
  const globalPhase = estimateGlobalPhase(unitary, su2Matrix);
  const globalPhaseRadians = cleanZero(
    wrapAngleRadians(Math.atan2(globalPhase.imaginary, globalPhase.real)),
  );

  return {
    eulerAngles: {
      phiRadians,
      thetaRadians,
      lambdaRadians,
    },
    canonicalOperations,
    globalPhase,
    globalPhaseRadians,
  };
}

function trySimplifyToNativeFixedGate(
  unitary: UnitaryMatrix,
  qubit: number,
  tolerance: number,
  exactTolerance: number,
  maxUnitarityError: number,
): readonly QuantumGate[] | null {
  const identityCheck = compareMatricesUpToGlobalPhase(
    unitary,
    identityMatrix(2),
    tolerance,
    exactTolerance,
    maxUnitarityError,
  );
  if (identityCheck.isEquivalentUpToGlobalPhase) {
    return [];
  }

  const fixedCandidates: readonly SingleQubitGate[] = [
    { type: "X", qubit },
    { type: "Y", qubit },
    { type: "Z", qubit },
    { type: "H", qubit },
  ];

  for (const candidateGate of fixedCandidates) {
    const candidateMatrix = singleQubitGateMatrix(candidateGate);
    const comparison = compareMatricesUpToGlobalPhase(
      unitary,
      candidateMatrix,
      tolerance,
      exactTolerance,
      maxUnitarityError,
    );
    if (comparison.isEquivalentUpToGlobalPhase) {
      return [candidateGate];
    }
  }

  return null;
}

function selectOperationsForBasis(
  basis: CompilationBasis,
  unitary: UnitaryMatrix,
  canonical: CanonicalZyzDecomposition,
  qubit: number,
  tolerance: number,
  exactTolerance: number,
  maxUnitarityError: number,
): readonly QuantumGate[] {
  if (basis === "zyz-canonical") {
    return canonical.canonicalOperations;
  }

  if (basis === "simplified") {
    const simplified = trySimplifyToNativeFixedGate(
      unitary,
      qubit,
      tolerance,
      exactTolerance,
      maxUnitarityError,
    );
    if (simplified !== null) {
      return simplified;
    }
  }

  // Omit negligible rotations only when below exactTolerance so dropping an
  // angle never turns an exact decomposition into an approximate one.
  return canonical.canonicalOperations.filter(
    (gate) => Math.abs(gate.angleRadians) > exactTolerance,
  );
}

/**
 * Computes gate count and circuit depth for a gate sequence.
 */
export function computeCircuitMetrics(
  operations: readonly QuantumGate[],
): CompilationMetrics {
  const qubitDepths = new Map<number, number>();
  let rotationCount = 0;

  for (const gate of operations) {
    if (gate.type === "RX" || gate.type === "RY" || gate.type === "RZ") {
      rotationCount += 1;
    }

    if (gate.type === "CNOT") {
      const nextLayer =
        Math.max(
          qubitDepths.get(gate.controlQubit) ?? 0,
          qubitDepths.get(gate.targetQubit) ?? 0,
        ) + 1;
      qubitDepths.set(gate.controlQubit, nextLayer);
      qubitDepths.set(gate.targetQubit, nextLayer);
    } else {
      const nextLayer = (qubitDepths.get(gate.qubit) ?? 0) + 1;
      qubitDepths.set(gate.qubit, nextLayer);
    }
  }

  let circuitDepth = 0;
  for (const depth of qubitDepths.values()) {
    if (depth > circuitDepth) {
      circuitDepth = depth;
    }
  }

  return {
    gateCount: operations.length,
    circuitDepth,
    rotationCount,
  };
}

function buildCompilationSteps(
  basis: CompilationBasis,
  eulerAngles: EulerAngles,
  operations: readonly QuantumGate[],
  equivalence: GlobalPhaseEquivalenceResult,
  verification: VerificationReport,
): readonly CompilationStep[] {
  const { phiRadians, thetaRadians, lambdaRadians } = eulerAngles;
  const sequenceSummary =
    operations.length === 0
      ? "Identity operation (0 gates required)."
      : operations.map(formatGateLabel).join(" -> ");

  const matrixOrderNote =
    operations.length <= 1
      ? "With at most one gate, execution order and matrix multiplication order coincide."
      : `Circuit execution runs left-to-right (${operations.map((g) => g.type).join(" then ")}), which multiplies on the left in reverse matrix order: U_total = ${[
          ...operations,
        ]
          .reverse()
          .map((g) => g.type)
          .join(" * ")}.`;

  return [
    {
      id: "validate-unitary",
      title: "Validate 2x2 unitary",
      summary: `Confirmed 2x2 matrix with max unitarity error ${verification.maxUnitarityError.toExponential(2)} (<= ${verification.tolerance.toExponential(1)}).`,
      detail:
        "Checked finite complex entries, 2x2 single-qubit shape, and U†U ≈ I ≈ UU† using the shared row-major matrix convention.",
    },
    {
      id: "extract-euler-angles",
      title: "Extract ZYZ Euler angles",
      summary: `phi = ${formatRadians(phiRadians)}, theta = ${formatRadians(thetaRadians)}, lambda = ${formatRadians(lambdaRadians)}.`,
      detail: `Factored U = e^(i*alpha) * RZ(phi) * RY(theta) * RZ(lambda) with rotation convention R_k(angle) = exp(-i * angle/2 * sigma_k) and global phase factor ${formatComplexNumber(equivalence.globalPhase)} (alpha = ${formatRadians(equivalence.globalPhaseRadians)}).`,
    },
    {
      id: "build-gate-sequence",
      title: "Build gate sequence",
      summary: `Target basis "${basis}": ${sequenceSummary}`,
      detail: matrixOrderNote,
      gates: operations,
    },
    {
      id: "reconstruct-and-verify",
      title: "Reconstruct & verify equivalence",
      summary: `Equivalence: ${verification.equivalenceQuality} (max phase-aligned error ${verification.maxReconstructionErrorWithGlobalPhase.toExponential(2)}).`,
      detail: `Reconstructed the circuit matrix and solved U ≈ globalPhase * U_reconstructed (globalPhase maps decomposition to source). Exact matrix error without global phase: ${verification.maxExactMatrixError.toExponential(2)}; tolerance: ${verification.tolerance.toExponential(1)}.`,
    },
  ];
}

/**
 * Compiles a valid single-qubit (2x2) unitary matrix into an ordered sequence
 * of quantum gates using ZYZ Euler decomposition (or optional native simplification).
 */
export function compileSingleQubitUnitary(
  matrix: MatrixInput,
  options?: CompilerOptions,
): CompilerResponse {
  const qubitResolution = resolveTargetQubit(options);
  if (!qubitResolution.ok) {
    return qubitResolution;
  }

  const validation = validateSingleQubitUnitary(matrix, options);
  if (!validation.ok) {
    return validation;
  }

  const { unitary, tolerance, exactTolerance, maxUnitarityError } = validation;
  const qubit = qubitResolution.qubit;
  const basis: CompilationBasis = options?.basis ?? "zyz";

  const canonical = computeCanonicalZyzAngles(unitary, qubit);
  const operations = selectOperationsForBasis(
    basis,
    unitary,
    canonical,
    qubit,
    tolerance,
    exactTolerance,
    maxUnitarityError,
  );

  const reconstructedMatrix = reconstructSingleQubitMatrix(operations, qubit);
  const equivalence = compareMatricesUpToGlobalPhase(
    unitary,
    reconstructedMatrix,
    tolerance,
    exactTolerance,
    maxUnitarityError,
  );

  const phaseAlignedMatrix = createUnitaryMatrix(
    1,
    scaleMatrix(reconstructedMatrix, equivalence.globalPhase).entries,
  );

  const verification: VerificationReport = {
    tolerance,
    exactTolerance,
    maxUnitarityError,
    maxExactMatrixError: equivalence.maxExactMatrixError,
    maxReconstructionErrorWithGlobalPhase: equivalence.maxErrorWithGlobalPhase,
    isExactMatrixMatch: equivalence.isExactMatrixMatch,
    isEquivalentUpToGlobalPhase: equivalence.isEquivalentUpToGlobalPhase,
    equivalenceQuality: equivalence.equivalenceQuality,
  };

  const decomposition: DecompositionResult = {
    source: unitary,
    operations,
    equivalentUpToGlobalPhase: equivalence.isEquivalentUpToGlobalPhase,
    globalPhase: equivalence.globalPhase,
  };

  const metrics = computeCircuitMetrics(operations);
  const steps = buildCompilationSteps(
    basis,
    canonical.eulerAngles,
    operations,
    equivalence,
    verification,
  );

  const result: SingleQubitCompilationResult = {
    decomposition,
    eulerAngles: canonical.eulerAngles,
    globalPhaseRadians: equivalence.globalPhaseRadians,
    globalPhaseOrientation: equivalence.globalPhaseOrientation,
    reconstructedMatrix,
    phaseAlignedMatrix,
    metrics,
    verification,
    steps,
  };

  return { ok: true, result };
}

export { COMPLEX_ONE, complex };
