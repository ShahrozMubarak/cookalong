export const EASING = {
  out: [0.22, 1, 0.36, 1] as const,
  inOut: [0.65, 0, 0.35, 1] as const,
};

export const DURATION_MS = {
  micro: 120,
  fast: 200,
  base: 360,
  slow: 600,
  scene: 900,
} as const;

export const DURATION = {
  micro: 0.12,
  fast: 0.2,
  base: 0.36,
  slow: 0.6,
  scene: 0.9,
} as const;

export const SPRING = {
  soft: { type: "spring" as const, stiffness: 170, damping: 22, mass: 1 },
  snappy: { type: "spring" as const, stiffness: 320, damping: 28, mass: 1 },
  island: { type: "spring" as const, stiffness: 380, damping: 30, mass: 0.9 },
  cord: { type: "spring" as const, stiffness: 240, damping: 14, mass: 1 },
} as const;

export const STAGGER_MS = 40;
export const STAGGER_MAX_ITEMS = 8;

export function getStaggerDelay(index: number): number {
  const clamped = Math.max(0, Math.min(STAGGER_MAX_ITEMS - 1, Math.floor(index)));
  return (clamped * STAGGER_MS) / 1000;
}
