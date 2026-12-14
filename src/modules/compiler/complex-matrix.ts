import type {
  ComplexMatrix,
  ComplexNumber,
  QuantumGate,
  UnitaryMatrix,
} from "../../types";

export const COMPLEX_ZERO: ComplexNumber = Object.freeze({ real: 0, imaginary: 0 });
export const COMPLEX_ONE: ComplexNumber = Object.freeze({ real: 1, imaginary: 0 });

export function complex(real: number, imaginary = 0): ComplexNumber {
  return { real, imaginary };
}

export function isFiniteComplex(value: ComplexNumber): boolean {
  return Number.isFinite(value.real) && Number.isFinite(value.imaginary);
}

export function addComplex(a: ComplexNumber, b: ComplexNumber): ComplexNumber {
  return { real: a.real + b.real, imaginary: a.imaginary + b.imaginary };
}

export function subtractComplex(a: ComplexNumber, b: ComplexNumber): ComplexNumber {
  return { real: a.real - b.real, imaginary: a.imaginary - b.imaginary };
}

export function multiplyComplex(a: ComplexNumber, b: ComplexNumber): ComplexNumber {
  return {
    real: a.real * b.real - a.imaginary * b.imaginary,
    imaginary: a.real * b.imaginary + a.imaginary * b.real,
  };
}

export function scaleComplex(a: ComplexNumber, factor: number): ComplexNumber {
  return { real: a.real * factor, imaginary: a.imaginary * factor };
}

export function conjugateComplex(a: ComplexNumber): ComplexNumber {
  return { real: a.real, imaginary: -a.imaginary };
}

export function magnitudeSquared(a: ComplexNumber): number {
  return a.real * a.real + a.imaginary * a.imaginary;
}

export function magnitude(a: ComplexNumber): number {
  return Math.hypot(a.real, a.imaginary);
}

export function expI(angleRadians: number): ComplexNumber {
  return { real: Math.cos(angleRadians), imaginary: Math.sin(angleRadians) };
}

/**
 * Wraps an angle in radians to the half-open interval (-pi, pi].
 */
export function wrapAngleRadians(angleRadians: number): number {
  const twoPi = 2 * Math.PI;
  let wrapped = (angleRadians + Math.PI) % twoPi;
  if (wrapped <= 0) {
    wrapped += twoPi;
  }
  const result = wrapped - Math.PI;
  return Object.is(result, -0) ? 0 : result;
}

export function createUnitaryMatrix(
  qubitCount: number,
  entries: readonly (readonly ComplexNumber[])[],
): UnitaryMatrix {
  return {
    qubitCount,
    rows: entries.length,
    columns: entries[0]?.length ?? 0,
    entries: entries.map((row) => row.map((cell) => ({ ...cell }))),
  };
}

export function multiplyMatrices(a: ComplexMatrix, b: ComplexMatrix): ComplexMatrix {
  if (a.columns !== b.rows) {
    throw new RangeError(
      `Cannot multiply ${a.rows}x${a.columns} matrix by ${b.rows}x${b.columns} matrix.`,
    );
  }

  const entries: ComplexNumber[][] = [];
  for (let row = 0; row < a.rows; row += 1) {
    const rowEntries: ComplexNumber[] = [];
    for (let col = 0; col < b.columns; col += 1) {
      let sum = COMPLEX_ZERO;
      for (let k = 0; k < a.columns; k += 1) {
        sum = addComplex(sum, multiplyComplex(a.entries[row][k], b.entries[k][col]));
      }
      rowEntries.push(sum);
    }
    entries.push(rowEntries);
  }

  return { rows: a.rows, columns: b.columns, entries };
}

export function scaleMatrix(
  matrix: ComplexMatrix,
  scalar: ComplexNumber,
): ComplexMatrix {
  return {
    rows: matrix.rows,
    columns: matrix.columns,
    entries: matrix.entries.map((row) =>
      row.map((entry) => multiplyComplex(scalar, entry)),
    ),
  };
}

export function conjugateTranspose(matrix: ComplexMatrix): ComplexMatrix {
  const entries: ComplexNumber[][] = Array.from({ length: matrix.columns }, (_, col) =>
    Array.from({ length: matrix.rows }, (__, row) =>
      conjugateComplex(matrix.entries[row][col]),
    ),
  );
  return {
    rows: matrix.columns,
    columns: matrix.rows,
    entries,
  };
}

export function identityMatrix(size: number): ComplexMatrix {
  const entries: ComplexNumber[][] = Array.from({ length: size }, (_, row) =>
    Array.from({ length: size }, (__, col) =>
      row === col ? COMPLEX_ONE : COMPLEX_ZERO,
    ),
  );
  return { rows: size, columns: size, entries };
}

export function maxEntryDifference(a: ComplexMatrix, b: ComplexMatrix): number {
  if (a.rows !== b.rows || a.columns !== b.columns) {
    throw new RangeError("Matrices must have identical dimensions to compare.");
  }

  let maxDiff = 0;
  for (let row = 0; row < a.rows; row += 1) {
    for (let col = 0; col < a.columns; col += 1) {
      const diff = magnitude(subtractComplex(a.entries[row][col], b.entries[row][col]));
      if (diff > maxDiff) {
        maxDiff = diff;
      }
    }
  }
  return maxDiff;
}

