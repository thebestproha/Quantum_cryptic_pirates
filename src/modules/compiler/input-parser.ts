import type { ComplexNumber, QuantumGate, UnitaryMatrix } from "../../types";
import { createUnitaryMatrix } from "./complex-matrix";

export type CompilerPresetId =
  "I" | "H" | "X" | "Y" | "Z" | "S" | "T" | "RX" | "RY" | "RZ";

export interface MatrixCellDraft {
  readonly real: string;
  readonly imaginary: string;
}

export type MatrixGridDraft = readonly [
  readonly [MatrixCellDraft, MatrixCellDraft],
  readonly [MatrixCellDraft, MatrixCellDraft],
];

export interface CompilerPreset {
  readonly id: CompilerPresetId;
  readonly label: string;
  readonly description: string;
  readonly parameterized: boolean;
  readonly defaultAngle?: string;
}

export const COMPILER_PRESETS: readonly CompilerPreset[] = [
  { id: "I", label: "I", description: "Identity gate", parameterized: false },
  { id: "H", label: "H", description: "Hadamard gate", parameterized: false },
  { id: "X", label: "X", description: "Pauli-X (bit flip)", parameterized: false },
  { id: "Y", label: "Y", description: "Pauli-Y", parameterized: false },
  { id: "Z", label: "Z", description: "Pauli-Z (phase flip)", parameterized: false },
  { id: "S", label: "S", description: "Phase gate (pi/2)", parameterized: false },
  { id: "T", label: "T", description: "pi/8 gate (pi/4)", parameterized: false },
  {
    id: "RX",
    label: "RX(θ)",
    description: "X-axis rotation",
    parameterized: true,
    defaultAngle: "pi/2",
  },
  {
    id: "RY",
    label: "RY(θ)",
    description: "Y-axis rotation",
    parameterized: true,
    defaultAngle: "pi/2",
  },
  {
    id: "RZ",
    label: "RZ(θ)",
    description: "Z-axis rotation",
    parameterized: true,
    defaultAngle: "pi/2",
  },
] as const;

export type ParseScalarResult =
  | { readonly ok: true; readonly value: number }
  | { readonly ok: false; readonly error: string };

interface ParserCursor {
  readonly input: string;
  pos: number;
}

function skipWhitespace(cursor: ParserCursor): void {
  while (cursor.pos < cursor.input.length && /\s/.test(cursor.input[cursor.pos])) {
    cursor.pos += 1;
  }
}

