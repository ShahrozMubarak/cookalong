"use client";

import { useEffect, useState } from "react";
import { useUiStore } from "@/stores/uiStore";

export function resolveReducedMotion(
  override: boolean | null,
  osPrefersReduced: boolean,
): boolean {
  if (override !== null) return override;
  return osPrefersReduced;
}

export function useReducedMotionPolicy(): boolean {
  const override = useUiStore((s) => s.reducedMotionOverride);
  const [osReduced, setOsReduced] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mql = window.matchMedia("(prefers-reduced-motion: reduce)");
    setOsReduced(mql.matches);
    const handler = (e: MediaQueryListEvent) => setOsReduced(e.matches);
    mql.addEventListener?.("change", handler);
    return () => mql.removeEventListener?.("change", handler);
  }, []);

  return resolveReducedMotion(override, osReduced);
}
