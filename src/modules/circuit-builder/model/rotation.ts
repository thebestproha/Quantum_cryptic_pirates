import type { AngleParseResult } from "./types";

export interface RotationAnglePreset {
  readonly label: string;
  readonly angleRadians: number;
}

export const ROTATION_ANGLE_PRESETS: readonly RotationAnglePreset[] = [
  { label: "-π", angleRadians: -Math.PI },
  { label: "-π/2", angleRadians: -Math.PI / 2 },
  { label: "-π/4", angleRadians: -Math.PI / 4 },
  { label: "0", angleRadians: 0 },
  { label: "π/4", angleRadians: Math.PI / 4 },
  { label: "π/2", angleRadians: Math.PI / 2 },
  { label: "π", angleRadians: Math.PI },
] as const;

const KNOWN_PI_FORMATS: readonly { readonly factor: number; readonly label: string }[] =
  [
    { factor: 0, label: "0" },
    { factor: 1, label: "π" },
    { factor: -1, label: "-π" },
    { factor: 0.5, label: "π/2" },
    { factor: -0.5, label: "-π/2" },
    { factor: 0.25, label: "π/4" },
    { factor: -0.25, label: "-π/4" },
    { factor: 0.75, label: "3π/4" },
    { factor: -0.75, label: "-3π/4" },
    { factor: 1.5, label: "3π/2" },
    { factor: -1.5, label: "-3π/2" },
    { factor: 2, label: "2π" },
    { factor: -2, label: "-2π" },
    { factor: 1 / 3, label: "π/3" },
    { factor: -1 / 3, label: "-π/3" },
    { factor: 2 / 3, label: "2π/3" },
    { factor: -2 / 3, label: "-2π/3" },
    { factor: 1 / 6, label: "π/6" },
    { factor: -1 / 6, label: "-π/6" },
  ];

const ANGLE_EPSILON = 1e-9;

export function validateRotationAngle(angleRadians: number): string | null {
  if (typeof angleRadians !== "number" || !Number.isFinite(angleRadians)) {
    return "Rotation angle must be a finite number in radians.";
  }
  return null;
}

/**
 * Parses numeric radian strings (e.g. "1.5708") and safe pi expressions
 * (e.g. "pi/2", "-π/4", "3*pi/4", "2pi") without dynamic code evaluation.
 */
export function parseRotationAngleInput(rawInput: string): AngleParseResult {
  const normalized = rawInput.trim().replace(/\s+/g, "").replace(/π/g, "pi");
  if (normalized.length === 0) {
    return {
      ok: false,
      error: "Enter an angle in radians (e.g. 1.5708 or pi/2).",
    };
  }

  const lowered = normalized.toLowerCase();
  if (!lowered.includes("pi")) {
    if (!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(lowered)) {
      return {
        ok: false,
        error: "Angle must be a valid finite number or multiple of pi.",
      };
    }
    const parsed = Number(lowered);
    if (!Number.isFinite(parsed)) {
      return {
        ok: false,
        error: "Rotation angle must be finite.",
      };
    }
    return { ok: true, angleRadians: parsed === 0 ? 0 : parsed };
  }

  // Supported forms: [sign][coef[*]]pi[/denom]
  const piMatch = /^([+-]?(?:\d+\.?\d*|\.\d+)?)?\*?pi(?:\/(\d+\.?\d*|\.\d+))?$/.exec(
    lowered,
  );
  if (!piMatch) {
    return {
      ok: false,
      error: "Use a valid pi expression such as pi, -pi/2, or 3*pi/4.",
    };
  }

  const [, rawCoef, rawDenom] = piMatch;
  let coefficient: number;
  if (rawCoef === "-") {
    coefficient = -1;
  } else if (rawCoef === "+" || rawCoef === "" || rawCoef === undefined) {
    coefficient = 1;
  } else {
    coefficient = Number(rawCoef);
  }

  let denominator = 1;
  if (rawDenom !== undefined) {
    denominator = Number(rawDenom);
    if (!Number.isFinite(denominator) || denominator === 0) {
      return {
        ok: false,
        error: "Denominator in pi expression must be a non-zero finite number.",
      };
    }
  }

  const angleRadians = (coefficient * Math.PI) / denominator;
  if (!Number.isFinite(angleRadians)) {
    return {
      ok: false,
      error: "Rotation angle must be finite.",
    };
  }

  return { ok: true, angleRadians: angleRadians === 0 ? 0 : angleRadians };
}

export function formatRotationAngle(angleRadians: number): string {
  if (!Number.isFinite(angleRadians)) {
    return "Invalid";
  }

  const normalizedZero = Math.abs(angleRadians) < ANGLE_EPSILON ? 0 : angleRadians;
  for (const preset of KNOWN_PI_FORMATS) {
    if (Math.abs(normalizedZero - preset.factor * Math.PI) < ANGLE_EPSILON) {
      return preset.label;
    }
  }

  return Number(normalizedZero.toFixed(4)).toString();
}
