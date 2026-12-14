import { describe, expect, it } from "vitest";
import type { ComplexMatrix, QuantumGate, UnitaryMatrix } from "../../types";
import {
  COMPLEX_ONE,
  COMPLEX_ZERO,
  SINGLE_QUBIT_UNITARIES,
  compareMatricesUpToGlobalPhase,
  compileSingleQubitUnitary,
  complex,
  createUnitaryMatrix,
  expI,
  magnitude,
  maxEntryDifference,
  multiplyMatrices,
  reconstructSingleQubitMatrix,
  scaleMatrix,
  singleQubitGateMatrix,
  validateSingleQubitUnitary,
} from "./index";

describe("single-qubit compiler validation", () => {
  it("rejects non-2x2 matrices and ragged entry rows", () => {
    const matrix3x3: ComplexMatrix = {
      rows: 3,
      columns: 3,
      entries: [
        [COMPLEX_ONE, COMPLEX_ZERO, COMPLEX_ZERO],
        [COMPLEX_ZERO, COMPLEX_ONE, COMPLEX_ZERO],
        [COMPLEX_ZERO, COMPLEX_ZERO, COMPLEX_ONE],
      ],
    };
    const res3x3 = compileSingleQubitUnitary(matrix3x3);
    expect(res3x3.ok).toBe(false);
    if (!res3x3.ok) {
      expect(res3x3.error.code).toBe("INVALID_DIMENSIONS");
    }

    const ragged: ComplexMatrix = {
      rows: 2,
      columns: 2,
      entries: [[COMPLEX_ONE], [COMPLEX_ZERO, COMPLEX_ONE]],
    };
    const resRagged = compileSingleQubitUnitary(ragged);
    expect(resRagged.ok).toBe(false);
    if (!resRagged.ok) {
      expect(resRagged.error.code).toBe("INVALID_DIMENSIONS");
    }
  });

  it("rejects multi-qubit matrices explicitly as unsupported", () => {
    const fourByFour: UnitaryMatrix = {
      qubitCount: 2,
      rows: 4,
      columns: 4,
      entries: Array.from({ length: 4 }, (_, r) =>
        Array.from({ length: 4 }, (__, c) => (r === c ? COMPLEX_ONE : COMPLEX_ZERO)),
      ),
    };
    const res = compileSingleQubitUnitary(fourByFour);
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error.code).toBe("UNSUPPORTED_MULTI_QUBIT");
    }

    const rawFourByFour: ComplexMatrix = {
      rows: 4,
      columns: 4,
      entries: fourByFour.entries,
    };
    const resRaw = compileSingleQubitUnitary(rawFourByFour);
    expect(resRaw.ok).toBe(false);
    if (!resRaw.ok) {
      expect(resRaw.error.code).toBe("UNSUPPORTED_MULTI_QUBIT");
    }
  });

  it("rejects non-finite complex entries, invalid qubit options, and invalid tolerances", () => {
    const withNaN = createUnitaryMatrix(1, [
      [complex(Number.NaN, 0), COMPLEX_ZERO],
      [COMPLEX_ZERO, COMPLEX_ONE],
    ]);
    const nanRes = compileSingleQubitUnitary(withNaN);
    expect(nanRes.ok).toBe(false);
    if (!nanRes.ok) {
      expect(nanRes.error.code).toBe("NON_FINITE_ENTRY");
    }

    const withInf = createUnitaryMatrix(1, [
      [COMPLEX_ONE, complex(0, Number.POSITIVE_INFINITY)],
      [COMPLEX_ZERO, COMPLEX_ONE],
    ]);
    const infRes = compileSingleQubitUnitary(withInf);
    expect(infRes.ok).toBe(false);
    if (!infRes.ok) {
      expect(infRes.error.code).toBe("NON_FINITE_ENTRY");
    }

    const badQubit = compileSingleQubitUnitary(SINGLE_QUBIT_UNITARIES.I(), {
      qubit: -1,
    });
    expect(badQubit.ok).toBe(false);
    if (!badQubit.ok) {
      expect(badQubit.error.code).toBe("INVALID_QUBIT_INDEX");
    }

    const badTolerance = compileSingleQubitUnitary(SINGLE_QUBIT_UNITARIES.I(), {
      tolerance: 0,
    });
    expect(badTolerance.ok).toBe(false);
    if (!badTolerance.ok) {
      expect(badTolerance.error.code).toBe("INVALID_TOLERANCE");
    }

    const invertedTolerance = compileSingleQubitUnitary(SINGLE_QUBIT_UNITARIES.I(), {
      tolerance: 1e-8,
      exactTolerance: 1e-6,
    });
    expect(invertedTolerance.ok).toBe(false);
    if (!invertedTolerance.ok) {
      expect(invertedTolerance.error.code).toBe("INVALID_TOLERANCE");
    }
  });

  it("rejects non-unitary matrices with unitarity error details", () => {
    const nonUnitary = createUnitaryMatrix(1, [
      [complex(1), complex(1)],
      [complex(0), complex(1)],
    ]);
    const res = validateSingleQubitUnitary(nonUnitary);
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error.code).toBe("NON_UNITARY");
      expect(res.error.tolerance).toBe(1e-9);
      expect(res.error.maxUnitarityError).toBeGreaterThan(0.5);
    }
  });

  it("labels rounded/noisy unitaries accepted via relaxed tolerance as approximate, never exact", () => {
    const roundedHadamard = createUnitaryMatrix(1, [
      [complex(0.7071), complex(0.7071)],
      [complex(0.7071), complex(-0.7071)],
    ]);

    const strictRes = compileSingleQubitUnitary(roundedHadamard);
    expect(strictRes.ok).toBe(false);
    if (!strictRes.ok) {
      expect(strictRes.error.code).toBe("NON_UNITARY");
    }

    const relaxedRes = compileSingleQubitUnitary(roundedHadamard, { tolerance: 1e-3 });
    expect(relaxedRes.ok).toBe(true);
    if (relaxedRes.ok) {
      expect(relaxedRes.result.verification.tolerance).toBe(1e-3);
      expect(relaxedRes.result.verification.isEquivalentUpToGlobalPhase).toBe(true);
      expect(relaxedRes.result.verification.equivalenceQuality).toBe("approximate");
    }
  });
});

