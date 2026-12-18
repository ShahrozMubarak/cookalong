export type ThemeMode = "light" | "dark";

export interface InkOrigin {
  x: number;
  y: number;
}

export interface InkBlobSpec {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  rotationDeg: number;
}

export interface InkMaskGeometry {
  coreRadius: number;
  displacementScale: number;
  lobes: InkBlobSpec[];
  droplets: InkBlobSpec[];
}

export const INK_TRANSITION_DURATION_MS = 1050;

/**
 * Smooth organic ink-spread easing curve: quick burst from the switch, lush mid-screen
 * deceleration so fractal tendrils are unmistakably visible, clean full-bleed completion.
 */
export function easeInkSpread(t: number): number {
  const clamped = Math.max(0, Math.min(1, Number.isFinite(t) ? t : 0));
  return clamped < 0.5
    ? 4 * clamped * clamped * clamped
    : 1 - Math.pow(-2 * clamped + 2, 3) / 2;
}

/**
 * Computes the furthest Euclidean distance from the switch origin to any viewport corner,
 * padded generously so SVG displacement never leaves unrevealed corner fragments.
 */
export function computeMaxInkRadius(
  origin: InkOrigin,
  viewportWidth: number,
  viewportHeight: number,
): number {
  const w = Math.max(1, viewportWidth);
  const h = Math.max(1, viewportHeight);
  const corners: ReadonlyArray<readonly [number, number]> = [
    [0, 0],
    [w, 0],
    [0, h],
    [w, h],
  ];
  let maxDist = 0;
  for (const [cx, cy] of corners) {
    const d = Math.hypot(cx - origin.x, cy - origin.y);
    if (d > maxDist) maxDist = d;
  }
  return maxDist * 1.18 + 260;
}

/**
 * Generates deterministic organic sumi-e ink lobes and satellite splash droplets
 * expanding around the primary ink core so the advancing frontier mirrors real liquid ink.
 */
export function computeInkMaskGeometry(
  progress: number,
  origin: InkOrigin,
  viewportWidth: number,
  viewportHeight: number,
): InkMaskGeometry {
  const p = Math.max(0, Math.min(1, Number.isFinite(progress) ? progress : 0));
  const eased = easeInkSpread(p);
  const maxR = computeMaxInkRadius(origin, viewportWidth, viewportHeight);
  const coreRadius = eased * maxR;

  const envelope = Math.sin(Math.min(1, p) * Math.PI);
  const displacementScale = Math.round(65 + envelope * 215);

  const lobeAnglesDeg = [-155, -110, -58, -12, 36, 92, 145];
  const lobeLeads = [0.22, 0.34, 0.28, 0.4, 0.31, 0.25, 0.37];
  const lobeScales = [0.46, 0.54, 0.42, 0.58, 0.48, 0.52, 0.44];

  const lobes: InkBlobSpec[] = lobeAnglesDeg.map((deg, idx) => {
    const rad = (deg * Math.PI) / 180;
    const lead = lobeLeads[idx] ?? 0.3;
    const scale = lobeScales[idx] ?? 0.48;
    const dist = coreRadius * (0.48 + lead * (0.55 + 0.45 * envelope));
    const rx = Math.max(0, coreRadius * scale * (0.7 + 0.3 * envelope));
    const ry = rx * (0.62 + (idx % 3) * 0.14);
    return {
      cx: origin.x + Math.cos(rad) * dist,
      cy: origin.y + Math.sin(rad) * dist,
      rx,
      ry,
      rotationDeg: deg + idx * 17,
    };
  });

  const dropletAnglesDeg = [-170, -132, -88, -38, 12, 58, 112, 162, -16, 74];
  const droplets: InkBlobSpec[] = dropletAnglesDeg.map((deg, idx) => {
    const rad = (deg * Math.PI) / 180;
    const lead = 0.94 + (idx % 4) * 0.085;
    const dist = coreRadius * lead + (idx % 3) * 18 * envelope;
    const baseR = (10 + (idx % 4) * 7) * Math.sin(Math.min(1, p * 1.12) * Math.PI);
    return {
      cx: origin.x + Math.cos(rad) * dist,
      cy: origin.y + Math.sin(rad) * dist,
      rx: Math.max(0, baseR * 1.25),
      ry: Math.max(0, baseR * 0.85),
      rotationDeg: deg * 1.3,
    };
  });

  return {
    coreRadius,
    displacementScale,
    lobes,
    droplets,
  };
}
