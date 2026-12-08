"use client";

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { Volume2, VolumeX } from "lucide-react";
import { motion } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { copy } from "@cookalong/config";
import { unlockSharedAudio } from "@/lib/audio";
import { island } from "@/lib/island";
import { useReducedMotionPolicy, useReveal } from "@/lib/motion";
import { getLandingAudio, type LandingAudioId } from "./assets";
import { VoiceLineCanvas } from "./VoiceLineCanvas";

export const LANDING_DEMO_ISLAND_ID = "landing-demo-island";

function pushDemoIslandStep(stepIndex: number): void {
  const clamped = Math.max(0, Math.min(4, stepIndex));
  const step = copy.landing.islandDemoSteps[clamped] ?? copy.landing.islandDemoSteps[0];

  // Clear previous activity/queue entry for this demo ID so kind switches never collide
  island.end(LANDING_DEMO_ISLAND_ID);

  if (step.key === "timer") {
    island.show({
      id: LANDING_DEMO_ISLAND_ID,
      kind: "timer-running",
      data: {
        title: step.title,
        subtitle: step.label,
        remainingText: "04:12",
        preferredSize: "compact",
      },
    });
    return;
  }

  if (step.key === "audio") {
    island.show({
      id: LANDING_DEMO_ISLAND_ID,
      kind: "audio-playing",
      data: {
        title: step.title,
        subtitle: step.label,
        preferredSize: "compact",
      },
    });
    return;
  }

  if (step.key === "download") {
    island.show({
      id: LANDING_DEMO_ISLAND_ID,
      kind: "progress",
      data: {
        title: step.title,
        subtitle: step.label,
        progress: 68,
        preferredSize: "compact",
      },
    });
    return;
  }

  if (step.key === "done") {
    island.show({
      id: LANDING_DEMO_ISLAND_ID,
      kind: "toast",
      data: {
        title: step.title,
        subtitle: step.label,
        tone: "success",
        autoDismissMs: 5000,
      },
    });
    return;
  }

  island.show({
    id: LANDING_DEMO_ISLAND_ID,
    kind: "audio-playing",
    data: {
      title: step.title,
      subtitle: step.label,
      preferredSize: "medium",
    },
  });
}

function AskQuestionBubble({
  index,
  stepLabel,
  question,
  answer,
  author,
}: {
  index: number;
  stepLabel: string;
  question: string;
  answer: string;
  author: string;
}) {
  const reveal = useReveal(index * 2);

  return (
    <motion.div
      {...reveal}
      className="space-y-3 rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface)] p-5"
    >
      <div className="flex items-center gap-2">
        <span className="inline-block h-2.5 w-2.5 rounded-full bg-[var(--accent)]" aria-hidden="true" />
        <span className="text-xs font-bold uppercase tracking-wide text-[color:var(--text)]">
          {stepLabel}
        </span>
      </div>
      <p className="text-base font-bold text-[color:var(--text)]">{question}</p>
      <div className="rounded-[var(--radius-control)] bg-[var(--surface-2)] p-3.5 border border-[var(--border)]">
        <div className="text-xs font-extrabold text-[color:var(--text)]">{author}</div>
        <p className="mt-1 text-sm font-medium text-[color:var(--text)]">{answer}</p>
      </div>
    </motion.div>
  );
}