function parseNumberLiteral(cursor: ParserCursor): ParseScalarResult {
  const start = cursor.pos;
  const slice = cursor.input.slice(start);
  const match = /^(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?/.exec(slice);
  if (!match) {
    return {
      ok: false,
      error: `Unexpected token at position ${cursor.pos + 1}.`,
    };
  }
  const value = Number(match[0]);
  if (!Number.isFinite(value)) {
    return { ok: false, error: "Numeric value overflows finite precision." };
  }
  cursor.pos += match[0].length;
  return { ok: true, value };
}

function parsePrimary(cursor: ParserCursor): ParseScalarResult {
  skipWhitespace(cursor);
  if (cursor.pos >= cursor.input.length) {
    return { ok: false, error: "Unexpected end of expression." };
  }

  const remaining = cursor.input.slice(cursor.pos).toLowerCase();

  if (remaining.startsWith("(")) {
    cursor.pos += 1;
    const inner = parseExpression(cursor);
    if (!inner.ok) {
      return inner;
    }
    skipWhitespace(cursor);
    if (cursor.input[cursor.pos] !== ")") {
      return { ok: false, error: "Missing closing parenthesis ')'." };
    }
    cursor.pos += 1;
    return inner;
  }

  if (remaining.startsWith("pi") && !/[a-z0-9_]/i.test(remaining[2] ?? "")) {
    cursor.pos += 2;
    return { ok: true, value: Math.PI };
  }

  if (remaining.startsWith("sqrt")) {
    cursor.pos += 4;
    skipWhitespace(cursor);
    if (cursor.input[cursor.pos] !== "(") {
      return { ok: false, error: "Expected '(' after sqrt." };
    }
    cursor.pos += 1;
    const arg = parseExpression(cursor);
    if (!arg.ok) {
      return arg;
    }
    skipWhitespace(cursor);
    if (cursor.input[cursor.pos] !== ")") {
      return { ok: false, error: "Missing closing ')' for sqrt(...)." };
    }
    cursor.pos += 1;
    if (arg.value < 0) {
      return { ok: false, error: "sqrt argument must be non-negative." };
    }
    return { ok: true, value: Math.sqrt(arg.value) };
  }

  return parseNumberLiteral(cursor);
}

function parseFactor(cursor: ParserCursor): ParseScalarResult {
  skipWhitespace(cursor);
  const ch = cursor.input[cursor.pos];
  if (ch === "+" || ch === "-") {
    cursor.pos += 1;
    const operand = parseFactor(cursor);
    if (!operand.ok) {
      return operand;
    }
    return { ok: true, value: ch === "-" ? -operand.value : operand.value };
  }
  return parsePrimary(cursor);
}

function parseTerm(cursor: ParserCursor): ParseScalarResult {
  let left = parseFactor(cursor);
  if (!left.ok) {
    return left;
  }

  while (true) {
    skipWhitespace(cursor);
    const op = cursor.input[cursor.pos];
    if (op !== "*" && op !== "/") {
      break;
    }
    cursor.pos += 1;
    const right = parseFactor(cursor);
    if (!right.ok) {
      return right;
    }
    if (op === "/") {
      if (right.value === 0) {
        return { ok: false, error: "Division by zero." };
      }
      left = { ok: true, value: left.value / right.value };
    } else {
      left = { ok: true, value: left.value * right.value };
    }
  }

  return left;
}

function parseExpression(cursor: ParserCursor): ParseScalarResult {
  let left = parseTerm(cursor);
  if (!left.ok) {
    return left;
  }

  while (true) {
    skipWhitespace(cursor);
    const op = cursor.input[cursor.pos];
    if (op !== "+" && op !== "-") {
      break;
    }
    cursor.pos += 1;
    const right = parseTerm(cursor);
    if (!right.ok) {
      return right;
    }
    left = {
      ok: true,
      value: op === "+" ? left.value + right.value : left.value - right.value,
    };
  }

  return left;
}

/**
 * Safely parses numeric expressions such as `0.70710678`, `1/sqrt(2)`, or `-pi/4`
 * without evaluating arbitrary JavaScript.
 */
export function parseScalarExpression(raw: string): ParseScalarResult {
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return {
      ok: false,
      error: "Enter a number or expression (e.g. 0, 1/sqrt(2), pi/2).",
    };
  }

  const cursor: ParserCursor = { input: trimmed, pos: 0 };
  const result = parseExpression(cursor);
  if (!result.ok) {
    return result;
  }

  skipWhitespace(cursor);
  if (cursor.pos < cursor.input.length) {
    return {
      ok: false,
      error: `Unexpected characters starting at "${cursor.input.slice(cursor.pos)}".`,
    };
  }

  if (!Number.isFinite(result.value)) {
    return { ok: false, error: "Result is not a finite number." };
  }

  return { ok: true, value: Object.is(result.value, -0) ? 0 : result.value };
}

function formatNumberDraft(value: number): string {
  const cleaned = Math.abs(value) < 1e-15 ? 0 : value;
  return Number(cleaned.toPrecision(15)).toString();
}

export function buildPresetGridDraft(
  presetId: CompilerPresetId,
  angleRadians = Math.PI / 2,
): MatrixGridDraft {
  switch (presetId) {
    case "I":
      return [
        [
          { real: "1", imaginary: "0" },
          { real: "0", imaginary: "0" },
        ],
        [
          { real: "0", imaginary: "0" },
          { real: "1", imaginary: "0" },
        ],
      ];
    case "H":
      return [
        [
          { real: "1/sqrt(2)", imaginary: "0" },
          { real: "1/sqrt(2)", imaginary: "0" },
        ],
        [
          { real: "1/sqrt(2)", imaginary: "0" },
          { real: "-1/sqrt(2)", imaginary: "0" },
        ],
      ];
    case "X":
      return [
        [
          { real: "0", imaginary: "0" },
          { real: "1", imaginary: "0" },
        ],
        [
          { real: "1", imaginary: "0" },
          { real: "0", imaginary: "0" },
        ],
      ];
    case "Y":
      return [
        [
          { real: "0", imaginary: "0" },
          { real: "0", imaginary: "-1" },
        ],
        [
          { real: "0", imaginary: "1" },
          { real: "0", imaginary: "0" },
        ],
      ];
    case "Z":
      return [
        [
          { real: "1", imaginary: "0" },
          { real: "0", imaginary: "0" },
        ],
        [
          { real: "0", imaginary: "0" },
          { real: "-1", imaginary: "0" },
        ],
      ];
    case "S":
      return [
        [
          { real: "1", imaginary: "0" },
          { real: "0", imaginary: "0" },
        ],
        [
          { real: "0", imaginary: "0" },
          { real: "0", imaginary: "1" },
        ],
      ];
    case "T":
      return [
        [
          { real: "1", imaginary: "0" },
          { real: "0", imaginary: "0" },
        ],
        [
          { real: "0", imaginary: "0" },
          { real: "1/sqrt(2)", imaginary: "1/sqrt(2)" },
        ],
      ];
    case "RX": {
      const c = formatNumberDraft(Math.cos(angleRadians / 2));
      const negS = formatNumberDraft(-Math.sin(angleRadians / 2));
      return [
        [
          { real: c, imaginary: "0" },
          { real: "0", imaginary: negS },
        ],
        [
          { real: "0", imaginary: negS },
          { real: c, imaginary: "0" },
        ],
      ];
    }
    case "RY": {
      const c = formatNumberDraft(Math.cos(angleRadians / 2));
      const s = formatNumberDraft(Math.sin(angleRadians / 2));
      const negS = formatNumberDraft(-Math.sin(angleRadians / 2));
      return [
        [
          { real: c, imaginary: "0" },
          { real: negS, imaginary: "0" },
        ],
        [
          { real: s, imaginary: "0" },
          { real: c, imaginary: "0" },
        ],
      ];
    }
    case "RZ": {
      const half = angleRadians / 2;
      const cosH = formatNumberDraft(Math.cos(half));
      const sinH = formatNumberDraft(Math.sin(half));
      const negSinH = formatNumberDraft(-Math.sin(half));
      return [
        [
          { real: cosH, imaginary: negSinH },
          { real: "0", imaginary: "0" },
        ],
        [
          { real: "0", imaginary: "0" },
          { real: cosH, imaginary: sinH },
        ],
      ];
    }
  }
}

