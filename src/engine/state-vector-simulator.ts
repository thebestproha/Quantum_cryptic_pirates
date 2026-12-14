import { formatMeasurementBitstring } from "./bit-order";
import type {
  BlochSphereInput,
  Circuit,
  ComplexMatrix,
  ComplexNumber,
  MeasurementRequest,
  MeasurementResult,
  QuantumGate,
  QuantumSimulator,
  QuantumState,
  SimulationError,
  SimulationRequest,
  SimulationResponse,
} from "../types";

export const MAX_SIMULATED_QUBITS = 16;
const STATE_NORM_TOLERANCE = 1e-8;
const ZERO_VECTOR_TOLERANCE = 1e-12;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isComplexNumber(value: unknown): value is ComplexNumber {
  return (
    isRecord(value) &&
    typeof value.real === "number" &&
    Number.isFinite(value.real) &&
    typeof value.imaginary === "number" &&
    Number.isFinite(value.imaginary)
  );
}

function isQuantumState(value: unknown): value is QuantumState {
  if (
    !isRecord(value) ||
    typeof value.qubitCount !== "number" ||
    !Number.isSafeInteger(value.qubitCount) ||
    value.qubitCount < 1 ||
    value.qubitCount > MAX_SIMULATED_QUBITS ||
    !Array.isArray(value.amplitudes) ||
    value.amplitudes.length !== 2 ** value.qubitCount
  ) {
    return false;
  }

  for (let index = 0; index < value.amplitudes.length; index += 1) {
    if (!isComplexNumber(value.amplitudes[index])) {
      return false;
    }
  }
  return true;
}

function isQuantumGate(value: unknown): value is QuantumGate {
  if (!isRecord(value) || typeof value.type !== "string") {
    return false;
  }

  if (value.type === "CNOT") {
    return (
      typeof value.controlQubit === "number" &&
      Number.isSafeInteger(value.controlQubit) &&
      typeof value.targetQubit === "number" &&
      Number.isSafeInteger(value.targetQubit)
    );
  }

  if (value.type === "RX" || value.type === "RY" || value.type === "RZ") {
    return (
      typeof value.qubit === "number" &&
      Number.isSafeInteger(value.qubit) &&
      typeof value.angleRadians === "number" &&
      Number.isFinite(value.angleRadians)
    );
  }

  return (
    (value.type === "H" ||
      value.type === "X" ||
      value.type === "Y" ||
      value.type === "Z") &&
    typeof value.qubit === "number" &&
    Number.isSafeInteger(value.qubit)
  );
}

function isCircuit(value: unknown): value is Circuit {
  if (
    !isRecord(value) ||
    typeof value.qubitCount !== "number" ||
    !Number.isSafeInteger(value.qubitCount) ||
    !Array.isArray(value.operations)
  ) {
    return false;
  }

  for (let index = 0; index < value.operations.length; index += 1) {
    const operation = value.operations[index];
    if (!isRecord(operation) || !isQuantumGate(operation.gate)) {
      return false;
    }
  }
  return true;
}

function invalidState(message: string): SimulationError {
  return { code: "INVALID_STATE", message };
}

function invalidCircuit(message: string): SimulationError {
  return { code: "INVALID_CIRCUIT", message };
}

function stateNorm(amplitudes: readonly ComplexNumber[]): number {
  return Math.sqrt(
    amplitudes.reduce(
      (sum, amplitude) =>
        sum +
        amplitude.real * amplitude.real +
        amplitude.imaginary * amplitude.imaginary,
      0,
    ),
  );
}

function validateState(
  state: unknown,
  expectedQubitCount?: number,
): { readonly state: QuantumState; readonly norm: number } | SimulationError {
  if (!isQuantumState(state)) {
    return invalidState(
      "State must contain finite complex amplitudes and a qubit count.",
    );
  }

  if (
    state.qubitCount < 1 ||
    state.qubitCount > MAX_SIMULATED_QUBITS ||
    (expectedQubitCount !== undefined && state.qubitCount !== expectedQubitCount)
  ) {
    return invalidState(
      expectedQubitCount === undefined
        ? `State qubitCount must be between 1 and ${MAX_SIMULATED_QUBITS}.`
        : `Initial state must contain exactly ${expectedQubitCount} qubits.`,
    );
  }

  const expectedLength = 2 ** state.qubitCount;
  if (state.amplitudes.length !== expectedLength) {
    return invalidState(
      `State must contain exactly ${expectedLength} amplitudes for ${state.qubitCount} qubits.`,
    );
  }

  const norm = stateNorm(state.amplitudes);
  if (
    !Number.isFinite(norm) ||
    norm <= ZERO_VECTOR_TOLERANCE ||
    Math.abs(norm - 1) > STATE_NORM_TOLERANCE
  ) {
    return invalidState(
      `State must be normalized (amplitude norm is ${Number.isFinite(norm) ? norm : "not finite"}).`,
    );
  }

  return { state, norm };
}

