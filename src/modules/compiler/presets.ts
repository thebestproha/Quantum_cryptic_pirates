import type { UnitaryMatrix } from "../../types";
import {
  COMPLEX_ONE,
  COMPLEX_ZERO,
  complex,
  createUnitaryMatrix,
  expI,
  singleQubitGateMatrix,
} from "./complex-matrix";

/**
 * Standard single-qubit unitary matrices using the shared row-major convention.
 */
export const SINGLE_QUBIT_UNITARIES = {
  I: (): UnitaryMatrix =>
    createUnitaryMatrix(1, [
      [COMPLEX_ONE, COMPLEX_ZERO],
      [COMPLEX_ZERO, COMPLEX_ONE],
    ]),
  H: (): UnitaryMatrix => singleQubitGateMatrix({ type: "H", qubit: 0 }),
  X: (): UnitaryMatrix => singleQubitGateMatrix({ type: "X", qubit: 0 }),
  Y: (): UnitaryMatrix => singleQubitGateMatrix({ type: "Y", qubit: 0 }),
  Z: (): UnitaryMatrix => singleQubitGateMatrix({ type: "Z", qubit: 0 }),
  S: (): UnitaryMatrix =>
    createUnitaryMatrix(1, [
      [COMPLEX_ONE, COMPLEX_ZERO],
      [COMPLEX_ZERO, complex(0, 1)],
    ]),
  T: (): UnitaryMatrix =>
    createUnitaryMatrix(1, [
      [COMPLEX_ONE, COMPLEX_ZERO],
      [COMPLEX_ZERO, expI(Math.PI / 4)],
    ]),
  RX: (angleRadians: number): UnitaryMatrix =>
    singleQubitGateMatrix({ type: "RX", qubit: 0, angleRadians }),
  RY: (angleRadians: number): UnitaryMatrix =>
    singleQubitGateMatrix({ type: "RY", qubit: 0, angleRadians }),
  RZ: (angleRadians: number): UnitaryMatrix =>
    singleQubitGateMatrix({ type: "RZ", qubit: 0, angleRadians }),
} as const;
