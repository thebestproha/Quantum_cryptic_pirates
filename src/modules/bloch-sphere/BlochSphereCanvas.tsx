import { animate, type JSAnimation } from "animejs";
import {
  useCallback,
  useEffect,
  useRef,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import type { BlochCoordinates } from "../../types";
import {
  buildLatitudeRing,
  buildMeridianRing,
  clampPitch,
  normalizeYaw,
  projectBlochPoint,
  sampleTransitionArc,
  vectorNorm,
  type ViewportMetrics,
} from "./blochProjection";
import type { BlochCameraAngles } from "./types";

export interface BlochSphereCanvasProps {
  readonly coordinates: BlochCoordinates;
  readonly beforeCoordinates?: BlochCoordinates | null;
  readonly showBeforeState?: boolean;
  readonly animateTransitions?: boolean;
  readonly animationTrigger?: number;
  readonly camera: BlochCameraAngles;
  readonly onCameraChange: (nextCamera: BlochCameraAngles) => void;
  readonly onResetCamera: () => void;
  readonly ariaLabel: string;
}

interface AxisDescriptor {
  readonly id: string;
  readonly from: BlochCoordinates;
  readonly to: BlochCoordinates;
  readonly positiveLabel: string;
  readonly negativeLabel: string;
  readonly colorToken: string;
}

const AXES: readonly AxisDescriptor[] = [
  {
    id: "x",
    from: { x: -1.14, y: 0, z: 0 },
    to: { x: 1.14, y: 0, z: 0 },
    positiveLabel: "+X |+⟩",
    negativeLabel: "−X |−⟩",
    colorToken: "--viz-axis-x",
  },
  {
    id: "y",
    from: { x: 0, y: -1.14, z: 0 },
    to: { x: 0, y: 1.14, z: 0 },
    positiveLabel: "+Y |+i⟩",
    negativeLabel: "−Y |−i⟩",
    colorToken: "--viz-axis-y",
  },
  {
    id: "z",
    from: { x: 0, y: 0, z: -1.14 },
    to: { x: 0, y: 0, z: 1.14 },
    positiveLabel: "+Z |0⟩",
    negativeLabel: "−Z |1⟩",
    colorToken: "--viz-axis-z",
  },
];

const EQUATOR_RING = buildLatitudeRing(0, 72);
const NORTH_LAT_RING = buildLatitudeRing(0.5, 56);
const SOUTH_LAT_RING = buildLatitudeRing(-0.5, 56);
const XZ_MERIDIAN = buildMeridianRing("xz", 72);
const YZ_MERIDIAN = buildMeridianRing("yz", 72);

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function interpolateArcPoint(
  arc: readonly BlochCoordinates[],
  progress: number,
): BlochCoordinates {
  if (arc.length === 0) {
    return { x: 0, y: 0, z: 1 };
  }
  if (arc.length === 1 || progress <= 0) {
    return arc[0];
  }
  if (progress >= 1) {
    return arc[arc.length - 1];
  }

  const scaled = progress * (arc.length - 1);
  const index = Math.floor(scaled);
  const fraction = scaled - index;
  const start = arc[index];
  const end = arc[Math.min(index + 1, arc.length - 1)];

  return {
    x: start.x + (end.x - start.x) * fraction,
    y: start.y + (end.y - start.y) * fraction,
    z: start.z + (end.z - start.z) * fraction,
  };
}

function drawPolylineRing(
  ctx: CanvasRenderingContext2D,
  points: readonly BlochCoordinates[],
  camera: BlochCameraAngles,
  viewport: ViewportMetrics,
  frontStyle: string,
  backStyle: string,
  lineWidth: number,
): void {
  const projected = points.map((point) => projectBlochPoint(point, camera, viewport));

  for (let i = 0; i < projected.length - 1; i += 1) {
    const start = projected[i];
    const end = projected[i + 1];
    const isFront = (start.depth + end.depth) * 0.5 >= 0;

    ctx.beginPath();
    ctx.moveTo(start.x, start.y);
    ctx.lineTo(end.x, end.y);
    ctx.strokeStyle = isFront ? frontStyle : backStyle;
    ctx.lineWidth = lineWidth;
    ctx.setLineDash(isFront ? [] : [3, 4]);
    ctx.stroke();
  }
  ctx.setLineDash([]);
}

function drawArrowHead(
  ctx: CanvasRenderingContext2D,
  fromX: number,
  fromY: number,
  toX: number,
  toY: number,
  color: string,
  size: number,
): void {
  const dx = toX - fromX;
  const dy = toY - fromY;
  const length = Math.hypot(dx, dy);
  if (length < 4) {
    return;
  }

  const ux = dx / length;
  const uy = dy / length;
  const px = -uy;
  const py = ux;

  ctx.beginPath();
  ctx.moveTo(toX, toY);
  ctx.lineTo(
    toX - ux * size + px * (size * 0.45),
    toY - uy * size + py * (size * 0.45),
  );
  ctx.lineTo(
    toX - ux * size - px * (size * 0.45),
    toY - uy * size - py * (size * 0.45),
  );
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

export function BlochSphereCanvas({
  coordinates,
  beforeCoordinates = null,
  showBeforeState = true,
  animateTransitions = true,
  animationTrigger = 0,
  camera,
  onCameraChange,
  onResetCamera,
  ariaLabel,
}: BlochSphereCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dragStateRef = useRef<{
    active: boolean;
    lastX: number;
    lastY: number;
    pointerId: number | null;
  }>({ active: false, lastX: 0, lastY: 0, pointerId: null });

  const displayedCoordsRef = useRef<BlochCoordinates>(coordinates);
  const activeAnimationRef = useRef<JSAnimation | null>(null);
  const cameraRef = useRef<BlochCameraAngles>(camera);

  const drawScene = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      return;
    }
    const styles = window.getComputedStyle(canvas);
    const color = (token: string) => styles.getPropertyValue(token).trim();

    const dpr = typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1;
    const width = canvas.width / dpr;
    const height = canvas.height / dpr;
    if (width <= 0 || height <= 0) {
      return;
    }

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, width, height);

    const radius = Math.max(64, Math.min(width, height) * 0.34);
    const viewport: ViewportMetrics = {
      centerX: width * 0.5,
      centerY: height * 0.52,
      radius,
      cameraDistance: 4.4,
    };
    const activeCamera = cameraRef.current;

    // Subtle interior sphere shading
    const sphereGradient = ctx.createRadialGradient(
      viewport.centerX - radius * 0.28,
      viewport.centerY - radius * 0.3,
      radius * 0.08,
      viewport.centerX,
      viewport.centerY,
      radius * 1.05,
    );
    sphereGradient.addColorStop(0, color("--viz-sphere-glow"));
    sphereGradient.addColorStop(0.55, color("--viz-sphere-mid"));
    sphereGradient.addColorStop(1, color("--viz-sphere-shadow"));

    ctx.beginPath();
    ctx.arc(viewport.centerX, viewport.centerY, radius * 1.02, 0, Math.PI * 2);
    ctx.fillStyle = sphereGradient;
    ctx.fill();
    ctx.strokeStyle = color("--viz-sphere-outline");
    ctx.lineWidth = 1.25;
    ctx.stroke();

    // Wireframe parallels & meridians
    drawPolylineRing(
      ctx,
      NORTH_LAT_RING,
      activeCamera,
      viewport,
      color("--viz-grid-front"),
      color("--viz-grid-back"),
      1,
    );
    drawPolylineRing(
      ctx,
      SOUTH_LAT_RING,
      activeCamera,
      viewport,
      color("--viz-grid-front"),
      color("--viz-grid-back"),
      1,
    );
    drawPolylineRing(
      ctx,
      XZ_MERIDIAN,
      activeCamera,
      viewport,
      color("--viz-axis-x"),
      color("--viz-grid-back"),
      1,
    );
    drawPolylineRing(
      ctx,
      YZ_MERIDIAN,
      activeCamera,
      viewport,
      color("--viz-axis-y"),
      color("--viz-grid-back"),
      1,
    );
    drawPolylineRing(
      ctx,
      EQUATOR_RING,
      activeCamera,
      viewport,
      color("--viz-axis-z"),
      color("--viz-grid-back"),
      1.35,
    );

    const origin = projectBlochPoint({ x: 0, y: 0, z: 0 }, activeCamera, viewport);

    // Orthogonal X, Y, Z axes with depth-sorted label hints
    ctx.font = "600 11px Inter, ui-sans-serif, system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    for (const axis of AXES) {
      const start = projectBlochPoint(axis.from, activeCamera, viewport);
      const end = projectBlochPoint(axis.to, activeCamera, viewport);

      ctx.beginPath();
      ctx.moveTo(start.x, start.y);
      ctx.lineTo(end.x, end.y);
      ctx.strokeStyle = color(axis.colorToken);
      ctx.lineWidth = 1.25;
      ctx.stroke();

      const labelPos = projectBlochPoint(
        {
          x: axis.to.x * 1.13,
          y: axis.to.y * 1.13,
          z: axis.to.z * 1.13,
        },
        activeCamera,
        viewport,
      );
      const negLabelPos = projectBlochPoint(
        {
          x: axis.from.x * 1.13,
          y: axis.from.y * 1.13,
          z: axis.from.z * 1.13,
        },
        activeCamera,
        viewport,
      );

      ctx.fillStyle =
        end.depth >= 0 ? color("--viz-text-primary") : color("--viz-text-secondary");
      ctx.fillText(axis.positiveLabel, labelPos.x, labelPos.y);

      ctx.fillStyle =
        start.depth >= 0 ? color("--viz-text-secondary") : color("--viz-text-muted");
      ctx.fillText(axis.negativeLabel, negLabelPos.x, negLabelPos.y);
    }

    // Optional before-state vector and transition arc
    if (beforeCoordinates && showBeforeState) {
      const beforeNorm = vectorNorm(beforeCoordinates);
      if (beforeNorm >= 0.02) {
        const beforeTip = projectBlochPoint(beforeCoordinates, activeCamera, viewport);
        ctx.beginPath();
        ctx.setLineDash([4, 4]);
        ctx.moveTo(origin.x, origin.y);
        ctx.lineTo(beforeTip.x, beforeTip.y);
        ctx.strokeStyle = color("--viz-before");
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.beginPath();
        ctx.arc(beforeTip.x, beforeTip.y, 4, 0, Math.PI * 2);
        ctx.fillStyle = color("--viz-before");
        ctx.fill();
      }

      const arcPoints = sampleTransitionArc(beforeCoordinates, coordinates, 28);
      if (arcPoints.length > 2) {
        ctx.beginPath();
        arcPoints.forEach((pt, index) => {
          const p = projectBlochPoint(pt, activeCamera, viewport);
          if (index === 0) {
            ctx.moveTo(p.x, p.y);
          } else {
            ctx.lineTo(p.x, p.y);
          }
        });
        ctx.setLineDash([2, 3]);
        ctx.strokeStyle = color("--viz-transition");
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }

    // Current (or animated) state vector
    const current = displayedCoordsRef.current;
    const norm = vectorNorm(current);

    if (norm < 0.02) {
      ctx.beginPath();
      ctx.arc(origin.x, origin.y, 7, 0, Math.PI * 2);
      ctx.fillStyle = color("--viz-sphere-glow");
      ctx.fill();
      ctx.strokeStyle = color("--viz-state");
      ctx.lineWidth = 2;
      ctx.stroke();
    } else {
      const tip = projectBlochPoint(current, activeCamera, viewport);
      const equatorialShadow = projectBlochPoint(
        { x: current.x, y: current.y, z: 0 },
        activeCamera,
        viewport,
      );

      // Equatorial angle projection lines (helps read theta and phi)
      ctx.beginPath();
      ctx.setLineDash([3, 3]);
      ctx.moveTo(origin.x, origin.y);
      ctx.lineTo(equatorialShadow.x, equatorialShadow.y);
      ctx.lineTo(tip.x, tip.y);
      ctx.strokeStyle = color("--viz-state");
      ctx.lineWidth = 1.1;
      ctx.stroke();
      ctx.setLineDash([]);

      // Vector shaft
      ctx.beginPath();
      ctx.moveTo(origin.x, origin.y);
      ctx.lineTo(tip.x, tip.y);
      ctx.strokeStyle = color("--viz-state");
      ctx.lineWidth = 2.75;
      ctx.stroke();

      drawArrowHead(ctx, origin.x, origin.y, tip.x, tip.y, color("--viz-state"), 11);

      ctx.beginPath();
      ctx.arc(tip.x, tip.y, 5, 0, Math.PI * 2);
      ctx.fillStyle = color("--viz-state-highlight");
      ctx.fill();
      ctx.strokeStyle = color("--viz-state");
      ctx.lineWidth = 4;
      ctx.stroke();
    }

    // Center origin pivot
    ctx.beginPath();
    ctx.arc(origin.x, origin.y, 2.5, 0, Math.PI * 2);
    ctx.fillStyle = color("--viz-origin");
    ctx.fill();

    ctx.restore();
  }, [beforeCoordinates, coordinates, showBeforeState]);

  useEffect(() => {
    const observer = new MutationObserver(drawScene);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });
    return () => observer.disconnect();
  }, [drawScene]);

  // Size canvas cleanly for container + HiDPI
  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) {
      return;
    }

    const updateSize = () => {
      const rect = container.getBoundingClientRect();
      const width = rect.width > 0 ? rect.width : 360;
      const height = rect.height > 0 ? rect.height : 360;
      const dpr = typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      drawScene();
    };

    updateSize();

    if (typeof ResizeObserver === "function") {
      const observer = new ResizeObserver(updateSize);
      observer.observe(container);
      return () => observer.disconnect();
    }
  }, [drawScene]);

  // Animate pre-computed state transitions via animejs (respecting prefers-reduced-motion)
  useEffect(() => {
    activeAnimationRef.current?.revert();
    activeAnimationRef.current = null;

    const startCoords =
      animationTrigger > 0 && beforeCoordinates
        ? beforeCoordinates
        : displayedCoordsRef.current;
    const targetCoords = coordinates;

    const delta = Math.hypot(
      targetCoords.x - startCoords.x,
      targetCoords.y - startCoords.y,
      targetCoords.z - startCoords.z,
    );

    if (!animateTransitions || prefersReducedMotion() || delta < 1e-4) {
      displayedCoordsRef.current = targetCoords;
      drawScene();
      return;
    }

    const arc = sampleTransitionArc(startCoords, targetCoords, 32);
    const tweenState = { progress: 0 };

    activeAnimationRef.current = animate(tweenState, {
      progress: 1,
      duration: 520,
      ease: "outCubic",
      onUpdate: () => {
        displayedCoordsRef.current = interpolateArcPoint(arc, tweenState.progress);
        drawScene();
      },
      onComplete: () => {
        displayedCoordsRef.current = targetCoords;
        drawScene();
      },
    });

    return () => {
      activeAnimationRef.current?.revert();
      activeAnimationRef.current = null;
    };
  }, [animateTransitions, animationTrigger, beforeCoordinates, coordinates, drawScene]);

  // Redraw immediately when camera changes
  useEffect(() => {
    cameraRef.current = camera;
    drawScene();
  }, [camera, drawScene]);

  function handlePointerDown(event: PointerEvent<HTMLCanvasElement>) {
    dragStateRef.current = {
      active: true,
      lastX: event.clientX,
      lastY: event.clientY,
      pointerId: event.pointerId,
    };
    event.currentTarget.setPointerCapture?.(event.pointerId);
  }

  function handlePointerMove(event: PointerEvent<HTMLCanvasElement>) {
    if (!dragStateRef.current.active) {
      return;
    }
    const dx = event.clientX - dragStateRef.current.lastX;
    const dy = event.clientY - dragStateRef.current.lastY;
    dragStateRef.current.lastX = event.clientX;
    dragStateRef.current.lastY = event.clientY;

    onCameraChange({
      yawRadians: normalizeYaw(camera.yawRadians - dx * 0.01),
      pitchRadians: clampPitch(camera.pitchRadians + dy * 0.01),
    });
  }

  function handlePointerUp(event: PointerEvent<HTMLCanvasElement>) {
    if (dragStateRef.current.pointerId === event.pointerId) {
      dragStateRef.current.active = false;
      dragStateRef.current.pointerId = null;
      event.currentTarget.releasePointerCapture?.(event.pointerId);
    }
  }

  function handleKeyDown(event: KeyboardEvent<HTMLCanvasElement>) {
    const step = 0.14;
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      onCameraChange({
        ...camera,
        yawRadians: normalizeYaw(camera.yawRadians - step),
      });
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      onCameraChange({
        ...camera,
        yawRadians: normalizeYaw(camera.yawRadians + step),
      });
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      onCameraChange({
        ...camera,
        pitchRadians: clampPitch(camera.pitchRadians + step),
      });
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      onCameraChange({
        ...camera,
        pitchRadians: clampPitch(camera.pitchRadians - step),
      });
    } else if (event.key === "Home") {
      event.preventDefault();
      onResetCamera();
    }
  }

  return (
    <div className="bloch-canvas-stage" ref={containerRef}>
      <canvas
        aria-label={ariaLabel}
        className="bloch-canvas"
        ref={canvasRef}
        onKeyDown={handleKeyDown}
        onPointerCancel={handlePointerUp}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        role="img"
        tabIndex={0}
      />
      <p className="bloch-canvas-hint">
        Drag or use Arrow keys to orbit · Press Home to reset camera
      </p>
    </div>
  );
}
