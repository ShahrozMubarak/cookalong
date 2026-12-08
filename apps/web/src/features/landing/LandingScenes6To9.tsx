"use client";

import { Minus, Pause, Play, Plus } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { BRAND_NAME, copy, ROUTES } from "@cookalong/config";
import { TicketTear } from "@/components/delight";
import { unlockSharedAudio } from "@/lib/audio";
import { useReducedMotionPolicy, useReveal } from "@/lib/motion";
import { CutoutImage } from "./CutoutImage";
import { getLandingAudio, LANDING_STUDIO_STEP_IDS } from "./assets";
import { VoiceLineCanvas } from "./VoiceLineCanvas";

function formatScaledAmount(baseAmount: number, servings: number): string {
  const scaled = (baseAmount * servings) / 4;
  return Number.isInteger(scaled) ? String(scaled) : scaled.toFixed(1).replace(/\.0$/, "");
}

function StudioStepSegment({
  index,
  imageId,
  label,
  duration,
  dropPercent,
  flagged,
}: {
  index: number;
  imageId: (typeof LANDING_STUDIO_STEP_IDS)[number];
  label: string;
  duration: string;
  dropPercent: number;
  flagged: boolean;
}) {
  const reveal = useReveal(index * 2);

  return (
    <motion.div
      {...reveal}
      className="flex flex-col justify-between gap-4 rounded-[var(--radius-control)] bg-[var(--surface)] p-4"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-2 text-xs font-extrabold text-[color:var(--text)]">
          <span
            aria-hidden="true"
            className={`inline-block h-2.5 w-2.5 rounded-full ${
              flagged ? "bg-[var(--accent)]" : "bg-[var(--ink)]"
            }`}
          />
          {label}
        </span>
        <span className="text-xs font-bold tabular-nums text-[color:var(--text)]">{duration}</span>
      </div>

      {/* Step waveform segment + popping cutout thumbnail */}
      <div className="flex items-center gap-3">
        <div className="w-16 shrink-0">
          <CutoutImage id={imageId} className="w-full" />
        </div>
        <div
          aria-hidden="true"
          className="flex h-10 flex-1 items-center gap-1 rounded-[10px] bg-[var(--surface-2)] px-2.5"
        >
          {[0.38, 0.72, 0.94, 0.56, 0.85, 0.44, 0.68, 0.32].map((bar, barIdx) => (
            <span
              key={barIdx}
              style={{ height: `${Math.round(bar * 28)}px` }}
              className={`w-1 flex-1 rounded-full ${
                flagged && (barIdx === 2 || barIdx === 3)
                  ? "bg-[var(--accent)]"
                  : "bg-[var(--ink)]"
              }`}
            />
          ))}
        </div>
      </div>

      {/* Drop-off heatmap bar */}
      <div className="space-y-1">
        <div className="flex items-center justify-between text-xs font-bold tabular-nums text-[color:var(--text)]">
          <span>Replay peak</span>
          <span>{dropPercent}%</span>
        </div>
        <div className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--surface-2)]">
          <div
            data-flagged-bar={flagged ? "true" : "false"}
            style={{ width: `${dropPercent}%` }}
            className={`h-full rounded-full ${flagged ? "bg-[var(--accent)]" : "bg-[var(--ink)]"}`}
          />
        </div>
      </div>
    </motion.div>
  );
}

