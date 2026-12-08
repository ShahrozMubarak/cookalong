"use client";

import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { copy } from "@cookalong/config";
import { useReducedMotionPolicy } from "@/lib/motion";
import { LANDING_INGREDIENTS } from "./assets";
import { CutoutImage } from "./CutoutImage";

export function computeIngredientRiseState(progress: number, index: number, total: number) {
  const clamped = Math.max(0, Math.min(1, progress));
  const span = 0.34;
  const stepStart = total > 1 ? (index / (total - 1)) * (1 - span) : 0;
  const rawT = Math.max(0, Math.min(1, (clamped - stepStart) / span));
  // Cubic ease-out for smooth physical deceleration without elastic bounce
  const eased = 1 - Math.pow(1 - rawT, 3);
  const translateY = (1 - eased) * 60;
  const scale = 0.7 + 0.3 * eased;
  const rotate = (index % 2 === 0 ? -1 : 1) * (1 - eased) * 5;
  const opacity = eased;
  return { rawT, eased, translateY, scale, rotate, opacity };
}

export function getActiveIngredientIndex(progress: number, total: number): number {
  const clamped = Math.max(0, Math.min(1, progress));
  if (clamped < 0.04) return -1;
  return Math.min(total - 1, Math.floor(clamped * total));
}

export function LandingIngredientsRise() {
  const sectionRef = useRef<HTMLElement | null>(null);
  const reducedMotion = useReducedMotionPolicy();
  const [progress, setProgress] = useState(0);
  const [lowEnd, setLowEnd] = useState(false);

  useEffect(() => {
    if (typeof navigator === "undefined") return;
    const conn =
      "connection" in navigator
        ? (navigator as Navigator & { connection?: { saveData?: boolean } }).connection
        : undefined;
    const isLowCpu =
      typeof navigator.hardwareConcurrency === "number" && navigator.hardwareConcurrency <= 4;
    if (conn?.saveData || isLowCpu) {
      setLowEnd(true);
    }
  }, []);

  useEffect(() => {
    const el = sectionRef.current;
    if (
      !el ||
      reducedMotion ||
      typeof window === "undefined" ||
      typeof window.matchMedia !== "function"
    ) {
      return;
    }

    gsap.registerPlugin(ScrollTrigger);
    const ctx = gsap.context(() => {
      ScrollTrigger.create({
        trigger: el,
        start: "top 88%",
        end: "bottom 32%",
        scrub: true,
        onUpdate: (self) => {
          setProgress(self.progress);
        },
      });
    }, sectionRef);

    ScrollTrigger.refresh();
    return () => {
      ctx.revert();
    };
  }, [reducedMotion]);

  const effectiveProgress = reducedMotion ? 1 : progress;
  const activeIndex = useMemo(
    () =>
      reducedMotion
        ? 0
        : getActiveIngredientIndex(effectiveProgress, LANDING_INGREDIENTS.length),
    [effectiveProgress, reducedMotion],
  );

  return (
    <section
      ref={sectionRef}
      data-testid="landing-ingredients-rise"
      data-rise-mode={reducedMotion ? "reduced-motion" : "scrub"}
      data-rise-progress={effectiveProgress.toFixed(3)}
      data-active-ingredient={activeIndex}
      aria-label="Key recipe ingredients"
      className="relative w-full py-12 md:min-h-[60vh] md:py-16"
    >
      {/* Continuous edge-less background tint shift (<= 6% warm pastel tint) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 78% 58% at 50% 50%, color-mix(in srgb, var(--butter) 6%, transparent) 0%, transparent 100%)",
        }}
      />

      <div className="relative mx-auto flex w-full max-w-[var(--content-max)] flex-col items-center gap-10 px-5 md:px-8 lg:px-12">
        <div
          className="grid w-full grid-cols-3 items-end gap-4 sm:gap-6 md:grid-cols-6"
          data-testid="landing-ingredients-grid"
        >
          {LANDING_INGREDIENTS.map((asset, index) => {
            const state = reducedMotion
              ? { translateY: 0, scale: 1, rotate: 0, opacity: 1, eased: 1 }
              : computeIngredientRiseState(effectiveProgress, index, LANDING_INGREDIENTS.length);
            const settled = state.eased >= 0.92;
            const allowFloat = !reducedMotion && !lowEnd && settled;

            return (
              <div
                key={asset.id}
                data-ingredient-index={index}
                data-bar-index={asset.barIndex ?? 0}
                style={{
                  opacity: state.opacity,
                  transform: `translate3d(0, ${state.translateY.toFixed(2)}px, 0) scale(${state.scale.toFixed(3)}) rotate(${state.rotate.toFixed(2)}deg)`,
                  willChange: reducedMotion ? "auto" : "transform, opacity",
                }}
                className="flex flex-col items-center justify-end"
              >
                <div
                  className={allowFloat ? "landing-idle-float w-full max-w-[132px]" : "w-full max-w-[132px]"}
                  style={allowFloat ? { animationDelay: `${index * 0.35}s` } : undefined}
                >
                  <CutoutImage
                    id={asset.id}
                    alt={copy.landing.ingredientLabels[index] ?? asset.label}
                    priority={index < 2}
                  />
                </div>
              </div>
            );
          })}
        </div>

        <p
          data-testid="landing-ingredient-labels"
          className="flex flex-wrap items-center justify-center gap-x-2 gap-y-2 text-center text-base font-bold tracking-tight text-[color:var(--text)] md:text-lg"
        >
          {copy.landing.ingredientLabels.map((label, index) => {
            const isActive = activeIndex === index;
            return (
              <Fragment key={label}>
                <span
                  data-ingredient-pill={index}
                  data-active={isActive ? "true" : "false"}
                  className={`inline-flex items-center rounded-[var(--radius-pill)] px-3 py-1 ${
                    isActive
                      ? "bg-[var(--ink)] text-[color:var(--text-inverse)]"
                      : "bg-transparent text-[color:var(--text)]"
                  }`}
                >
                  {label}
                </span>
                {index < copy.landing.ingredientLabels.length - 1 ? (
                  <span aria-hidden="true" className="text-[color:var(--text)]">
                    ·
                  </span>
                ) : null}
              </Fragment>
            );
          })}
        </p>
      </div>
    </section>
  );
}
