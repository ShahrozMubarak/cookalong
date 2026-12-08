"use client";

import { DURATION, getStaggerDelay, SPRING } from "./tokens";
import { useReducedMotionPolicy } from "./useReducedMotionPolicy";

export function useReveal(index = 0) {
  const reduced = useReducedMotionPolicy();
  const hasIO = typeof IntersectionObserver !== "undefined";

  if (!hasIO) {
    return {
      initial: { opacity: 1, y: 0 },
      animate: { opacity: 1, y: 0 },
      transition: { duration: DURATION.micro },
    } as const;
  }

  if (reduced) {
    return {
      initial: { opacity: 0 },
      whileInView: { opacity: 1 },
      viewport: { once: true, amount: 0.15 },
      transition: { duration: DURATION.micro },
    } as const;
  }

  return {
    initial: { opacity: 0, y: 16 },
    whileInView: { opacity: 1, y: 0 },
    viewport: { once: true, amount: 0.15 },
    transition: { ...SPRING.soft, delay: getStaggerDelay(index) },
  } as const;
}