export function LandingScenes6To9({ isAuthed = false }: { isAuthed?: boolean }) {
  const router = useRouter();
  const reducedMotion = useReducedMotionPolicy();
  const [servings, setServings] = useState(4);
  const [ticketTorn, setTicketTorn] = useState(false);

  // Scene 8 family voice playback (gesture-gated)
  const [familyAudioActive, setFamilyAudioActive] = useState(false);
  const [familyAudioLevel, setFamilyAudioLevel] = useState(0);
  const familyAudioRef = useRef<HTMLAudioElement | null>(null);
  const familyBinsRef = useRef<Uint8Array | null>(null);
  const familyAnalyserRef = useRef<AnalyserNode | null>(null);
  const familySourceRef = useRef<MediaElementAudioSourceNode | null>(null);
  const familyRafRef = useRef<number>(0);

  // Scene 9 dormant waveform wake state on CTA hover/focus
  const [ctaAwake, setCtaAwake] = useState(false);

  const stopFamilyAudio = useCallback(() => {
    if (familyRafRef.current) {
      window.cancelAnimationFrame(familyRafRef.current);
      familyRafRef.current = 0;
    }
    if (familyAudioRef.current) {
      familyAudioRef.current.pause();
      familyAudioRef.current.currentTime = 0;
    }
    setFamilyAudioActive(false);
    setFamilyAudioLevel(0);
  }, []);

  useEffect(() => stopFamilyAudio, [stopFamilyAudio]);

  const toggleFamilyAudio = async () => {
    if (familyAudioActive) {
      stopFamilyAudio();
      return;
    }

    const asset = getLandingAudio("sample-voice");
    const ctx = await unlockSharedAudio();

    if (!familyAudioRef.current && typeof Audio !== "undefined") {
      const audio = new Audio(asset.src);
      audio.preload = "none";
      audio.onended = () => stopFamilyAudio();
      familyAudioRef.current = audio;
    }

    const audio = familyAudioRef.current;
    if (ctx && audio && !familySourceRef.current) {
      try {
        const src = ctx.createMediaElementSource(audio);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        src.connect(analyser);
        analyser.connect(ctx.destination);
        familySourceRef.current = src;
        familyAnalyserRef.current = analyser;
        familyBinsRef.current = new Uint8Array(analyser.frequencyBinCount);
      } catch {
        familyAnalyserRef.current = null;
      }
    }

    setFamilyAudioActive(true);

    if (audio) {
      try {
        await audio.play();
      } catch {
        setFamilyAudioLevel(0.45);
      }
    } else {
      setFamilyAudioLevel(0.45);
    }

    const pump = () => {
      if (familyAnalyserRef.current && familyBinsRef.current) {
        familyAnalyserRef.current.getByteFrequencyData(
          familyBinsRef.current as Uint8Array<ArrayBuffer>,
        );
        let sum = 0;
        for (let i = 0; i < familyBinsRef.current.length; i++) {
          sum += familyBinsRef.current[i] ?? 0;
        }
        setFamilyAudioLevel(sum / (familyBinsRef.current.length * 255));
      } else {
        setFamilyAudioLevel(0.35 + 0.3 * Math.abs(Math.sin(performance.now() * 0.005)));
      }
      familyRafRef.current = window.requestAnimationFrame(pump);
    };
    familyRafRef.current = window.requestAnimationFrame(pump);
  };

  const primaryCtaHref = isAuthed ? ROUTES.feed : ROUTES.explore;

  return (
    <>
      {/* Scene 6: Scale it. Plan a dawat. (Interactive slider + T-minus timeline + TicketTear) */}
      <section
        data-testid="landing-scene-scale"
        aria-labelledby="scale-heading"
        className="w-full py-16 md:py-24"
      >
        <div className="mx-auto max-w-[var(--content-max)] space-y-10 px-5 md:px-8 lg:px-12">
          <div className="mx-auto max-w-[56ch] space-y-3 text-center">
            <h2 id="scale-heading" className="type-h1 text-[color:var(--text)]">
              {copy.landing.scale.heading}
            </h2>
            <p className="type-body text-[color:var(--text)]">{copy.landing.scale.subtitle}</p>
          </div>

          <div className="mx-auto grid max-w-4xl grid-cols-1 gap-10 md:grid-cols-2 md:items-start">
            {/* Servings slider & live quantities (directly on canvas, no box) */}
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <label
                  htmlFor="landing-servings-slider"
                  className="text-base font-extrabold text-[color:var(--text)]"
                >
                  {copy.landing.scale.servingsLabel}:{" "}
                  <span data-testid="landing-servings-value" className="tabular-nums">
                    {servings}
                  </span>
                </label>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-label={copy.landing.scale.decreaseServings}
                    onClick={() => setServings((s) => Math.max(2, s - 1))}
                    className="ui-touch-target inline-flex h-11 w-11 items-center justify-center rounded-full border-2 border-[var(--ink)] bg-transparent text-[color:var(--text)] focus-visible:outline-[3px] focus-visible:outline-[var(--text)] focus-visible:outline-offset-2"
                  >
                    <Minus className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label={copy.landing.scale.increaseServings}
                    onClick={() => setServings((s) => Math.min(16, s + 1))}
                    className="ui-touch-target inline-flex h-11 w-11 items-center justify-center rounded-full border-2 border-[var(--ink)] bg-transparent text-[color:var(--text)] focus-visible:outline-[3px] focus-visible:outline-[var(--text)] focus-visible:outline-offset-2"
                  >
                    <Plus className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                  </button>
                </div>
              </div>

              <input
                id="landing-servings-slider"
                data-testid="landing-servings-slider"
                type="range"
                min={2}
                max={16}
                step={1}
                value={servings}
                onChange={(e) => setServings(Number(e.target.value))}
                className="h-3 w-full cursor-pointer accent-[var(--accent)]"
              />

              <ul className="space-y-3 pt-2">
                {copy.landing.scale.ingredients.map((item) => (
                  <li
                    key={item.name}
                    className="flex items-baseline justify-between border-b border-[var(--border)] pb-2.5 text-base font-semibold text-[color:var(--text)]"
                  >
                    <span>{item.name}</span>
                    <span className="font-extrabold tabular-nums">
                      {formatScaledAmount(item.baseAmount, servings)} {item.unit}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            {/* 3-dish iOS-Clock-style vertical Dawat timeline */}
            <div className="space-y-5">
              <div className="text-sm font-extrabold uppercase tracking-wider text-[color:var(--text)]">
                {copy.landing.scale.timelineLabel}
              </div>
              <ol className="relative space-y-5 border-l-2 border-[var(--ink)] pl-5">
                {copy.landing.scale.dishes.map((dish, idx) => (
                  <li key={dish.tMinus} className="relative space-y-1">
                    <span
                      aria-hidden="true"
                      className={`absolute -left-[27px] top-1.5 inline-block h-3 w-3 rounded-full ${
                        idx === 1 ? "bg-[var(--accent)]" : "bg-[var(--ink)]"
                      }`}
                    />
                    <div className="flex items-baseline gap-3">
                      <span className="text-sm font-extrabold tabular-nums text-[color:var(--text)]">
                        {dish.tMinus}
                      </span>
                      <span className="text-base font-extrabold text-[color:var(--text)]">
                        {dish.dish}
                      </span>
                    </div>
                    <p className="text-sm font-medium text-[color:var(--text)]">{dish.cue}</p>
                  </li>
                ))}
              </ol>
            </div>
          </div>

          <div className="pt-2">
            <TicketTear
              title={copy.landing.scale.ticketTitle}
              subtitle={copy.landing.scale.timelineLabel}
              ctaLabel={copy.landing.scale.ticketAction}
              torn={ticketTorn}
              onTear={() => {
                setTicketTorn(true);
                router.push(ROUTES.dawat);
              }}
            />
          </div>
        </div>
      </section>

      {/* Scene 7: From voice to recipe (Second and final wide pastel card: blush) */}
      <section
        data-testid="landing-scene-studio"
        aria-labelledby="studio-scene-heading"
        className="w-full py-12 md:py-20"
      >
        <div className="mx-auto max-w-[var(--content-max)] px-5 md:px-8 lg:px-12">
          <div
            data-landing-card="studio"
            className="space-y-8 rounded-[var(--radius-card)] bg-[var(--blush)] px-6 py-10 md:px-12 md:py-14"
          >
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="max-w-[54ch] space-y-2">
                <h2 id="studio-scene-heading" className="type-h1 text-[color:var(--text)]">
                  {copy.landing.studio.heading}
                </h2>
                <p className="type-body text-[color:var(--text)]">{copy.landing.studio.subtitle}</p>
              </div>
              <Link
                href={ROUTES.studioNewRecipe}
                className="ui-touch-target inline-flex min-h-[44px] items-center justify-center rounded-[var(--radius-pill)] bg-[var(--ink)] px-6 py-2.5 text-sm font-bold text-[color:var(--text-inverse)] transition-transform duration-150 active:scale-[0.97] focus-visible:outline-[3px] focus-visible:outline-[var(--text)] focus-visible:outline-offset-2"
              >
                {copy.landing.studio.ctaLabel}
              </Link>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {copy.landing.studio.segments.map((segment, idx) => (
                <StudioStepSegment
                  key={segment.label}
                  index={idx}
                  imageId={LANDING_STUDIO_STEP_IDS[idx] ?? "studio-step-1"}
                  label={segment.label}
                  duration={segment.duration}
                  dropPercent={segment.dropPercent}
                  flagged={segment.flagged}
                />
              ))}
            </div>

            <div className="flex items-center gap-2 text-sm font-bold text-[color:var(--text)]">
              <span
                aria-hidden="true"
                className="inline-block h-3 w-3 rounded-full bg-[var(--accent)]"
              />
              <span>{copy.landing.studio.flaggedNote}</span>
            </div>
          </div>
        </div>
      </section>

      {/* Scene 8: Family voices (Quiet unboxed scene directly on canvas) */}
      <section
        data-testid="landing-scene-family"
        aria-labelledby="family-heading"
        className="w-full py-16 md:py-24"
      >
        <div className="mx-auto max-w-[var(--content-max)] space-y-8 px-5 md:px-8 lg:px-12">
          <div className="mx-auto max-w-[52ch] space-y-3 text-center">
            <h2 id="family-heading" className="type-h1 text-[color:var(--text)]">
              {copy.landing.family.heading}
            </h2>
            <p className="type-body text-[color:var(--text)]">{copy.landing.family.subtitle}</p>
          </div>

          <div className="mx-auto flex max-w-2xl flex-col items-center gap-6">
            <CutoutImage
              id="family-recipe-card"
              alt={copy.landing.family.handwrittenAlt}
              className="w-56 md:w-64"
            />

            <VoiceLineCanvas
              audioActive={familyAudioActive}
              audioBinsRef={familyBinsRef}
              audioLevel={familyAudioLevel}
              height={96}
              dataTestId="family-voice-waveform"
              className="max-w-xl"
            />

            <button
              type="button"
              data-testid="family-play-cta"
              aria-pressed={familyAudioActive}
              onClick={toggleFamilyAudio}
              className="ui-touch-target inline-flex min-h-[44px] items-center gap-2.5 rounded-[var(--radius-pill)] border-2 border-[var(--ink)] bg-transparent px-6 py-2.5 text-sm font-bold text-[color:var(--text)] transition-transform duration-150 active:scale-[0.97] focus-visible:outline-[3px] focus-visible:outline-[var(--text)] focus-visible:outline-offset-2"
            >
              {familyAudioActive ? (
                <Pause className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
              ) : (
                <Play className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
              )}
              <span>
                {familyAudioActive ? copy.landing.family.stopCta : copy.landing.family.playCta}
              </span>
            </button>
          </div>
        </div>
      </section>

      {/* Scene 9: Final Call to Action + Apple-style black-text Footer */}
      <section
        data-testid="landing-scene-final-cta"
        aria-labelledby="final-cta-heading"
        className="w-full pt-12 pb-16 md:pt-20 md:pb-24"
      >
        <div className="mx-auto max-w-[var(--content-max)] space-y-8 px-5 text-center md:px-8 lg:px-12">
          <VoiceLineCanvas
            dormant={!ctaAwake}
            height={128}
            dataTestId="final-cta-waveform"
            className="mx-auto max-w-4xl"
          />

          <div className="mx-auto max-w-[44ch] space-y-4">
            <h2 id="final-cta-heading" className="type-display text-[color:var(--text)]">
              {copy.landing.finalCta.heading}
            </h2>
            <p className="type-body text-[color:var(--text)]">{copy.landing.finalCta.subtitle}</p>
          </div>

          <div className="pt-2">
            <Link
              href={primaryCtaHref}
              data-testid="final-cta-button"
              onMouseEnter={() => setCtaAwake(true)}
              onMouseLeave={() => setCtaAwake(false)}
              onFocus={() => setCtaAwake(true)}
              onBlur={() => setCtaAwake(false)}
              className={`ui-touch-target inline-flex min-h-[52px] items-center justify-center rounded-[var(--radius-pill)] bg-[var(--ink)] px-8 py-3.5 text-base font-bold text-[color:var(--text-inverse)] focus-visible:outline-[3px] focus-visible:outline-[var(--text)] focus-visible:outline-offset-2 ${
                reducedMotion ? "" : "transition-transform duration-150 active:scale-[0.97]"
              }`}
            >
              {copy.landing.startListening}
            </Link>
          </div>
        </div>
      </section>

      <footer
        data-testid="landing-footer"
        className="w-full border-t border-[var(--border)] bg-[var(--canvas)] py-10"
      >
        <div className="mx-auto flex max-w-[var(--content-max)] flex-col items-start justify-between gap-6 px-5 text-sm font-semibold text-[color:var(--text)] md:flex-row md:items-center md:px-8 lg:px-12">
          <span className="font-extrabold">
            © {new Date().getFullYear()} {BRAND_NAME}
          </span>
          <nav aria-label="Footer navigation" className="flex flex-wrap items-center gap-x-6 gap-y-2">
            {copy.landing.footer.links.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="underline-offset-4 hover:underline focus-visible:outline-[3px] focus-visible:outline-[var(--text)] focus-visible:outline-offset-2"
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </div>
      </footer>
    </>
  );
}
