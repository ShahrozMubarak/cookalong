import type { IslandSize } from "./types";

export const APPLE_SPRING = {
  type: "spring" as const,
  stiffness: 420,
  damping: 32,
  mass: 0.9,
};

export const APPLE_CONTENT_SPRING = {
  type: "spring" as const,
  stiffness: 460,
  damping: 34,
  mass: 0.8,
};

export interface AdaptiveIslandGeometry {
  width: number;
  height: number;
  borderRadius: number;
  isSplit: boolean;
  splitMainWidth?: number;
  splitBubbleSize?: number;
  splitGap?: number;
}

const ADAPTIVE_GEOMETRIES: Record<Exclude<IslandSize, "hidden">, AdaptiveIslandGeometry> = {
  idle: {
    width: 112,
    height: 34,
    borderRadius: 999,
    isSplit: false,
  },
  compact: {
    width: 248,
    height: 44,
    borderRadius: 999,
    isSplit: false,
  },
  split: {
    width: 274,
    height: 46,
    borderRadius: 999,
    isSplit: true,
    splitMainWidth: 204,
    splitBubbleSize: 46,
    splitGap: 24,
  },
  medium: {
    width: 344,
    height: 78,
    borderRadius: 34,
    isSplit: false,
  },
  large: {
    width: 348,
    height: 176,
    borderRadius: 36,
    isSplit: false,
  },
  alert: {
    width: 344,
    height: 78,
    borderRadius: 38,
    isSplit: false,
  },
};

/**
 * Resolves exact responsive dimensions for any Island size while clamping cleanly
 * inside narrow mobile viewports (e.g. 390px) with 24px horizontal breathing room.
 */
export function resolveIslandGeometry(
  size: Exclude<IslandSize, "hidden">,
  viewportWidth: number,
): AdaptiveIslandGeometry {
  const base = ADAPTIVE_GEOMETRIES[size] ?? ADAPTIVE_GEOMETRIES.compact;
  const safeViewport = Number.isFinite(viewportWidth) && viewportWidth > 0 ? viewportWidth : 1440;
  const maxAllowedWidth = Math.max(120, Math.floor(safeViewport - 24));

  if (!base.isSplit) {
    return {
      ...base,
      width: Math.min(base.width, maxAllowedWidth),
    };
  }

  const totalWidth = Math.min(base.width, maxAllowedWidth);
  const bubble = base.splitBubbleSize ?? 46;
  const gap = base.splitGap ?? 24;
  const mainWidth = Math.max(110, totalWidth - bubble - gap);

  return {
    ...base,
    width: mainWidth + bubble + gap,
    splitMainWidth: mainWidth,
    splitBubbleSize: bubble,
    splitGap: gap,
  };
}

/**
 * Formats seconds into crisp tabular MM:SS for timer popups.
 */
export function formatIslandTimer(seconds: number): string {
  const safe = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}
