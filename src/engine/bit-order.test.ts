import { describe, expect, it } from "vitest";
import {
  applyCnotToBasisIndex,
  basisIndexFromBits,
  bitsFromBasisIndex,
  formatBasisBitstring,
  formatMeasurementBitstring,
} from "./bit-order";

describe("little-endian computational basis indexing", () => {
  it("maps two-qubit bits with q0 as the least-significant bit", () => {
    expect(basisIndexFromBits([1, 0])).toBe(1);
    expect(basisIndexFromBits([0, 1])).toBe(2);
    expect(bitsFromBasisIndex(1, 2)).toEqual([1, 0]);
    expect(formatBasisBitstring(1, 2)).toBe("01");
  });

  it("maps multi-qubit registers using the sum of each qubit bit weight", () => {
    expect(basisIndexFromBits([1, 0, 1, 1])).toBe(13);
    expect(bitsFromBasisIndex(13, 4)).toEqual([1, 0, 1, 1]);
    expect(formatBasisBitstring(13, 4)).toBe("1101");
  });

  it("uses the same displayed bit order for measurement outcomes", () => {
    expect(formatMeasurementBitstring(1, 3)).toBe("001");
  });

  it("flips the target bit only when the control bit is one", () => {
    expect(applyCnotToBasisIndex(1, 0, 1, 2)).toBe(3);
    expect(formatBasisBitstring(applyCnotToBasisIndex(1, 0, 1, 2), 2)).toBe("11");
    expect(applyCnotToBasisIndex(2, 0, 1, 2)).toBe(2);
    expect(applyCnotToBasisIndex(2, 1, 2, 3)).toBe(6);
    expect(formatBasisBitstring(applyCnotToBasisIndex(2, 1, 2, 3), 3)).toBe("110");
  });

  it("rejects invalid bits and invalid CNOT qubit pairs", () => {
    expect(() => basisIndexFromBits([0, 2])).toThrow(RangeError);
    expect(() => applyCnotToBasisIndex(0, 1, 1, 2)).toThrow(RangeError);
    expect(() => applyCnotToBasisIndex(0, 2, 0, 2)).toThrow(RangeError);
  });
});