function normalizeAmplitudes(
  amplitudes: readonly ComplexNumber[],
  norm = stateNorm(amplitudes),
): ComplexNumber[] {
  return amplitudes.map((amplitude) => ({
    real: amplitude.real / norm,
    imaginary: amplitude.imaginary / norm,
  }));
}

function validateGate(gate: QuantumGate, qubitCount: number): SimulationError | null {
  if (gate.type === "CNOT") {
    if (
      gate.controlQubit < 0 ||
      gate.controlQubit >= qubitCount ||
      gate.targetQubit < 0 ||
      gate.targetQubit >= qubitCount ||
      gate.controlQubit === gate.targetQubit
    ) {
      return invalidCircuit(
        "CNOT control and target must be distinct qubits within the circuit.",
      );
    }
    return null;
  }

  if (gate.qubit < 0 || gate.qubit >= qubitCount) {
    return invalidCircuit(
      `Gate ${gate.type} targets q${gate.qubit}, outside the ${qubitCount}-qubit circuit.`,
    );
  }

  if (
    (gate.type === "RX" || gate.type === "RY" || gate.type === "RZ") &&
    !Number.isFinite(gate.angleRadians)
  ) {
    return invalidCircuit(`${gate.type} angleRadians must be finite.`);
  }

  return null;
}

function multiplyByI(value: ComplexNumber): ComplexNumber {
  return { real: -value.imaginary, imaginary: value.real };
}

function multiplyByMinusI(value: ComplexNumber): ComplexNumber {
  return { real: value.imaginary, imaginary: -value.real };
}

function applySingleQubitGate(
  amplitudes: ComplexNumber[],
  gate: Exclude<QuantumGate, { readonly type: "CNOT" }>,
): void {
  const stride = 2 ** gate.qubit;
  const blockSize = stride * 2;
  const invSqrt2 = Math.SQRT1_2;
  const halfAngle =
    gate.type === "RX" || gate.type === "RY" || gate.type === "RZ"
      ? gate.angleRadians / 2
      : 0;
  const cosine = Math.cos(halfAngle);
  const sine = Math.sin(halfAngle);
  const phaseZero = { real: cosine, imaginary: -sine };
  const phaseOne = { real: cosine, imaginary: sine };

  for (let blockStart = 0; blockStart < amplitudes.length; blockStart += blockSize) {
    for (let offset = 0; offset < stride; offset += 1) {
      const zeroIndex = blockStart + offset;
      const oneIndex = zeroIndex + stride;
      const zero = amplitudes[zeroIndex];
      const one = amplitudes[oneIndex];

      switch (gate.type) {
        case "H":
          amplitudes[zeroIndex] = {
            real: (zero.real + one.real) * invSqrt2,
            imaginary: (zero.imaginary + one.imaginary) * invSqrt2,
          };
          amplitudes[oneIndex] = {
            real: (zero.real - one.real) * invSqrt2,
            imaginary: (zero.imaginary - one.imaginary) * invSqrt2,
          };
          break;
        case "X":
          amplitudes[zeroIndex] = one;
          amplitudes[oneIndex] = zero;
          break;
        case "Y":
          amplitudes[zeroIndex] = multiplyByMinusI(one);
          amplitudes[oneIndex] = multiplyByI(zero);
          break;
        case "Z":
          amplitudes[zeroIndex] = zero;
          amplitudes[oneIndex] = {
            real: -one.real,
            imaginary: -one.imaginary,
          };
          break;
        case "RX":
          amplitudes[zeroIndex] = {
            real: cosine * zero.real + sine * one.imaginary,
            imaginary: cosine * zero.imaginary - sine * one.real,
          };
          amplitudes[oneIndex] = {
            real: cosine * one.real + sine * zero.imaginary,
            imaginary: cosine * one.imaginary - sine * zero.real,
          };
          break;
        case "RY":
          amplitudes[zeroIndex] = {
            real: cosine * zero.real - sine * one.real,
            imaginary: cosine * zero.imaginary - sine * one.imaginary,
          };
          amplitudes[oneIndex] = {
            real: sine * zero.real + cosine * one.real,
            imaginary: sine * zero.imaginary + cosine * one.imaginary,
          };
          break;
        case "RZ":
          amplitudes[zeroIndex] = {
            real: phaseZero.real * zero.real - phaseZero.imaginary * zero.imaginary,
            imaginary:
              phaseZero.real * zero.imaginary + phaseZero.imaginary * zero.real,
          };
          amplitudes[oneIndex] = {
            real: phaseOne.real * one.real - phaseOne.imaginary * one.imaginary,
            imaginary: phaseOne.real * one.imaginary + phaseOne.imaginary * one.real,
          };
          break;
      }
    }
  }
}

