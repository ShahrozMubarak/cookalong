"use client";

import { useEffect, useState } from "react";

export function DevFpsOverlay({ enabled = true }: { enabled?: boolean }) {
  const [fps, setFps] = useState(60);

  useEffect(() => {
    if (!enabled || typeof window === "undefined") return;
    let frameCount = 0;
    let lastTime = performance.now();
    let rafId = 0;

    const loop = (now: number) => {
      frameCount += 1;
      const elapsed = now - lastTime;
      if (elapsed >= 500) {
        setFps(Math.min(120, Math.round((frameCount * 1000) / elapsed)));
        frameCount = 0;
        lastTime = now;
      }
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [enabled]);

  if (!enabled) return null;

  return (
    <div
      data-testid="dev-fps-overlay"
      className="fixed bottom-4 left-4 z-50 rounded-[var(--radius-pill)] border border-[var(--island-border)] bg-[var(--island)] px-3.5 py-1.5 text-xs font-bold text-[#FFFFFF] tabular-nums"
      aria-live="off"
    >
      {fps} FPS
    </div>
  );
}
