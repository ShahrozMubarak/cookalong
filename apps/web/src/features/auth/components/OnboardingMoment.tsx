"use client";

import { Check } from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { copy } from "@cookalong/config";
import { Button } from "@cookalong/ui";
import { island } from "@/lib/island";
import { SPRING, useReducedMotionPolicy } from "@/lib/motion";

export interface OnboardingResult {
  diets: string[];
  cuisines: string[];
  spiceLevel: string;
}

export function OnboardingMoment({
  handle = "cook",
  onComplete,
  onSkip,
}: {
  handle?: string;
  onComplete?: (result: OnboardingResult) => void | Promise<void>;
  onSkip?: () => void;
}) {
  const reducedMotion = useReducedMotionPolicy();
  const [diets, setDiets] = useState<string[]>([]);
  const [cuisines, setCuisines] = useState<string[]>([]);
  const [spiceLevel, setSpiceLevel] = useState<string>("Medium");
  const [finished, setFinished] = useState(false);

  const initialLetter = (handle.replace(/^@/, "").trim().charAt(0) || "C").toUpperCase();

  useEffect(() => {
    if (!finished) return;
    island.show({
      id: "onboarding-complete",
      kind: "toast",
      data: {
        title: `${copy.onboarding.welcomePrefix}, @${handle.replace(/^@/, "")}`,
        tone: "success",
        autoDismissMs: 4200,
      },
    });
  }, [finished, handle]);

  const toggleSelection = (list: string[], setList: (next: string[]) => void, value: string) => {
    setList(list.includes(value) ? list.filter((x) => x !== value) : [...list, value]);
  };

  const handleFinish = async () => {
    setFinished(true);
    await onComplete?.({ diets, cuisines, spiceLevel });
  };

  return (
    <section
      data-testid="onboarding-moment"
      aria-labelledby="onboarding-heading"
      className="rounded-[var(--radius-card)] bg-[var(--cream)] p-6 md:p-8 space-y-6 text-[color:var(--text)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <motion.span
            data-testid="verified-stamp"
            initial={reducedMotion ? false : { scale: 1.18, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={reducedMotion ? { duration: 0 } : SPRING.snappy}
            className="inline-flex items-center gap-1.5 rounded-[var(--radius-pill)] bg-[var(--ink)] px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-[color:var(--text-inverse)]"
          >
            <Check className="h-3.5 w-3.5" strokeWidth={2.5} aria-hidden="true" />
            {copy.onboarding.verifiedStamp}
          </motion.span>
          <h2 id="onboarding-heading" className="type-h2 pt-1">
            {copy.onboarding.heading}
          </h2>
          <p className="text-sm font-medium">{copy.onboarding.subtitle}</p>
        </div>

        {/* Waveform assembling into user's initial emblem */}
        <div
          data-testid="waveform-avatar"
          data-assembled={finished ? "true" : "false"}
          aria-label={copy.onboarding.avatarReadyLabel}
          className="relative flex h-16 w-24 items-center justify-center rounded-[var(--radius-control)] bg-[var(--surface)] px-3"
        >
          <div aria-hidden="true" className="flex items-center gap-1">
            {[14, 24, 34, 38, 30, 22, 14].map((barH, idx) => (
              <motion.span
                key={idx}
                animate={
                  reducedMotion
                    ? undefined
                    : finished
                      ? { scaleY: 0.35, opacity: 0.35 }
                      : { scaleY: 1, opacity: 1 }
                }
                transition={SPRING.soft}
                style={{ height: `${barH}px` }}
                className={`w-1 rounded-full ${
                  idx === 3 ? "bg-[var(--accent)]" : "bg-[var(--ink)]"
                }`}
              />
            ))}
          </div>
          {finished ? (
            <motion.span
              initial={reducedMotion ? false : { scale: 0.75, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={reducedMotion ? { duration: 0 } : SPRING.snappy}
              className="absolute inline-flex h-11 w-11 items-center justify-center rounded-full bg-[var(--ink)] text-lg font-extrabold text-[color:var(--text-inverse)]"
            >
              {initialLetter}
            </motion.span>
          ) : null}
        </div>
      </div>

      {!finished ? (
        <div className="space-y-5">
          <div className="space-y-2">
            <div className="text-xs font-extrabold uppercase tracking-wider">
              {copy.onboarding.dietsLabel}
            </div>
            <div role="group" aria-label={copy.onboarding.dietsLabel} className="flex flex-wrap gap-2">
              {copy.onboarding.diets.map((item) => {
                const selected = diets.includes(item);
                return (
                  <motion.button
                    key={item}
                    type="button"
                    aria-pressed={selected}
                    animate={reducedMotion ? undefined : { scale: selected ? 1.03 : 1 }}
                    transition={SPRING.snappy}
                    onClick={() => toggleSelection(diets, setDiets, item)}
                    className={`ui-touch-target min-h-[44px] rounded-[var(--radius-pill)] border-2 px-4 py-2 text-sm font-bold focus-visible:outline-[3px] focus-visible:outline-[var(--text)] focus-visible:outline-offset-2 ${
                      selected
                        ? "border-[var(--ink)] bg-[var(--ink)] text-[color:var(--text-inverse)]"
                        : "border-[var(--ink)] bg-transparent text-[color:var(--text)]"
                    }`}
                  >
                    {item}
                  </motion.button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-extrabold uppercase tracking-wider">
              {copy.onboarding.cuisinesLabel}
            </div>
            <div
              role="group"
              aria-label={copy.onboarding.cuisinesLabel}
              className="flex flex-wrap gap-2"
            >
              {copy.onboarding.cuisines.map((item) => {
                const selected = cuisines.includes(item);
                return (
                  <motion.button
                    key={item}
                    type="button"
                    aria-pressed={selected}
                    animate={reducedMotion ? undefined : { scale: selected ? 1.03 : 1 }}
                    transition={SPRING.snappy}
                    onClick={() => toggleSelection(cuisines, setCuisines, item)}
                    className={`ui-touch-target min-h-[44px] rounded-[var(--radius-pill)] border-2 px-4 py-2 text-sm font-bold focus-visible:outline-[3px] focus-visible:outline-[var(--text)] focus-visible:outline-offset-2 ${
                      selected
                        ? "border-[var(--ink)] bg-[var(--ink)] text-[color:var(--text-inverse)]"
                        : "border-[var(--ink)] bg-transparent text-[color:var(--text)]"
                    }`}
                  >
                    {item}
                  </motion.button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-extrabold uppercase tracking-wider">
              {copy.onboarding.spiceLabel}
            </div>
            <div
              role="group"
              aria-label={copy.onboarding.spiceLabel}
              className="flex flex-wrap gap-2"
            >
              {copy.onboarding.spiceLevels.map((level) => {
                const selected = spiceLevel === level;
                return (
                  <motion.button
                    key={level}
                    type="button"
                    aria-pressed={selected}
                    animate={reducedMotion ? undefined : { scale: selected ? 1.03 : 1 }}
                    transition={SPRING.snappy}
                    onClick={() => setSpiceLevel(level)}
                    className={`ui-touch-target min-h-[44px] rounded-[var(--radius-pill)] border-2 px-4 py-2 text-sm font-bold focus-visible:outline-[3px] focus-visible:outline-[var(--text)] focus-visible:outline-offset-2 ${
                      selected
                        ? "border-[var(--ink)] bg-[var(--ink)] text-[color:var(--text-inverse)]"
                        : "border-[var(--ink)] bg-transparent text-[color:var(--text)]"
                    }`}
                  >
                    {level}
                  </motion.button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Button type="button" onClick={() => void handleFinish()}>
              {copy.onboarding.finishCta}
            </Button>
            {onSkip ? (
              <Button type="button" variant="ghost" onClick={onSkip}>
                {copy.onboarding.skipCta}
              </Button>
            ) : null}
          </div>
        </div>
      ) : (
        <div role="status" className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <span className="text-base font-extrabold">
            {`${copy.onboarding.welcomePrefix}, @${handle.replace(/^@/, "")}`}
          </span>
          {onSkip ? (
            <Button type="button" variant="secondary" onClick={onSkip}>
              {copy.common.retry === "Retry" ? "Continue" : "Continue"}
            </Button>
          ) : null}
        </div>
      )}
    </section>
  );
}
