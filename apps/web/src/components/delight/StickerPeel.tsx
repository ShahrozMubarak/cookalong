"use client";

import { useRef, useState } from "react";
import { copy } from "@cookalong/config";
import { useReducedMotionPolicy } from "@/lib/motion";

export interface StickerPeelProps {
  id: string;
  title: string;
  subtitle: string;
  tone?: "butter" | "sage" | "blush";
  peeled?: boolean;
  onPeel?: (id: string) => void;
  className?: string;
}

const TONE_BG = {
  butter: "bg-[#F6E3A1]",
  sage: "bg-[#CFE0C3]",
  blush: "bg-[#F4D3C9]",
} as const;

export function StickerPeel({
  id,
  title,
  subtitle,
  tone = "butter",
  peeled: controlledPeeled,
  onPeel,
  className = "",
}: StickerPeelProps) {
  const reducedMotion = useReducedMotionPolicy();
  const [internalPeeled, setInternalPeeled] = useState(false);
  const isPeeled = controlledPeeled ?? internalPeeled;
  const dragStartRef = useRef<{ x: number; y: number } | null>(null);

  const commitPeel = () => {
    if (isPeeled) return;
    if (controlledPeeled === undefined) {
      setInternalPeeled(true);
    }
    onPeel?.(id);
  };

  return (
    <div
      data-testid={`sticker-peel-${id}`}
      data-delight-state={reducedMotion ? "final" : isPeeled ? "peeled" : "backing"}
      className={`relative inline-flex flex-col items-start gap-2 rounded-[var(--radius-card)] border border-dashed border-[var(--border)] bg-[var(--surface-2)] p-3 ${className}`}
    >
      <button
        type="button"
        aria-pressed={isPeeled}
        aria-label={`${title}: ${isPeeled ? copy.delight.stickerPeeledLabel : copy.delight.stickerPeelHint}`}
        onPointerDown={(e) => {
          dragStartRef.current = { x: e.clientX, y: e.clientY };
        }}
        onPointerMove={(e) => {
          if (!dragStartRef.current) return;
          const dist = Math.hypot(
            e.clientX - dragStartRef.current.x,
            e.clientY - dragStartRef.current.y,
          );
          if (dist >= 18) {
            dragStartRef.current = null;
            commitPeel();
          }
        }}
        onPointerUp={() => {
          dragStartRef.current = null;
        }}
        onClick={commitPeel}
        style={
          reducedMotion
            ? undefined
            : {
                transform: isPeeled
                  ? "perspective(520px) rotate3d(1, -1, 0, 0deg) scale(1)"
                  : "perspective(520px) rotate3d(1, -1, 0, 8deg) scale(0.98)",
                transition: "transform 1.2s cubic-bezier(0.22, 1, 0.36, 1)",
              }
        }
        className={`relative min-h-[76px] min-w-[200px] overflow-hidden rounded-[18px] border-2 border-[#000000] px-4 py-3 text-left text-[#000000] shadow-sm focus-visible:outline-[3px] focus-visible:outline-[var(--text)] focus-visible:outline-offset-2 ${TONE_BG[tone]}`}
      >
        <span
          aria-hidden="true"
          style={
            reducedMotion
              ? undefined
              : {
                  clipPath: isPeeled
                    ? "polygon(100% 0, 100% 0, 100% 0)"
                    : "polygon(100% 0, 84% 0, 100% 24%)",
                  transition: "clip-path 0.9s cubic-bezier(0.22, 1, 0.36, 1)",
                }
          }
          className="pointer-events-none absolute right-0 top-0 h-full w-full bg-[#FFFFFF]/80"
        />
        <div className="text-sm font-extrabold tracking-tight text-[#000000]">{title}</div>
        <div className="mt-0.5 text-xs font-semibold text-[#000000]">
          {isPeeled ? subtitle : copy.delight.stickerPeelHint}
        </div>
      </button>
    </div>
  );
}