function applyCnot(
  amplitudes: ComplexNumber[],
  controlQubit: number,
  targetQubit: number,
): void {
  const controlMask = 2 ** controlQubit;
  const targetMask = 2 ** targetQubit;

  for (let index = 0; index < amplitudes.length; index += 1) {
    const controlIsOne = Math.floor(index / controlMask) % 2 === 1;
    const targetIsZero = Math.floor(index / targetMask) % 2 === 0;
    if (controlIsOne && targetIsZero) {
      const targetIndex = index + targetMask;
      [amplitudes[index], amplitudes[targetIndex]] = [
        amplitudes[targetIndex],
        amplitudes[index],
      ];
    }
  }
}

function normalizeAfterGate(
  amplitudes: ComplexNumber[],
  operationIndex: number,
): SimulationError | null {
  const norm = stateNorm(amplitudes);
  if (!Number.isFinite(norm) || norm <= ZERO_VECTOR_TOLERANCE) {
    return {
      code: "NUMERICAL_FAILURE",
      message: "Gate application produced an invalid state norm.",
      operationIndex,
    };
  }
  if (Math.abs(norm - 1) > STATE_NORM_TOLERANCE) {
    return {
      code: "NUMERICAL_FAILURE",
      message: `Gate application changed state norm to ${norm}.`,
      operationIndex,
    };
  }

  if (norm !== 1) {
    for (let index = 0; index < amplitudes.length; index += 1) {
      amplitudes[index] = {
        real: amplitudes[index].real / norm,
        imaginary: amplitudes[index].imaginary / norm,
      };
    }
  }
  return null;
}

function cloneState(state: QuantumState): QuantumState {
  return {
    qubitCount: state.qubitCount,
    amplitudes: state.amplitudes.map((amplitude) => ({ ...amplitude })),
  };
}

export class StateVectorSimulator implements QuantumSimulator {
  simulate(request: SimulationRequest): SimulationResponse {
    if (!isRecord(request) || !isCircuit(request.circuit)) {
      return {
        ok: false,
        error: invalidCircuit("Simulation request must contain a valid circuit."),
      };
    }

    const { circuit } = request;
    if (circuit.qubitCount < 1 || circuit.qubitCount > MAX_SIMULATED_QUBITS) {
      return {
        ok: false,
        error: invalidCircuit(
          `Circuit qubitCount must be between 1 and ${MAX_SIMULATED_QUBITS}.`,
        ),
      };
    }

    const dimension = 2 ** circuit.qubitCount;
    let amplitudes: ComplexNumber[];
    if (request.initialState === undefined) {
      amplitudes = Array.from({ length: dimension }, (_, index) => ({
        real: index === 0 ? 1 : 0,
        imaginary: 0,
      }));
    } else {
      const validation = validateState(request.initialState, circuit.qubitCount);
      if ("code" in validation) {
        return { ok: false, error: validation };
      }
      amplitudes = normalizeAmplitudes(validation.state.amplitudes, validation.norm);
    }

    const stepStates: QuantumState[] = [];
    for (
      let operationIndex = 0;
      operationIndex < circuit.operations.length;
      operationIndex += 1
    ) {
      const gate = circuit.operations[operationIndex].gate;
      const gateError = validateGate(gate, circuit.qubitCount);
      if (gateError) {
        return {
          ok: false,
          error: { ...gateError, operationIndex },
        };
      }

      if (gate.type === "CNOT") {
        applyCnot(amplitudes, gate.controlQubit, gate.targetQubit);
      } else {
        applySingleQubitGate(amplitudes, gate);
      }

      const normError = normalizeAfterGate(amplitudes, operationIndex);
      if (normError) {
        return { ok: false, error: normError };
      }

      stepStates.push({
        qubitCount: circuit.qubitCount,
        amplitudes: amplitudes.map((amplitude) => ({ ...amplitude })),
      });
    }

    return {
      ok: true,
      result: {
        state: { qubitCount: circuit.qubitCount, amplitudes },
        stepStates,
      },
    };
  }
}

