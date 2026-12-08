"use client";

import Link from "next/link";
import { Play, Square } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { BRAND_NAME, copy, ROUTES } from "@cookalong/config";
import { LightSwitchCord } from "@/components/LightSwitchCord";
import { unlockSharedAudio } from "@/lib/audio";
import { getLandingAudio } from "./assets";
import { VoiceLineCanvas } from "./VoiceLineCanvas";

export interface LandingHeroProps {
  isAuthed?: boolean;
}

export function LandingHero({ isAuthed = false }: LandingHeroProps) {
  const startHref = isAuthed ? ROUTES.feed : ROUTES.explore;

  const [isPlayingSample, setIsPlayingSample] = useState(false);
  const [sampleLevel, setSampleLevel] = useState(0);
  const audioBinsRef = useRef<Uint8Array | null>(null);
  const sourceNodeRef = useRef<AudioBufferSourceNode | null>(null);
  const meterRafRef = useRef<number>(0);
  const syntheticTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const stopSample = useCallback(() => {
    if (meterRafRef.current) {
      cancelAnimationFrame(meterRafRef.current);
      meterRafRef.current = 0;
    }
    if (syntheticTimerRef.current) {
      clearInterval(syntheticTimerRef.current);
      syntheticTimerRef.current = null;
    }
    if (sourceNodeRef.current) {
      try {
        sourceNodeRef.current.stop();
        sourceNodeRef.current.disconnect();
      } catch {
        // Ignore already-stopped AudioBufferSourceNode
      }
      sourceNodeRef.current = null;
    }
    audioBinsRef.current = null;
    setIsPlayingSample(false);
    setSampleLevel(0);
  }, []);

  useEffect(() => {
    return () => {
      stopSample();
    };
  }, [stopSample]);

  const handleToggleSample = async () => {
    if (isPlayingSample) {
      stopSample();
      return;
    }

    setIsPlayingSample(true);
    try {
      const ctx = await unlockSharedAudio();
      if (!ctx || typeof ctx.decodeAudioData !== "function") {
        // Synthetic fallback meter keeps waveform active even when AudioContext is absent
        syntheticTimerRef.current = setInterval(() => {
          setSampleLevel(0.45 + Math.random() * 0.4);
        }, 180);
        return;
      }

      const audioAsset = getLandingAudio("sample-voice");
      const res = await fetch(audioAsset.src);
      if (!res.ok) throw new Error("Failed to fetch sample audio");
      const arrayBuf = await res.arrayBuffer();
      const decoded = await ctx.decodeAudioData(arrayBuf.slice(0));

      const source = ctx.createBufferSource();
      source.buffer = decoded;
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.72;

      source.connect(analyser);
      analyser.connect(ctx.destination);

      const bins = new Uint8Array(analyser.frequencyBinCount);
      audioBinsRef.current = bins;
      sourceNodeRef.current = source;

      const updateMeter = () => {
        if (!audioBinsRef.current) return;
        analyser.getByteFrequencyData(bins);
        let sum = 0;
        for (let i = 0; i < bins.length; i++) sum += bins[i] ?? 0;
        setSampleLevel(Math.min(1, sum / (bins.length * 160)));
        meterRafRef.current = requestAnimationFrame(updateMeter);
      };

      source.onended = () => {
        stopSample();
      };

      source.start(0);
      meterRafRef.current = requestAnimationFrame(updateMeter);
    } catch {
      // Safe fallback to synthetic waveform pulse if audio fails or is blocked
      if (!syntheticTimerRef.current) {
        syntheticTimerRef.current = setInterval(() => {
          setSampleLevel(0.42 + Math.random() * 0.35);
        }, 180);
      }
    }
  };

  return (
    <div className="relative flex min-h-screen flex-col">
      <header className="sticky top-0 z-30 border-b border-[var(--border)] bg-[color:var(--canvas)]/82 backdrop-blur-[18px] saturate-[1.6]">
        <div className="mx-auto flex h-16 w-full max-w-[var(--content-max)] items-center justify-between gap-3 px-5 md:px-8 lg:px-12">
          <Link
            href="/"
            className="ui-touch-target inline-flex items-center gap-2 text-base font-extrabold tracking-tight text-[color:var(--text)]"
          >
            <span>{BRAND_NAME}</span>
          </Link>

          <nav aria-label="Landing" className="hidden items-center gap-6 md:flex">
            <Link
              href={ROUTES.explore}
              className="ui-touch-target inline-flex items-center text-sm font-semibold text-[color:var(--text)] hover:underline"
            >
              {copy.landing.navExplore}
            </Link>
            <Link
              href={ROUTES.trending}
              className="ui-touch-target inline-flex items-center text-sm font-semibold text-[color:var(--text)] hover:underline"
            >
              {copy.landing.navTrending}
            </Link>
            <Link
              href={ROUTES.studio}
              className="ui-touch-target inline-flex items-center text-sm font-semibold text-[color:var(--text)] hover:underline"
            >
              {copy.landing.navStudio}
            </Link>
          </nav>

          <div className="flex items-center gap-2.5">
            <LightSwitchCord />
            <Link
              href={startHref}
              className="ui-touch-target inline-flex items-center justify-center rounded-[var(--radius-pill)] bg-[var(--ink)] px-4 py-2 text-sm font-semibold text-[color:var(--text-inverse)] transition-transform duration-150 active:scale-[0.97]"
            >
              {copy.landing.startListening}
            </Link>
          </div>
        </div>
      </header>

      <section
        data-testid="landing-hero"
        aria-labelledby="landing-hero-heading"
        className="mx-auto flex w-full max-w-[var(--content-max)] flex-1 flex-col items-center justify-center gap-8 px-5 py-12 text-center md:gap-10 md:px-8 md:py-16 lg:px-12"
      >
        <div className="space-y-4">
          <h1
            id="landing-hero-heading"
            className="type-display mx-auto max-w-[14ch] text-balance text-[color:var(--text)]"
          >
            {copy.landing.heroHeadline}
          </h1>
          <p className="type-body mx-auto max-w-[44ch] text-[color:var(--text)]">
            {copy.landing.heroSubtitle}
          </p>
        </div>

        <div className="w-full py-2">
          <VoiceLineCanvas
            audioBinsRef={audioBinsRef}
            audioActive={isPlayingSample}
            audioLevel={sampleLevel}
            height={176}
          />
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3">
          <Link
            href={startHref}
            className="ui-touch-target inline-flex min-h-[44px] items-center justify-center rounded-[var(--radius-pill)] bg-[var(--ink)] px-6 py-3 text-base font-semibold text-[color:var(--text-inverse)] transition-transform duration-150 active:scale-[0.97]"
          >
            {copy.landing.startListening}
          </Link>

          <Link
            href={ROUTES.studio}
            className="ui-touch-target inline-flex min-h-[44px] items-center justify-center rounded-[var(--radius-pill)] border-2 border-[var(--ink)] bg-transparent px-6 py-3 text-base font-semibold text-[color:var(--text)] transition-transform duration-150 active:scale-[0.97]"
          >
            {copy.landing.shareRecipe}
          </Link>

          <button
            type="button"
            data-testid="landing-hear-recipe"
            aria-pressed={isPlayingSample}
            onClick={() => void handleToggleSample()}
            className="ui-touch-target inline-flex min-h-[44px] items-center justify-center gap-2 rounded-[var(--radius-pill)] border border-[var(--border)] bg-[var(--surface)] px-5 py-2.5 text-sm font-semibold text-[color:var(--text)] transition-transform duration-150 active:scale-[0.97]"
          >
            {isPlayingSample ? (
              <Square aria-hidden="true" className="h-3.5 w-3.5 fill-current text-[var(--accent)]" />
            ) : (
              <Play aria-hidden="true" className="h-3.5 w-3.5 fill-current text-[var(--accent)]" />
            )}
            <span>
              {isPlayingSample ? copy.landing.stopSample : copy.landing.hearRecipe}
            </span>
          </button>
        </div>
      </section>
    </div>
  );
}
