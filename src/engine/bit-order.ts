function validateQubitCount(qubitCount: number): void {
  if (!Number.isInteger(qubitCount) || qubitCount < 1 || qubitCount > 53) {
    throw new RangeError("qubitCount must be an integer from 1 through 53.");
  }
}

function validateQubitIndex(qubitIndex: number, qubitCount: number): void {
  if (!Number.isInteger(qubitIndex) || qubitIndex < 0 || qubitIndex >= qubitCount) {
    throw new RangeError(
      `Qubit index must be an integer from 0 through ${qubitCount - 1}.`,
    );
  }
}

function validateBasisIndex(index: number, qubitCount: number): void {
  if (!Number.isSafeInteger(index) || index < 0 || index >= 2 ** qubitCount) {
    throw new RangeError(
      `Basis index must be a safe integer in the range [0, ${2 ** qubitCount - 1}].`,
    );
  }
}

/**
 * Converts bits ordered [q0, q1, ...] into the computational basis index.
 * Qubit 0 is the least-significant bit.
 */
export function basisIndexFromBits(bits: readonly number[]): number {
  validateQubitCount(bits.length);

  let index = 0;
  for (let qubit = 0; qubit < bits.length; qubit += 1) {
    const bit = bits[qubit];
    if (bit !== 0 && bit !== 1) {
      throw new RangeError(`Bit at qubit ${qubit} must be 0 or 1.`);
    }
    index += bit * 2 ** qubit;
  }

  return index;
}

/**
 * Returns bits in qubit order [q0, q1, ...], least-significant first.
 */
export function bitsFromBasisIndex(index: number, qubitCount: number): number[] {
  validateQubitCount(qubitCount);
  validateBasisIndex(index, qubitCount);

  return Array.from(
    { length: qubitCount },
    (_, qubit) => Math.floor(index / 2 ** qubit) % 2,
  );
}

/**
 * Formats basis labels and measurement outcomes as |q(n-1)...q1q0>,
 * with q(n-1) on the left and q0 on the right.
 */
export function formatBasisBitstring(index: number, qubitCount: number): string {
  return bitsFromBasisIndex(index, qubitCount).reverse().join("");
}

/** Measurement outcomes use exactly the same displayed order as basis labels. */
export function formatMeasurementBitstring(index: number, qubitCount: number): string {
  return formatBasisBitstring(index, qubitCount);
}

/**
 * Applies CNOT to a computational basis index without changing the project's
 * convention: control and target are zero-based qubit indices, with q0 LSB.
 */
export function applyCnotToBasisIndex(
  index: number,
  controlQubit: number,
  targetQubit: number,
  qubitCount: number,
): number {
  validateQubitCount(qubitCount);
  validateBasisIndex(index, qubitCount);
  validateQubitIndex(controlQubit, qubitCount);
  validateQubitIndex(targetQubit, qubitCount);

  if (controlQubit === targetQubit) {
    throw new RangeError("CNOT control and target qubits must be different.");
  }

  const controlBit = Math.floor(index / 2 ** controlQubit) % 2;
  if (controlBit === 0) {
    return index;
  }

  const targetMask = 2 ** targetQubit;
  const targetBit = Math.floor(index / targetMask) % 2;
  return targetBit === 0 ? index + targetMask : index - targetMask;
}