export const quantumSimulator: QuantumSimulator = new StateVectorSimulator();

export function sampleMeasurements(
  request: MeasurementRequest,
  random: () => number = Math.random,
): MeasurementResult {
  if (!isRecord(request)) {
    throw new RangeError("Measurement request must contain a state and shot count.");
  }
  const validation = validateState(request.state);
  if ("code" in validation) {
    throw new RangeError(validation.message);
  }
  if (!Number.isSafeInteger(request.shots) || request.shots < 1) {
    throw new RangeError("Measurement shots must be a positive safe integer.");
  }
  if (typeof random !== "function") {
    throw new RangeError("Measurement random source must be a function.");
  }

  const amplitudes = normalizeAmplitudes(validation.state.amplitudes, validation.norm);
  const probabilities = amplitudes.map(
    (amplitude) =>
      amplitude.real * amplitude.real + amplitude.imaginary * amplitude.imaginary,
  );
  const formattedProbabilities: Record<string, number> = {};
  const counts: Record<string, number> = {};
  for (let index = 0; index < probabilities.length; index += 1) {
    const key = formatMeasurementBitstring(index, validation.state.qubitCount);
    formattedProbabilities[key] = probabilities[index];
    counts[key] = 0;
  }

  for (let shot = 0; shot < request.shots; shot += 1) {
    const draw = random();
    if (!Number.isFinite(draw) || draw < 0 || draw >= 1) {
      throw new RangeError("Measurement random source must return values in [0, 1).");
    }

    let cumulativeProbability = 0;
    let selectedIndex = probabilities.length - 1;
    for (let index = 0; index < probabilities.length; index += 1) {
      cumulativeProbability += probabilities[index];
      if (draw < cumulativeProbability) {
        selectedIndex = index;
        break;
      }
    }
    const key = formatMeasurementBitstring(selectedIndex, validation.state.qubitCount);
    counts[key] += 1;
  }

  return {
    shotCount: request.shots,
    counts,
    probabilities: formattedProbabilities,
  };
}

export interface ReducedDensityMatrixResult {
  readonly qubitIndex: number;
  readonly matrix: ComplexMatrix;
  readonly purity: number;
  readonly vonNeumannEntropy: number;
  readonly isSeparable: boolean;
}

function computeReducedDensityEntries(
  state: QuantumState,
  qubitIndex: number,
): readonly (readonly ComplexNumber[])[] {
  const stride = 2 ** qubitIndex;
  const blockSize = stride * 2;
  let rho00 = 0;
  let rho11 = 0;
  let rho01Real = 0;
  let rho01Imaginary = 0;

  for (
    let blockStart = 0;
    blockStart < state.amplitudes.length;
    blockStart += blockSize
  ) {
    for (let offset = 0; offset < stride; offset += 1) {
      const amplitudeZero = state.amplitudes[blockStart + offset];
      const amplitudeOne = state.amplitudes[blockStart + offset + stride];
      rho00 +=
        amplitudeZero.real * amplitudeZero.real +
        amplitudeZero.imaginary * amplitudeZero.imaginary;
      rho11 +=
        amplitudeOne.real * amplitudeOne.real +
        amplitudeOne.imaginary * amplitudeOne.imaginary;
      const product = multiplyComplex(amplitudeZero, {
        real: amplitudeOne.real,
        imaginary: -amplitudeOne.imaginary,
      });
      rho01Real += product.real;
      rho01Imaginary += product.imaginary;
    }
  }

  return [
    [
      { real: rho00, imaginary: 0 },
      { real: rho01Real, imaginary: rho01Imaginary },
    ],
    [
      { real: rho01Real, imaginary: -rho01Imaginary },
      { real: rho11, imaginary: 0 },
    ],
  ];
}

