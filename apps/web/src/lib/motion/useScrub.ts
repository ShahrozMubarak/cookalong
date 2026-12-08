"use client";

import { useEffect, type RefObject } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useReducedMotionPolicy } from "./useReducedMotionPolicy";

export interface UseScrubOptions {
  start?: string;
  end?: string;
  onProgress: (progress: number) => void;
}

export function useScrub(ref: RefObject<HTMLElement | null>, options: UseScrubOptions) {
  const reduced = useReducedMotionPolicy();
  const { start = "top bottom", end = "bottom top", onProgress } = options;

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof window === "undefined") return;

    if (reduced) {
      onProgress(1);
      return;
    }

    gsap.registerPlugin(ScrollTrigger);
    const ctx = gsap.context(() => {
      ScrollTrigger.create({
        trigger: el,
        start,
        end,
        scrub: true,
        onUpdate: (self) => onProgress(self.progress),
      });
    }, el);

    return () => ctx.revert();
  }, [ref, start, end, onProgress, reduced]);
}