/**
 * Computes max entrywise error across both U†U - I and UU† - I.
 */
export function computeUnitarityError(matrix: ComplexMatrix): number {
  const dagger = conjugateTranspose(matrix);
  const ident = identityMatrix(matrix.rows);
  const leftProduct = multiplyMatrices(dagger, matrix);
  const rightProduct = multiplyMatrices(matrix, dagger);
  return Math.max(
    maxEntryDifference(leftProduct, ident),
    maxEntryDifference(rightProduct, ident),
  );
}

/**
 * Returns the canonical 2x2 unitary matrix for a supported single-qubit gate.
 * Rejects CNOT because CNOT requires at least two qubits.
 */
export function singleQubitGateMatrix(gate: QuantumGate): UnitaryMatrix {
  if (gate.type === "CNOT") {
    throw new RangeError(
      "CNOT is a two-qubit gate and has no 2x2 single-qubit matrix representation.",
    );
  }

  switch (gate.type) {
    case "H": {
      const invSqrt2 = Math.SQRT1_2;
      return createUnitaryMatrix(1, [
        [complex(invSqrt2), complex(invSqrt2)],
        [complex(invSqrt2), complex(-invSqrt2)],
      ]);
    }
    case "X":
      return createUnitaryMatrix(1, [
        [COMPLEX_ZERO, COMPLEX_ONE],
        [COMPLEX_ONE, COMPLEX_ZERO],
      ]);
    case "Y":
      return createUnitaryMatrix(1, [
        [COMPLEX_ZERO, complex(0, -1)],
        [complex(0, 1), COMPLEX_ZERO],
      ]);
    case "Z":
      return createUnitaryMatrix(1, [
        [COMPLEX_ONE, COMPLEX_ZERO],
        [COMPLEX_ZERO, complex(-1)],
      ]);
    case "RX": {
      if (!Number.isFinite(gate.angleRadians)) {
        throw new RangeError("RX angleRadians must be finite.");
      }
      const half = gate.angleRadians / 2;
      const c = Math.cos(half);
      const s = Math.sin(half);
      return createUnitaryMatrix(1, [
        [complex(c), complex(0, -s)],
        [complex(0, -s), complex(c)],
      ]);
    }
    case "RY": {
      if (!Number.isFinite(gate.angleRadians)) {
        throw new RangeError("RY angleRadians must be finite.");
      }
      const half = gate.angleRadians / 2;
      const c = Math.cos(half);
      const s = Math.sin(half);
      return createUnitaryMatrix(1, [
        [complex(c), complex(-s)],
        [complex(s), complex(c)],
      ]);
    }
    case "RZ": {
      if (!Number.isFinite(gate.angleRadians)) {
        throw new RangeError("RZ angleRadians must be finite.");
      }
      const half = gate.angleRadians / 2;
      return createUnitaryMatrix(1, [
        [expI(-half), COMPLEX_ZERO],
        [COMPLEX_ZERO, expI(half)],
      ]);
    }
  }
}

/**
 * Reconstructs the 2x2 unitary matrix for a single-qubit operation sequence.
 *
 * Operations execute in array order (index 0 first), so later operations
 * multiply on the left: U_total = U_{n-1} * ... * U_1 * U_0.
 */
export function reconstructSingleQubitMatrix(
  operations: readonly QuantumGate[],
  expectedQubit?: number,
): UnitaryMatrix {
  let current: ComplexMatrix = identityMatrix(2);

  for (let index = 0; index < operations.length; index += 1) {
    const gate = operations[index];
    if (gate.type === "CNOT") {
      throw new RangeError(
        `Operation ${index} is CNOT, which cannot be reconstructed as a single-qubit 2x2 matrix.`,
      );
    }
    if (expectedQubit !== undefined && gate.qubit !== expectedQubit) {
      throw new RangeError(
        `Operation ${index} targets qubit ${gate.qubit}, expected qubit ${expectedQubit}.`,
      );
    }
    const gateMatrix = singleQubitGateMatrix(gate);
    current = multiplyMatrices(gateMatrix, current);
  }

  return createUnitaryMatrix(1, current.entries);
}

/**
 * Computes the Frobenius inner product Tr(candidate† * target) to find the
 * optimal unit-magnitude global phase g such that `target ≈ g * candidate`.
 */
export function estimateGlobalPhase(
  target: ComplexMatrix,
  candidate: ComplexMatrix,
): ComplexNumber {
  if (target.rows !== candidate.rows || target.columns !== candidate.columns) {
    throw new RangeError("Matrices must have identical dimensions.");
  }

  let innerProduct = COMPLEX_ZERO;
  for (let row = 0; row < target.rows; row += 1) {
    for (let col = 0; col < target.columns; col += 1) {
      innerProduct = addComplex(
        innerProduct,
        multiplyComplex(
          conjugateComplex(candidate.entries[row][col]),
          target.entries[row][col],
        ),
      );
    }
  }

  const norm = magnitude(innerProduct);
  if (norm === 0) {
    return COMPLEX_ONE;
  }
  return scaleComplex(innerProduct, 1 / norm);
}