function multiplyComplex(a: ComplexNumber, b: ComplexNumber): ComplexNumber {
  return {
    real: a.real * b.real - a.imaginary * b.imaginary,
    imaginary: a.real * b.imaginary + a.imaginary * b.real,
  };
}

export function computeReducedDensityMatrix(
  state: QuantumState,
  qubitIndex: number,
): ReducedDensityMatrixResult {
  const validation = validateState(state);
  if ("code" in validation) {
    throw new RangeError(validation.message);
  }
  if (
    !Number.isSafeInteger(qubitIndex) ||
    qubitIndex < 0 ||
    qubitIndex >= state.qubitCount
  ) {
    throw new RangeError("qubitIndex must identify a qubit in the state.");
  }

  const entries = computeReducedDensityEntries(validation.state, qubitIndex);
  const [[rho00, rho01], [, rho11]] = entries;
  const purity =
    rho00.real * rho00.real +
    rho11.real * rho11.real +
    2 * (rho01.real * rho01.real + rho01.imaginary * rho01.imaginary);
  const discriminant = Math.sqrt(
    Math.max(
      0,
      (rho00.real - rho11.real) ** 2 +
        4 * (rho01.real * rho01.real + rho01.imaginary * rho01.imaginary),
    ),
  );
  const eigenvalues = [
    Math.max(0, Math.min(1, (1 + discriminant) / 2)),
    Math.max(0, Math.min(1, (1 - discriminant) / 2)),
  ];
  const vonNeumannEntropy = eigenvalues.reduce(
    (entropy, eigenvalue) =>
      eigenvalue > 0 ? entropy - eigenvalue * Math.log2(eigenvalue) : entropy,
    0,
  );

  return {
    qubitIndex,
    matrix: { rows: 2, columns: 2, entries },
    purity,
    vonNeumannEntropy,
    isSeparable: purity >= 1 - STATE_NORM_TOLERANCE,
  };
}

export function computeBlochSphereInput(
  state: QuantumState,
  qubitIndex: number,
): BlochSphereInput {
  const reduced = computeReducedDensityMatrix(state, qubitIndex);
  const [[rho00], [rho10, rho11]] = reduced.matrix.entries;
  const cleanCoordinate = (value: number) =>
    Math.abs(value) <= ZERO_VECTOR_TOLERANCE ? 0 : value;
  const x = cleanCoordinate(2 * rho10.real);
  const y = cleanCoordinate(2 * rho10.imaginary);
  const z = cleanCoordinate(rho00.real - rho11.real);
  const transverseNorm = Math.hypot(x, y);
  const norm = Math.hypot(transverseNorm, z);

  return {
    qubitIndex,
    coordinates: { x, y, z },
    thetaRadians: norm <= ZERO_VECTOR_TOLERANCE ? null : Math.atan2(transverseNorm, z),
    phiRadians: transverseNorm <= ZERO_VECTOR_TOLERANCE ? null : Math.atan2(y, x),
  };
}

export function createZeroState(qubitCount = 1): QuantumState {
  if (
    !Number.isSafeInteger(qubitCount) ||
    qubitCount < 1 ||
    qubitCount > MAX_SIMULATED_QUBITS
  ) {
    throw new RangeError(`qubitCount must be between 1 and ${MAX_SIMULATED_QUBITS}.`);
  }

  return {
    qubitCount,
    amplitudes: Array.from({ length: 2 ** qubitCount }, (_, index) => ({
      real: index === 0 ? 1 : 0,
      imaginary: 0,
    })),
  };
}

export function stateNormSquared(state: QuantumState): number {
  return state.amplitudes.reduce(
    (sum, amplitude) =>
      sum + amplitude.real * amplitude.real + amplitude.imaginary * amplitude.imaginary,
    0,
  );
}

export function cloneQuantumState(state: QuantumState): QuantumState {
  return cloneState(state);
}
