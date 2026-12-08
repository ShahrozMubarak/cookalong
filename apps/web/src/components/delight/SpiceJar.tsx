"use client";

import { copy } from "@cookalong/config";
import { useReducedMotionPolicy } from "@/lib/motion";

const GRAINS: ReadonlyArray<{ x: number; delayMs: number; r: number }> = [
  { x: 46, delayMs: 0, r: 2.1 },
  { x: 52, delayMs: 40, r: 1.8 },
  { x: 58, delayMs: 70, r: 2.2 },
  { x: 64, delayMs: 25, r: 1.9 },
  { x: 70, delayMs: 90, r: 2.0 },
  { x: 49, delayMs: 130, r: 1.7 },
  { x: 55, delayMs: 165, r: 2.3 },
  { x: 61, delayMs: 110, r: 1.8 },
  { x: 67, delayMs: 185, r: 2.1 },
  { x: 73, delayMs: 145, r: 1.9 },
  { x: 50, delayMs: 220, r: 2.0 },
  { x: 56, delayMs: 260, r: 1.8 },
  { x: 62, delayMs: 240, r: 2.2 },
  { x: 68, delayMs: 290, r: 1.7 },
  { x: 53, delayMs: 320, r: 2.0 },
  { x: 59, delayMs: 350, r: 1.9 },
  { x: 65, delayMs: 310, r: 2.1 },
  { x: 71, delayMs: 370, r: 1.8 },
];

const SPICE_FILLS = ["#F6E3A1", "#D9A95B", "#F2705C", "#CFE0C3", "#E9B44C", "#C5895A"];

export interface SpiceJarProps {
  totalCooks: number;
  playPinch?: boolean;
  pinchKey?: number;
  size?: number;
  className?: string;
}

export function SpiceJar({
  totalCooks,
  playPinch = false,
  pinchKey = 0,
  size = 112,
  className = "",
}: SpiceJarProps) {
  const reducedMotion = useReducedMotionPolicy();
  const safeCooks = Math.max(0, totalCooks);
  const jarIndex = Math.floor(safeCooks / 10);
  const spices = copy.delight.spices;
  const activeSpice = spices[jarIndex % spices.length]!;
  const spiceColor = SPICE_FILLS[jarIndex % SPICE_FILLS.length]!;
  const stepInJar = safeCooks === 0 ? 1 : safeCooks % 10 === 0 ? 10 : safeCooks % 10;
  const fillRatio = Math.max(0.12, Math.min(0.9, stepInJar / 10));
  const bodyBottom = 134;
  const maxFillHeight = 76;
  const fillHeight = Math.round(maxFillHeight * fillRatio);
  const fillY = bodyBottom - fillHeight;
  const showGrains = playPinch && !reducedMotion;

  return (
    <div
      data-testid="spice-jar"
      data-delight-state={reducedMotion ? "final" : showGrains ? "pinch" : "final"}
      className={`inline-flex flex-col items-center gap-1.5 text-[color:var(--text)] ${className}`}
    >
      <svg
        width={size}
        height={Math.round(size * 1.25)}
        viewBox="0 0 120 150"
        role="img"
        aria-label={`${copy.delight.spiceJarTitle}: ${activeSpice}, ${safeCooks} ${copy.delight.spiceJarCooksLabel}`}
        className="overflow-visible"
      >
        {/* Lid */}
        <rect
          x="36"
          y="16"
          width="48"
          height="14"
          rx="4"
          fill="var(--surface-2)"
          stroke="var(--ink)"
          strokeWidth="2.5"
        />
        {/* Neck */}
        <path
          d="M40 30 L40 42 L26 54 L26 132 Q26 140 34 140 L86 140 Q94 140 94 132 L94 54 L80 42 L80 30"
          fill="var(--surface)"
          stroke="var(--ink)"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        {/* Spice fill level */}
        <rect
          x="29"
          y={fillY}
          width="62"
          height={fillHeight + 2}
          rx="5"
          fill={spiceColor}
          opacity="0.92"
        />
        {/* One-shot pinch grains (<= 24 particles, 1.2s single drop) */}
        {showGrains
          ? GRAINS.map((g, idx) => (
              <circle
                key={`${pinchKey}-${idx}`}
                cx={g.x}
                cy={44}
                r={g.r}
                fill={spiceColor}
                stroke="var(--ink)"
                strokeWidth="0.6"
                style={{ animationDelay: `${g.delayMs}ms` }}
                className="spice-grain-drop"
              />
            ))
          : null}
        {/* Minimalist label */}
        <rect
          x="36"
          y="78"
          width="48"
          height="24"
          rx="4"
          fill="var(--canvas)"
          stroke="var(--ink)"
          strokeWidth="1.5"
        />
        <text
          x="60"
          y="94"
          textAnchor="middle"
          fontSize="10"
          fontWeight="700"
          fill="currentColor"
        >
          {activeSpice}
        </text>
      </svg>
      <span className="text-xs font-bold tabular-nums text-[color:var(--text)]">
        {`${activeSpice} · ${safeCooks} ${copy.delight.spiceJarCooksLabel}`}
      </span>
    </div>
  );
}
