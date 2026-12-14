import type { BlochCoordinates } from "../../types";
import type { BlochCameraAngles, BlochViewPreset } from "./types";

export interface ProjectedPoint {
  readonly x: number;
  readonly y: number;
  readonly depth: number;
  readonly scale: number;
}

export interface ViewportMetrics {
  readonly centerX: number;
  readonly centerY: number;
  readonly radius: number;
  readonly cameraDistance?: number;
}

export const DEFAULT_CAMERA_ANGLES: BlochCameraAngles = {
  yawRadians: 0.58,
  pitchRadians: 0.34,
};

export const CAMERA_PRESETS: Readonly<Record<BlochViewPreset, BlochCameraAngles>> = {
  perspective: DEFAULT_CAMERA_ANGLES,
  "xy-equator": { yawRadians: 0.58, pitchRadians: Math.PI / 2 - 0.04 },
  "xz-front": { yawRadians: -Math.PI / 2, pitchRadians: 0.08 },
  "yz-side": { yawRadians: 0, pitchRadians: 0.08 },
};

export const MAX_PITCH_RADIANS = Math.PI / 2 - 0.04;

export function clampPitch(pitchRadians: number): number {
  return Math.max(-MAX_PITCH_RADIANS, Math.min(MAX_PITCH_RADIANS, pitchRadians));
}

export function normalizeYaw(yawRadians: number): number {
  const twoPi = Math.PI * 2;
  let wrapped = (yawRadians + Math.PI) % twoPi;
  if (wrapped <= 0) {
    wrapped += twoPi;
  }
  return wrapped - Math.PI;
}

/**
 * Projects a 3D point in the right-handed Bloch frame (+Z up, +X front-left, +Y front-right
 * at default camera angles) onto 2D viewport coordinates.
 */
export function projectBlochPoint(
  point: BlochCoordinates,
  camera: BlochCameraAngles,
  viewport: ViewportMetrics,
): ProjectedPoint {
  const cosYaw = Math.cos(camera.yawRadians);
  const sinYaw = Math.sin(camera.yawRadians);
  const cosPitch = Math.cos(camera.pitchRadians);
  const sinPitch = Math.sin(camera.pitchRadians);

  const cameraX = point.y * cosYaw - point.x * sinYaw;
  const depthBeforePitch = point.x * cosYaw + point.y * sinYaw;
  const cameraY = point.z * cosPitch - depthBeforePitch * sinPitch;
  const cameraDepth = point.z * sinPitch + depthBeforePitch * cosPitch;

  const cameraDistance = Math.max(2.2, viewport.cameraDistance ?? 4.2);
  const perspectiveScale = cameraDistance / (cameraDistance - cameraDepth);

  return {
    x: viewport.centerX + cameraX * viewport.radius * perspectiveScale,
    y: viewport.centerY - cameraY * viewport.radius * perspectiveScale,
    depth: cameraDepth,
    scale: perspectiveScale,
  };
}

export function vectorNorm(coords: BlochCoordinates): number {
  return Math.hypot(coords.x, coords.y, coords.z);
}

export function formatCoordinate(value: number): string {
  const rounded = Math.abs(value) < 0.0005 ? 0 : value;
  return rounded.toFixed(3);
}

export function formatAngleRadians(radians: number | null): string {
  if (radians === null || !Number.isFinite(radians)) {
    return "Undefined";
  }
  const normalized = Math.abs(radians) < 0.0005 ? 0 : radians;
  return `${normalized.toFixed(3)} rad`;
}

export function formatAngleDegrees(radians: number | null): string {
  if (radians === null || !Number.isFinite(radians)) {
    return "Undefined";
  }
  const degrees = (radians * 180) / Math.PI;
  const normalized = Math.abs(degrees) < 0.05 ? 0 : degrees;
  return `${normalized.toFixed(1)}°`;
}

export function buildLatitudeRing(
  zLevel: number,
  segments = 64,
): readonly BlochCoordinates[] {
  const ringRadius = Math.sqrt(Math.max(0, 1 - zLevel * zLevel));
  return Array.from({ length: segments + 1 }, (_, index) => {
    const angle = (index / segments) * Math.PI * 2;
    return {
      x: ringRadius * Math.cos(angle),
      y: ringRadius * Math.sin(angle),
      z: zLevel,
    };
  });
}

export function buildMeridianRing(
  plane: "xz" | "yz",
  segments = 64,
): readonly BlochCoordinates[] {
  return Array.from({ length: segments + 1 }, (_, index) => {
    const angle = (index / segments) * Math.PI * 2;
    if (plane === "xz") {
      return {
        x: Math.cos(angle),
        y: 0,
        z: Math.sin(angle),
      };
    }
    return {
      x: 0,
      y: Math.cos(angle),
      z: Math.sin(angle),
    };
  });
}

/**
 * Generates an interpolated visual arc between two Bloch vectors for before/after
 * comparison. Used purely for rendering already-calculated endpoints.
 */
export function sampleTransitionArc(
  from: BlochCoordinates,
  to: BlochCoordinates,
  steps = 24,
): readonly BlochCoordinates[] {
  const fromNorm = vectorNorm(from);
  const toNorm = vectorNorm(to);
  if (fromNorm < 1e-4 || toNorm < 1e-4) {
    return [from, to];
  }

  const fromUnit: BlochCoordinates = {
    x: from.x / fromNorm,
    y: from.y / fromNorm,
    z: from.z / fromNorm,
  };
  const toUnit: BlochCoordinates = {
    x: to.x / toNorm,
    y: to.y / toNorm,
    z: to.z / toNorm,
  };

  const dot = Math.max(
    -1,
    Math.min(1, fromUnit.x * toUnit.x + fromUnit.y * toUnit.y + fromUnit.z * toUnit.z),
  );
  const omega = Math.acos(dot);
  const sinOmega = Math.sin(omega);

  return Array.from({ length: steps + 1 }, (_, index) => {
    const t = index / steps;
    const radius = fromNorm + (toNorm - fromNorm) * t;

    if (sinOmega < 1e-4) {
      return {
        x: from.x + (to.x - from.x) * t,
        y: from.y + (to.y - from.y) * t,
        z: from.z + (to.z - from.z) * t,
      };
    }

    const weightA = Math.sin((1 - t) * omega) / sinOmega;
    const weightB = Math.sin(t * omega) / sinOmega;
    return {
      x: (fromUnit.x * weightA + toUnit.x * weightB) * radius,
      y: (fromUnit.y * weightA + toUnit.y * weightB) * radius,
      z: (fromUnit.z * weightA + toUnit.z * weightB) * radius,
    };
  });
}