export function LandingScenes3To5() {
  const reducedMotion = useReducedMotionPolicy();

  // Scene 3: Listen for the sizzle audio chips (gesture-gated)
  const [activeChip, setActiveChip] = useState<LandingAudioId | null>(null);
  const [chipLevel, setChipLevel] = useState(0);
  const binsRef = useRef<Uint8Array | null>(null);
  const sourceRef = useRef<AudioBufferSourceNode | null>(null);
  const meterRafRef = useRef<number>(0);
  const synthIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const stopChipAudio = useCallback(() => {
    if (meterRafRef.current) {
      cancelAnimationFrame(meterRafRef.current);
      meterRafRef.current = 0;
    }
    if (synthIntervalRef.current) {
      clearInterval(synthIntervalRef.current);
      synthIntervalRef.current = null;
    }
    if (sourceRef.current) {
      try {
        sourceRef.current.stop();
        sourceRef.current.disconnect();
      } catch {
        // Ignore already-stopped source node
      }
      sourceRef.current = null;
    }
    binsRef.current = null;
    setActiveChip(null);
    setChipLevel(0);
  }, []);

  useEffect(() => {
    return () => {
      stopChipAudio();
    };
  }, [stopChipAudio]);

  const handleToggleChip = async (chipId: LandingAudioId) => {
    if (activeChip === chipId) {
      stopChipAudio();
      return;
    }

    stopChipAudio();
    setActiveChip(chipId);

    try {
      const ctx = await unlockSharedAudio();
      if (!ctx || typeof ctx.decodeAudioData !== "function") {
        synthIntervalRef.current = setInterval(() => {
          setChipLevel(0.45 + Math.random() * 0.45);
        }, 160);
        return;
      }

      const asset = getLandingAudio(chipId);
      const res = await fetch(asset.src);
      if (!res.ok) throw new Error("Failed to fetch chip audio");
      const buf = await res.arrayBuffer();
      const decoded = await ctx.decodeAudioData(buf.slice(0));

      const source = ctx.createBufferSource();
      source.buffer = decoded;
      source.loop = true;

      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.72;
      source.connect(analyser);
      analyser.connect(ctx.destination);

      const bins = new Uint8Array(analyser.frequencyBinCount);
      binsRef.current = bins;
      sourceRef.current = source;

      const tick = () => {
        if (!binsRef.current) return;
        analyser.getByteFrequencyData(bins);
        let sum = 0;
        for (let i = 0; i < bins.length; i++) sum += bins[i] ?? 0;
        setChipLevel(Math.min(1, sum / (bins.length * 150)));
        meterRafRef.current = requestAnimationFrame(tick);
      };

      source.start(0);
      meterRafRef.current = requestAnimationFrame(tick);
    } catch {
      if (!synthIntervalRef.current) {
        synthIntervalRef.current = setInterval(() => {
          setChipLevel(0.42 + Math.random() * 0.4);
        }, 160);
      }
    }
  };

  // Scene 5: Timers that follow you (drives real Island component cleanly on scroll or selection)
  const scene5Ref = useRef<HTMLElement | null>(null);
  const [scene5InView, setScene5InView] = useState(false);
  const [demoStepIndex, setDemoStepIndex] = useState(0);

  useEffect(() => {
    return () => {
      island.end(LANDING_DEMO_ISLAND_ID);
    };
  }, []);

  useEffect(() => {
    const el = scene5Ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;

    const obs = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        setScene5InView(entry.isIntersecting);
        if (!entry.isIntersecting) {
          island.end(LANDING_DEMO_ISLAND_ID);
        }
      },
      { threshold: 0.2 },
    );

    obs.observe(el);
    return () => {
      obs.disconnect();
      island.end(LANDING_DEMO_ISLAND_ID);
    };
  }, []);

  useEffect(() => {
    const el = scene5Ref.current;
    if (
      !el ||
      reducedMotion ||
      typeof window === "undefined" ||
      typeof window.matchMedia !== "function"
    ) {
      return;
    }

    gsap.registerPlugin(ScrollTrigger);
    const totalSteps = copy.landing.islandDemoSteps.length;
    const ctx = gsap.context(() => {
      ScrollTrigger.create({
        trigger: el,
        start: "top 65%",
        end: "bottom 45%",
        scrub: true,
        onUpdate: (self) => {
          const nextIdx = Math.min(totalSteps - 1, Math.floor(self.progress * totalSteps));
          setDemoStepIndex(nextIdx);
        },
        onLeave: () => island.end(LANDING_DEMO_ISLAND_ID),
        onLeaveBack: () => island.end(LANDING_DEMO_ISLAND_ID),
      });
    }, scene5Ref);

    ScrollTrigger.refresh();
    return () => {
      ctx.revert();
    };
  }, [reducedMotion]);

  useEffect(() => {
    if (!scene5InView) {
      island.end(LANDING_DEMO_ISLAND_ID);
      return;
    }
    pushDemoIslandStep(demoStepIndex);
  }, [demoStepIndex, scene5InView]);

  return (
    <>
      {/* Scene 3: Listen for the sizzle */}
      <section
        data-testid="landing-scene-sizzle"
        aria-labelledby="sizzle-heading"
        className="w-full py-16 md:py-24"
      >
        <div className="mx-auto max-w-[var(--content-max)] space-y-8 px-5 text-center md:px-8 lg:px-12">
          <div className="space-y-3">
            <h2 id="sizzle-heading" className="type-h1 text-[color:var(--text)]">
              {copy.landing.sizzleHeading}
            </h2>
            <p className="type-body mx-auto max-w-[44ch] text-[color:var(--text)]">
              {copy.landing.sizzleSubtitle}
            </p>
          </div>

          <div
            role="group"
            aria-label={copy.landing.sizzleHeading}
            className="flex flex-wrap items-center justify-center gap-3"
          >
            {copy.landing.sizzleChips.map((chip) => {
              const id = chip.id as LandingAudioId;
              const isPlaying = activeChip === id;
              return (
                <button
                  key={chip.id}
                  type="button"
                  data-sizzle-chip={chip.id}
                  aria-pressed={isPlaying}
                  onClick={() => void handleToggleChip(id)}
                  className={`ui-touch-target inline-flex min-h-[44px] items-center gap-2 rounded-[var(--radius-pill)] px-5 py-2.5 text-base font-semibold transition-transform duration-150 active:scale-[0.97] ${
                    isPlaying
                      ? "bg-[var(--ink)] text-[color:var(--text-inverse)]"
                      : "border border-[var(--border)] bg-[var(--surface)] text-[color:var(--text)]"
                  }`}
                >
                  {isPlaying ? (
                    <Volume2 aria-hidden="true" className="h-4 w-4 text-[var(--accent)]" />
                  ) : (
                    <VolumeX aria-hidden="true" className="h-4 w-4 text-[color:var(--text)]" />
                  )}
                  <span>{chip.label}</span>
                </button>
              );
            })}
          </div>

          <div className="mx-auto w-full max-w-3xl">
            <VoiceLineCanvas
              dataTestId="sizzle-voice-line"
              audioBinsRef={binsRef}
              audioActive={activeChip !== null}
              audioLevel={chipLevel}
              height={120}
            />
          </div>
        </div>
      </section>

      {/* Scene 4: Ask on any step (Wide pastel sage card #1 of <= 3 landing card budget) */}
      <section
        data-testid="landing-scene-ask"
        aria-labelledby="ask-heading"
        className="w-full py-12 md:py-20"
      >
        <div className="mx-auto max-w-[var(--content-max)] px-5 md:px-8 lg:px-12">
          <div
            data-landing-card="ask"
            className="rounded-[var(--radius-card)] bg-[var(--sage)] p-6 md:p-10 space-y-8"
          >
            <div className="max-w-[52ch] space-y-2">
              <h2 id="ask-heading" className="type-h1 text-[color:var(--text)]">
                {copy.landing.askHeading}
              </h2>
              <p className="type-body text-[color:var(--text)]">{copy.landing.askSubtitle}</p>
            </div>

            {/* Step timeline bar */}
            <div aria-hidden="true" className="relative flex items-center justify-between py-2">
              <div className="absolute inset-x-0 top-1/2 h-[2px] -translate-y-1/2 bg-[var(--ink)] opacity-25" />
              {[1, 2, 3, 4, 5].map((tick) => {
                const pinned = tick === 2 || tick === 4;
                return (
                  <span
                    key={tick}
                    className={`relative z-10 inline-flex h-4 w-4 items-center justify-center rounded-full ${
                      pinned ? "bg-[var(--accent)] ring-4 ring-[var(--surface)]" : "bg-[var(--ink)]"
                    }`}
                  />
                );
              })}
            </div>

            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              {copy.landing.askTimelineQuestions.map((item, idx) => (
                <AskQuestionBubble
                  key={item.stepLabel}
                  index={idx}
                  stepLabel={item.stepLabel}
                  question={item.question}
                  answer={item.answer}
                  author={item.author}
                />
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Scene 5: Timers that follow you (Live Island showcase) */}
      <section
        ref={scene5Ref}
        data-testid="landing-scene-island-demo"
        data-demo-step={demoStepIndex}
        data-demo-active={scene5InView ? "true" : "false"}
        aria-labelledby="island-demo-heading"
        className="w-full py-16 md:py-24"
      >
        <div className="mx-auto max-w-[var(--content-max)] space-y-8 px-5 md:px-8 lg:px-12">
          <div className="mx-auto max-w-[54ch] space-y-2 text-center">
            <h2 id="island-demo-heading" className="type-h1 text-[color:var(--text)]">
              {copy.landing.islandDemoHeading}
            </h2>
            <p className="type-body text-[color:var(--text)]">{copy.landing.islandDemoSubtitle}</p>
          </div>

          <div
            role="group"
            aria-label={copy.landing.islandDemoHeading}
            className="mx-auto grid max-w-3xl grid-cols-1 gap-3"
          >
            {copy.landing.islandDemoSteps.map((step, idx) => {
              const isCurrent = demoStepIndex === idx;
              return (
                <button
                  key={step.key}
                  type="button"
                  data-island-demo-step={step.key}
                  aria-pressed={isCurrent}
                  onClick={() => {
                    setScene5InView(true);
                    setDemoStepIndex(idx);
                    pushDemoIslandStep(idx);
                  }}
                  className={`ui-touch-target flex min-h-[52px] w-full flex-wrap items-center justify-between gap-3 rounded-[var(--radius-control)] border px-5 py-3 text-left transition-transform duration-150 active:scale-[0.99] ${
                    isCurrent
                      ? "border-[var(--ink)] bg-[var(--ink)] text-[color:var(--text-inverse)]"
                      : "border-[var(--border)] bg-[var(--surface)] text-[color:var(--text)]"
                  }`}
                >
                  <span className="text-sm font-bold md:text-base">{step.label}</span>
                  <span className="text-xs font-extrabold tabular-nums">{step.title}</span>
                </button>
              );
            })}
          </div>
        </div>
      </section>
    </>
  );
}