export interface GridParseErrors {
  readonly cells: readonly [
    readonly [MatrixCellDraft | null, MatrixCellDraft | null],
    readonly [MatrixCellDraft | null, MatrixCellDraft | null],
  ];
  readonly summary: string | null;
}

export function parseMatrixGridDraft(
  grid: MatrixGridDraft,
):
  | { readonly ok: true; readonly matrix: UnitaryMatrix }
  | { readonly ok: false; readonly errors: GridParseErrors } {
  const parsedEntries: ComplexNumber[][] = [];
  const cellErrors: Array<Array<{ real: string; imaginary: string } | null>> = [
    [null, null],
    [null, null],
  ];
  let firstError: string | null = null;

  for (let row = 0; row < 2; row += 1) {
    const parsedRow: ComplexNumber[] = [];
    for (let col = 0; col < 2; col += 1) {
      const cell = grid[row][col];
      const realParsed = parseScalarExpression(cell.real);
      const imagParsed = parseScalarExpression(cell.imaginary);

      if (!realParsed.ok || !imagParsed.ok) {
        const realMsg = realParsed.ok ? "" : realParsed.error;
        const imagMsg = imagParsed.ok ? "" : imagParsed.error;
        cellErrors[row][col] = { real: realMsg, imaginary: imagMsg };
        if (!firstError) {
          firstError = `Entry (${row}, ${col}): ${realMsg || imagMsg}`;
        }
        parsedRow.push({ real: 0, imaginary: 0 });
      } else {
        parsedRow.push({ real: realParsed.value, imaginary: imagParsed.value });
      }
    }
    parsedEntries.push(parsedRow);
  }

  if (firstError) {
    return {
      ok: false,
      errors: {
        cells: [
          [cellErrors[0][0], cellErrors[0][1]],
          [cellErrors[1][0], cellErrors[1][1]],
        ],
        summary: firstError,
      },
    };
  }

  return {
    ok: true,
    matrix: createUnitaryMatrix(1, parsedEntries),
  };
}

export function formatComplexDisplay(value: ComplexNumber, digits = 4): string {
  const realVal = Math.abs(value.real) < 1e-12 ? 0 : value.real;
  const imagVal = Math.abs(value.imaginary) < 1e-12 ? 0 : value.imaginary;

  const rStr = Number(realVal.toFixed(digits)).toString();
  const iAbsStr = Number(Math.abs(imagVal).toFixed(digits)).toString();

  if (imagVal === 0) {
    return rStr;
  }
  if (realVal === 0) {
    return imagVal < 0 ? `-${iAbsStr}i` : `${iAbsStr}i`;
  }
  return imagVal < 0 ? `${rStr} - ${iAbsStr}i` : `${rStr} + ${iAbsStr}i`;
}

export function formatGateBadge(gate: QuantumGate): {
  readonly symbol: string;
  readonly detail: string;
} {
  if (gate.type === "CNOT") {
    return {
      symbol: "CNOT",
      detail: `c:q${gate.controlQubit} → t:q${gate.targetQubit}`,
    };
  }
  if (gate.type === "RX" || gate.type === "RY" || gate.type === "RZ") {
    const degrees = (gate.angleRadians * 180) / Math.PI;
    return {
      symbol: gate.type,
      detail: `${gate.angleRadians.toFixed(4)} rad (${degrees.toFixed(1)}°)`,
    };
  }
  return {
    symbol: gate.type,
    detail: `Fixed gate · q${gate.qubit}`,
  };
}
