"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { copy } from "@cookalong/config";
import { useReducedMotionPolicy } from "@/lib/motion";
import { LANDING_DISH_STAGES } from "./assets";
import { CutoutImage } from "./CutoutImage";
import { DishDissolveWebGL } from "./DishDissolveWebGL";

export interface CookStageProjection {
  stageIndex: number;
  nextStageIndex: number;
  blend: number;
}

export function mapScrollProgressToCookStage(
  progress: number,
  totalStages = 5,
): CookStageProjection {
  const clamped = Math.max(0, Math.min(1, progress));
  if (totalStages <= 1) {
    return { stageIndex: 0, nextStageIndex: 0, blend: 0 };
  }
  const scaled = clamped * (totalStages - 1);
  const stageIndex = Math.min(totalStages - 1, Math.floor(scaled));
  const nextStageIndex = Math.min(totalStages - 1, stageIndex + 1);
  const blend = stageIndex === nextStageIndex ? 0 : scaled - stageIndex;
  return { stageIndex, nextStageIndex, blend };
}

const SCRUBBER_BARS = 36;

export function LandingScrollToCook({ forceFallback = false }: { forceFallback?: boolean }) {
  const sectionRef = useRef<HTMLElement | null>(null);
  const reducedMotion = useReducedMotionPolicy();
  const [scrollProgress, setScrollProgress] = useState(0);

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
        start: "top top",
        end: "bottom bottom",
        scrub: true,
        onUpdate: (self) => {
          setScrollProgress(self.progress);
        },
      });
    }, sectionRef);

    ScrollTrigger.refresh();
    return () => {
      ctx.revert();
    };
  }, [reducedMotion]);

  const projection = useMemo(
    () => mapScrollProgressToCookStage(scrollProgress, copy.landing.scrollToCookSteps.length),
    [scrollProgress],
  );

  const jumpToStage = (stageIdx: number) => {
    const targetProgress = stageIdx / Math.max(1, copy.landing.scrollToCookSteps.length - 1);
    setScrollProgress(targetProgress);

    const el = sectionRef.current;
    if (!el || typeof window === "undefined") return;
    const rect = el.getBoundingClientRect();
    const topAbs = window.scrollY + rect.top;
    const scrollableSpan = Math.max(1, el.offsetHeight - window.innerHeight);
    window.scrollTo({
      top: topAbs + targetProgress * scrollableSpan,
      behavior: reducedMotion ? "auto" : "smooth",
    });
  };

  if (reducedMotion) {
    return (
      <section
        ref={sectionRef}
        data-testid="landing-scroll-to-cook"
        data-scroll-cook-mode="reduced-motion"
        data-active-stage={0}
        aria-labelledby="scroll-to-cook-heading"
        className="w-full py-14 md:py-20"
      >
        <div className="mx-auto max-w-[var(--content-max)] space-y-10 px-5 md:px-8 lg:px-12">
          <div className="space-y-2 text-center">
            <h2 id="scroll-to-cook-heading" className="type-h1 text-[color:var(--text)]">
              {copy.landing.scrollToCookHeading}
            </h2>
            <p className="type-body mx-auto max-w-[44ch] text-[color:var(--text)]">
              {copy.landing.scrollToCookSubtitle}
            </p>
          </div>

          <div className="space-y-8">
            {copy.landing.scrollToCookSteps.map((step, idx) => {
              const asset = LANDING_DISH_STAGES[idx] ?? LANDING_DISH_STAGES[0]!;
              return (
                <article
                  key={step.stage}
                  data-cook-step={idx}
                  className="grid grid-cols-1 items-center gap-6 md:grid-cols-2"
                >
                  <p className="text-xl font-bold leading-snug text-[color:var(--text)]">
                    {step.lead}{" "}
                    <span className="inline-block rounded-[var(--radius-pill)] bg-[var(--ink)] px-2.5 py-0.5 text-[color:var(--text-inverse)]">
                      {step.highlight}
                    </span>{" "}
                    {step.tail}
                  </p>
                  <div className="mx-auto w-full max-w-[340px]">
                    <CutoutImage id={asset.id} alt={asset.label} />
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>
    );
  }

  return (
    <section
      ref={sectionRef}
      data-testid="landing-scroll-to-cook"
      data-scroll-cook-mode="pinned"
      data-playhead={scrollProgress.toFixed(3)}
      data-active-stage={projection.stageIndex}
      aria-labelledby="scroll-to-cook-heading"
      className="relative w-full min-h-[340vh]"
    >
      <div className="sticky top-16 flex min-h-[calc(100vh-4rem)] w-full items-center py-4 md:py-10">
        <div className="mx-auto grid w-full max-w-[var(--content-max)] grid-cols-1 items-center gap-4 px-5 md:grid-cols-12 md:gap-8 md:px-8 lg:px-12">
          {/* Left / Top Transcript Lines */}
          <div className="space-y-3 md:col-span-5 md:space-y-5">
            <div className="space-y-1">
              <h2 id="scroll-to-cook-heading" className="type-h2 text-[color:var(--text)]">
                {copy.landing.scrollToCookHeading}
              </h2>
              <p className="text-sm font-semibold text-[color:var(--text)]">
                {copy.landing.scrollToCookSubtitle}
              </p>
            </div>

            <ol className="space-y-2 md:space-y-3" data-testid="scroll-cook-transcript">
              {copy.landing.scrollToCookSteps.map((step, idx) => {
                const isActive = idx === projection.stageIndex;
                return (
                  <li key={step.stage} data-cook-step={idx} data-active={isActive ? "true" : "false"}>
                    <p
                      className={
                        isActive
                          ? "text-lg font-extrabold leading-snug text-[color:var(--text)] md:text-2xl"
                          : "text-xs font-medium leading-snug text-[color:var(--text)] md:text-base"
                      }
                    >
                      {step.lead}{" "}
                      <span
                        className={
                          isActive
                            ? "inline-block rounded-[var(--radius-pill)] bg-[var(--ink)] px-2.5 py-0.5 text-[color:var(--text-inverse)]"
                            : "inline-block font-semibold"
                        }
                      >
                        {step.highlight}
                      </span>{" "}
                      {step.tail}
                    </p>
                  </li>
                );
              })}
            </ol>
          </div>

          {/* Center Dish Stage + Bottom Waveform Scrubber */}
          <div className="flex flex-col items-center gap-4 md:col-span-7 md:gap-6">
            <div className="w-full max-w-[260px] sm:max-w-[340px] md:max-w-[460px]">
              <DishDissolveWebGL
                stageIndex={projection.stageIndex}
                nextStageIndex={projection.nextStageIndex}
                blend={projection.blend}
                forceFallback={forceFallback}
              />
            </div>

            <div className="w-full max-w-[460px] space-y-2">
              <div
                aria-hidden="true"
                className="relative flex h-9 w-full items-center justify-between gap-[3px] overflow-hidden"
              >
                {Array.from({ length: SCRUBBER_BARS }).map((_, idx) => {
                  const u = idx / (SCRUBBER_BARS - 1);
                  const passed = u <= scrollProgress;
                  const h = 10 + Math.round(14 * (0.4 + 0.6 * Math.abs(Math.sin(idx * 0.65))));
                  return (
                    <span
                      key={idx}
                      className={`w-[3px] rounded-full ${
                        passed ? "bg-[var(--accent)]" : "bg-[var(--ink)] opacity-35"
                      }`}
                      style={{ height: `${h}px` }}
                    />
                  );
                })}
                <div
                  data-testid="scroll-cook-playhead"
                  style={{
                    transform: `translate3d(${(scrollProgress * 100).toFixed(1)}%, 0, 0)`,
                  }}
                  className="pointer-events-none absolute inset-y-0 left-0 w-full"
                >
                  <span className="block h-full w-[3px] rounded-full bg-[var(--accent)]" />
                </div>
              </div>

              <div
                role="group"
                aria-label="Cooking stage ticks"
                className="flex items-center justify-between gap-2"
              >
                {copy.landing.scrollToCookSteps.map((step, idx) => {
                  const isActive = idx === projection.stageIndex;
                  return (
                    <button
                      key={step.stage}
                      type="button"
                      onClick={() => jumpToStage(idx)}
                      aria-label={`Stage ${idx + 1}: ${step.highlight}`}
                      aria-pressed={isActive}
                      className={`ui-touch-target inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[var(--radius-pill)] px-3 text-xs font-bold tabular-nums ${
                        isActive
                          ? "bg-[var(--ink)] text-[color:var(--text-inverse)]"
                          : "border border-[var(--border)] bg-[var(--surface)] text-[color:var(--text)]"
                      }`}
                    >
                      {`0${idx + 1}`}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
