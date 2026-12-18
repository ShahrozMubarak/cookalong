"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import { MotionConfig } from "motion/react";
import { useReducedMotionPolicy } from "./useReducedMotionPolicy";

let activeLenis: Lenis | null = null;

export function getLenisInstance(): Lenis | null {
  return activeLenis;
}

export function MotionProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? "/";
  const reducedMotion = useReducedMotionPolicy();
  const lenisRef = useRef<Lenis | null>(null);

  // Create Lenis once per reduced-motion mode instead of tearing down on every route change.
  useEffect(() => {
    if (typeof window === "undefined") return;
    gsap.registerPlugin(ScrollTrigger);
    ScrollTrigger.config({ ignoreMobileResize: true });

    if (reducedMotion) {
      return;
    }

    const lenis = new Lenis({
      autoRaf: false,
      duration: 0.9,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
    });
    lenisRef.current = lenis;
    activeLenis = lenis;

    lenis.on("scroll", ScrollTrigger.update);
    const tick = (timeSec: number) => {
      lenis.raf(timeSec * 1000);
    };
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    return () => {
      gsap.ticker.remove(tick);
      lenis.destroy();
      if (activeLenis === lenis) {
        activeLenis = null;
      }
      lenisRef.current = null;
    };
  }, [reducedMotion]);

  // Reset scroll cleanly when navigating between pages without recreating Lenis.
  useEffect(() => {
    if (typeof window === "undefined") return;
    lenisRef.current?.scrollTo(0, { immediate: true });
    if (typeof ScrollTrigger !== "undefined") {
      ScrollTrigger.refresh();
    }
  }, [pathname]);

  return (
    <MotionConfig reducedMotion={reducedMotion ? "always" : "never"}>
      {children}
    </MotionConfig>
  );
}