describe("single-qubit ZYZ decomposition & equivalence", () => {
  it("compiles Identity to 0 gates in default zyz basis and 3 zero-rotations in canonical mode", () => {
    const eye = SINGLE_QUBIT_UNITARIES.I();
    const res = compileSingleQubitUnitary(eye);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.result.decomposition.operations).toEqual([]);
      expect(res.result.metrics).toEqual({
        gateCount: 0,
        circuitDepth: 0,
        rotationCount: 0,
      });
      expect(res.result.verification.isExactMatrixMatch).toBe(true);
      expect(res.result.verification.equivalenceQuality).toBe("exact-within-tolerance");
      expect(res.result.steps).toHaveLength(4);
    }

    const canonicalRes = compileSingleQubitUnitary(eye, { basis: "zyz-canonical" });
    expect(canonicalRes.ok).toBe(true);
    if (canonicalRes.ok) {
      expect(canonicalRes.result.decomposition.operations).toHaveLength(3);
      expect(canonicalRes.result.metrics.gateCount).toBe(3);
      expect(canonicalRes.result.metrics.circuitDepth).toBe(3);
      expect(canonicalRes.result.metrics.rotationCount).toBe(3);
    }
  });

  it("compiles Pauli X, Y, Z, Hadamard, S, and T gates accurately up to global phase", () => {
    const namedGates = [
      { name: "X", matrix: SINGLE_QUBIT_UNITARIES.X() },
      { name: "Y", matrix: SINGLE_QUBIT_UNITARIES.Y() },
      { name: "Z", matrix: SINGLE_QUBIT_UNITARIES.Z() },
      { name: "H", matrix: SINGLE_QUBIT_UNITARIES.H() },
      { name: "S", matrix: SINGLE_QUBIT_UNITARIES.S() },
      { name: "T", matrix: SINGLE_QUBIT_UNITARIES.T() },
    ];

    for (const { matrix } of namedGates) {
      const res = compileSingleQubitUnitary(matrix);
      expect(res.ok).toBe(true);
      if (res.ok) {
        const {
          decomposition,
          verification,
          globalPhaseOrientation,
          phaseAlignedMatrix,
        } = res.result;

        expect(globalPhaseOrientation).toBe("decomposition-to-source");
        expect(decomposition.equivalentUpToGlobalPhase).toBe(true);
        expect(decomposition.globalPhase).not.toBeNull();
        if (decomposition.globalPhase) {
          expect(magnitude(decomposition.globalPhase)).toBeCloseTo(1, 12);
        }
        expect(verification.isEquivalentUpToGlobalPhase).toBe(true);
        expect(verification.equivalenceQuality).toBe("exact-within-tolerance");
        expect(verification.maxReconstructionErrorWithGlobalPhase).toBeLessThan(1e-12);
        expect(maxEntryDifference(matrix, phaseAlignedMatrix)).toBeLessThan(1e-12);

        for (const op of decomposition.operations) {
          expect(op.type === "RZ" || op.type === "RY").toBe(true);
        }
      }
    }
  });

  it("compiles RX, RY, RZ rotation gates across positive, negative, and boundary angles", () => {
    const angles = [0, 0.37, -1.25, Math.PI / 2, -Math.PI / 2, Math.PI, 2 * Math.PI];
    const builders = [
      SINGLE_QUBIT_UNITARIES.RX,
      SINGLE_QUBIT_UNITARIES.RY,
      SINGLE_QUBIT_UNITARIES.RZ,
    ];

    for (const build of builders) {
      for (const angle of angles) {
        const target = build(angle);
        const res = compileSingleQubitUnitary(target);
        expect(res.ok).toBe(true);
        if (res.ok) {
          expect(res.result.verification.equivalenceQuality).toBe(
            "exact-within-tolerance",
          );
          expect(
            res.result.verification.maxReconstructionErrorWithGlobalPhase,
          ).toBeLessThan(1e-12);
        }
      }
    }
  });

  it("compiles arbitrary SU(2) and U(2) matrices with arbitrary global phases", () => {
    const testCases = [
      { alpha: 0.9, phi: 1.1, theta: 0.85, lambda: -2.3 },
      { alpha: -2.1, phi: -0.4, theta: 2.7, lambda: 1.9 },
      { alpha: Math.PI / 3, phi: Math.PI, theta: Math.PI / 4, lambda: -Math.PI / 2 },
      { alpha: -1.7, phi: 0.25, theta: 0, lambda: 1.4 },
      { alpha: 2.4, phi: -1.2, theta: Math.PI, lambda: 0.7 },
    ];

    for (const { alpha, phi, theta, lambda } of testCases) {
      const rzPhi = SINGLE_QUBIT_UNITARIES.RZ(phi);
      const ryTheta = SINGLE_QUBIT_UNITARIES.RY(theta);
      const rzLambda = SINGLE_QUBIT_UNITARIES.RZ(lambda);
      const su2 = multiplyMatrices(rzPhi, multiplyMatrices(ryTheta, rzLambda));
      const unitary = createUnitaryMatrix(1, scaleMatrix(su2, expI(alpha)).entries);

      const res = compileSingleQubitUnitary(unitary, { qubit: 2 });
      expect(res.ok).toBe(true);
      if (res.ok) {
        expect(res.result.verification.equivalenceQuality).toBe(
          "exact-within-tolerance",
        );
        expect(
          res.result.verification.maxReconstructionErrorWithGlobalPhase,
        ).toBeLessThan(1e-12);
        expect(res.result.metrics.gateCount).toBe(
          res.result.decomposition.operations.length,
        );
        expect(res.result.metrics.circuitDepth).toBe(
          res.result.decomposition.operations.length,
        );
        for (const op of res.result.decomposition.operations) {
          if (op.type !== "CNOT") {
            expect(op.qubit).toBe(2);
          }
        }
      }
    }
  });

  it("enforces circuit execution order (later operations multiply on the left)", () => {
    // Non-commuting sequence: H first, then RZ(pi/2) second -> RZ(pi/2) * H
    const sequence: readonly QuantumGate[] = [
      { type: "H", qubit: 0 },
      { type: "RZ", qubit: 0, angleRadians: Math.PI / 2 },
    ];
    const reconstructed = reconstructSingleQubitMatrix(sequence);
    const expected = multiplyMatrices(
      singleQubitGateMatrix({ type: "RZ", qubit: 0, angleRadians: Math.PI / 2 }),
      singleQubitGateMatrix({ type: "H", qubit: 0 }),
    );
    const reversed = multiplyMatrices(
      singleQubitGateMatrix({ type: "H", qubit: 0 }),
      singleQubitGateMatrix({ type: "RZ", qubit: 0, angleRadians: Math.PI / 2 }),
    );

    expect(maxEntryDifference(reconstructed, expected)).toBeLessThan(1e-12);
    expect(maxEntryDifference(reconstructed, reversed)).toBeGreaterThan(0.5);

    const compiled = compileSingleQubitUnitary(reconstructed);
    expect(compiled.ok).toBe(true);
    if (compiled.ok) {
      expect(compiled.result.verification.equivalenceQuality).toBe(
        "exact-within-tolerance",
      );
      expect(compiled.result.steps[2].detail).toMatch(/multiplies on the left/i);
    }
  });

  it("supports optional simplified native basis conversion for fixed single-qubit gates", () => {
    const phasedHadamard = createUnitaryMatrix(
      1,
      scaleMatrix(SINGLE_QUBIT_UNITARIES.H(), expI(0.75)).entries,
    );
    const res = compileSingleQubitUnitary(phasedHadamard, { basis: "simplified" });
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.result.decomposition.operations).toEqual([{ type: "H", qubit: 0 }]);
      expect(res.result.metrics).toEqual({
        gateCount: 1,
        circuitDepth: 1,
        rotationCount: 0,
      });
      expect(res.result.verification.isExactMatrixMatch).toBe(false);
      expect(res.result.verification.isEquivalentUpToGlobalPhase).toBe(true);
      expect(res.result.verification.equivalenceQuality).toBe("exact-within-tolerance");
    }

    const eyeRes = compileSingleQubitUnitary(SINGLE_QUBIT_UNITARIES.I(), {
      basis: "simplified",
    });
    expect(eyeRes.ok).toBe(true);
    if (eyeRes.ok) {
      expect(eyeRes.result.decomposition.operations).toEqual([]);
    }
  });

  it("rejects CNOT or mismatched qubit indices during single-qubit reconstruction", () => {
    expect(() =>
      reconstructSingleQubitMatrix([{ type: "CNOT", controlQubit: 0, targetQubit: 1 }]),
    ).toThrow(RangeError);
    expect(() => reconstructSingleQubitMatrix([{ type: "H", qubit: 1 }], 0)).toThrow(
      RangeError,
    );
    expect(() =>
      singleQubitGateMatrix({ type: "RX", qubit: 0, angleRadians: Number.NaN }),
    ).toThrow(RangeError);
  });

  it("distinguishes exact matrix equality from global-phase equivalence in comparison helper", () => {
    const h = SINGLE_QUBIT_UNITARIES.H();
    const negatedH = createUnitaryMatrix(1, scaleMatrix(h, complex(-1, 0)).entries);
    const comparison = compareMatricesUpToGlobalPhase(negatedH, h);
    expect(comparison.isExactMatrixMatch).toBe(false);
    expect(comparison.isEquivalentUpToGlobalPhase).toBe(true);
    expect(comparison.globalPhase.real).toBeCloseTo(-1, 12);
    expect(comparison.globalPhase.imaginary).toBeCloseTo(0, 12);
    expect(comparison.equivalenceQuality).toBe("exact-within-tolerance");
  });
});
