"use client";

import { useCallback } from "react";
import { useUiStore } from "@/stores/uiStore";
import { SPRING } from "./tokens";
import { useReducedMotionPolicy } from "./useReducedMotionPolicy";

export function usePressable() {
  const reduced = useReducedMotionPolicy();
  const hapticsEnabled = useUiStore((s) => s.hapticsEnabled);

  const triggerHaptic = useCallback(() => {
    if (reduced || !hapticsEnabled) return;
    if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
      navigator.vibrate(10);
    }
  }, [hapticsEnabled, reduced]);

  return {
    whileTap: reduced ? undefined : ({ scale: 0.97 } as const),
    transition: SPRING.snappy,
    triggerHaptic,
  };
}
