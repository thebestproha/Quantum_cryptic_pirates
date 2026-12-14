import { describe, expect, it } from "vitest";
import {
  formatRotationAngle,
  parseRotationAngleInput,
  ROTATION_ANGLE_PRESETS,
  validateRotationAngle,
} from "./rotation";

describe("rotation parameter helpers", () => {
  it("validates finite radian values and rejects non-finite numbers", () => {
    expect(validateRotationAngle(0)).toBeNull();
    expect(validateRotationAngle(-Math.PI)).toBeNull();
    expect(validateRotationAngle(2.71828)).toBeNull();

    expect(validateRotationAngle(Number.NaN)).not.toBeNull();
    expect(validateRotationAngle(Number.POSITIVE_INFINITY)).not.toBeNull();
    expect(validateRotationAngle(Number.NEGATIVE_INFINITY)).not.toBeNull();
  });

  it("parses numeric and pi-based expressions safely", () => {
    expect(parseRotationAngleInput("0")).toEqual({ ok: true, angleRadians: 0 });
    expect(parseRotationAngleInput("-0")).toEqual({ ok: true, angleRadians: 0 });
    expect(parseRotationAngleInput(" 1.5708 ")).toEqual({
      ok: true,
      angleRadians: 1.5708,
    });
    expect(parseRotationAngleInput("pi")).toEqual({
      ok: true,
      angleRadians: Math.PI,
    });
    expect(parseRotationAngleInput("-π/2")).toEqual({
      ok: true,
      angleRadians: -Math.PI / 2,
    });
    expect(parseRotationAngleInput("3 * pi / 4")).toEqual({
      ok: true,
      angleRadians: (3 * Math.PI) / 4,
    });
    expect(parseRotationAngleInput("2pi")).toEqual({
      ok: true,
      angleRadians: 2 * Math.PI,
    });
  });

  it("rejects empty, malformed, or zero-divisor angle inputs", () => {
    expect(parseRotationAngleInput("   ").ok).toBe(false);
    expect(parseRotationAngleInput("abc").ok).toBe(false);
    expect(parseRotationAngleInput("pi/0").ok).toBe(false);
    expect(parseRotationAngleInput("Infinity").ok).toBe(false);
    expect(parseRotationAngleInput("pi*pi").ok).toBe(false);
  });

  it("formats known pi multiples and decimal angles cleanly", () => {
    for (const preset of ROTATION_ANGLE_PRESETS) {
      expect(formatRotationAngle(preset.angleRadians)).toBe(preset.label);
    }
    expect(formatRotationAngle(-0)).toBe("0");
    expect(formatRotationAngle(1.23456)).toBe("1.2346");
    expect(formatRotationAngle(Number.NaN)).toBe("Invalid");
  });
});
