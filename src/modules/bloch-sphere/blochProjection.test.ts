import { describe, expect, it } from "vitest";
import {
  CAMERA_PRESETS,
  DEFAULT_CAMERA_ANGLES,
  MAX_PITCH_RADIANS,
  clampPitch,
  formatAngleDegrees,
  formatAngleRadians,
  formatCoordinate,
  normalizeYaw,
  projectBlochPoint,
  sampleTransitionArc,
  vectorNorm,
} from "./blochProjection";

describe("blochProjection", () => {
  const viewport = { centerX: 200, centerY: 200, radius: 100 };

  it("projects +Z above center and +X/+Y in front at default camera angles", () => {
    const north = projectBlochPoint(
      { x: 0, y: 0, z: 1 },
      DEFAULT_CAMERA_ANGLES,
      viewport,
    );
    const south = projectBlochPoint(
      { x: 0, y: 0, z: -1 },
      DEFAULT_CAMERA_ANGLES,
      viewport,
    );
    const plusX = projectBlochPoint(
      { x: 1, y: 0, z: 0 },
      DEFAULT_CAMERA_ANGLES,
      viewport,
    );
    const plusY = projectBlochPoint(
      { x: 0, y: 1, z: 0 },
      DEFAULT_CAMERA_ANGLES,
      viewport,
    );

    expect(north.y).toBeLessThan(viewport.centerY);
    expect(south.y).toBeGreaterThan(viewport.centerY);
    expect(plusX.depth).toBeGreaterThan(0);
    expect(plusY.depth).toBeGreaterThan(0);
    expect(plusX.x).toBeLessThan(viewport.centerX);
    expect(plusY.x).toBeGreaterThan(viewport.centerX);
  });

  it("aligns xz-front and yz-side camera presets with respective horizontal axes", () => {
    const xzPlusX = projectBlochPoint(
      { x: 1, y: 0, z: 0 },
      CAMERA_PRESETS["xz-front"],
      viewport,
    );
    const yzPlusY = projectBlochPoint(
      { x: 0, y: 1, z: 0 },
      CAMERA_PRESETS["yz-side"],
      viewport,
    );

    expect(xzPlusX.x).toBeGreaterThan(viewport.centerX);
    expect(yzPlusY.x).toBeGreaterThan(viewport.centerX);
  });

  it("clamps pitch and normalizes yaw to (-pi, pi]", () => {
    expect(clampPitch(10)).toBe(MAX_PITCH_RADIANS);
    expect(clampPitch(-10)).toBe(-MAX_PITCH_RADIANS);
    expect(normalizeYaw(Math.PI * 3)).toBeCloseTo(Math.PI, 6);
    expect(normalizeYaw(-Math.PI)).toBeCloseTo(Math.PI, 6);
  });

  it("formats coordinates and handles null angles for poles and zero vectors", () => {
    expect(formatCoordinate(-0.0001)).toBe("0.000");
    expect(formatAngleDegrees(null)).toBe("Undefined");
    expect(formatAngleRadians(null)).toBe("Undefined");
    expect(formatAngleDegrees(Math.PI / 2)).toBe("90.0°");
    expect(formatAngleRadians(Math.PI)).toBe("3.142 rad");
    expect(vectorNorm({ x: 0, y: 0, z: 0 })).toBe(0);
    expect(vectorNorm({ x: 1, y: 0, z: 0 })).toBe(1);
  });

  it("samples spherical transition arcs between non-zero Bloch vectors", () => {
    const arc = sampleTransitionArc({ x: 0, y: 0, z: 1 }, { x: 1, y: 0, z: 0 }, 10);
    expect(arc).toHaveLength(11);
    expect(arc[0]).toEqual({ x: 0, y: 0, z: 1 });
    expect(arc[10].x).toBeCloseTo(1, 6);
    expect(arc[10].z).toBeCloseTo(0, 6);
    expect(vectorNorm(arc[5])).toBeCloseTo(1, 6);
  });
});
