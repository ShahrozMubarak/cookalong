"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowRight,
  Menu,
  Pause,
  Play,
  X,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { BRAND_NAME, copy as appCopy, ROUTES } from "@cookalong/config";
import { LightSwitchCord } from "@/components/LightSwitchCord";
import { unlockSharedAudio } from "@/lib/audio";
import { useReducedMotionPolicy } from "@/lib/motion";
import { getLandingAudio } from "../assets";
import { VoiceLineCanvas } from "../VoiceLineCanvas";
import { copy } from "./config";

const EASE_OUT = [0.22, 1, 0.36, 1] as const;

function BrandPotSvg() {
  return (
    <svg
      className="h-5 w-5"
      viewBox="0 0 32 32"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path
        d="M4 17h24l-1.5 8a4 4 0 0 1-4 3H9.5a4 4 0 0 1-4-3Z"
        fill="currentColor"
        stroke="none"
      />
      <path d="M2 17.5h28M6 13.7h20M10 9V6m6 3V2m6 7V5" />
    </svg>
  );
}

function GoogleMarkSvg() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.44a5.5 5.5 0 0 1-2.39 3.61v3h3.87c2.26-2.08 3.57-5.15 3.57-8.64Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3a7.17 7.17 0 0 1-10.67-3.77H1.4v3.1A12 12 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.39 14.32a7.2 7.2 0 0 1 0-4.64v-3.1H1.4a12 12 0 0 0 0 10.84l3.99-3.1Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.94 1.19 15.23 0 12 0A12 12 0 0 0 1.4 6.58l3.99 3.1A7.16 7.16 0 0 1 12 4.75Z"
      />
    </svg>
  );
}

const APPLE_REEL_STAGES = [
  {
    id: "prep",
    label: "Prep",
    title: "Chop everything before heat.",
    line: "Four ripe tomatoes, julienned ginger, and green chilies ready on the board.",
    image: "/images/recipes/step-prep.png",
    duration: "01:15",
  },
  {
    id: "sizzle",
    label: "Temper",
    title: "Listen for the cumin crackle.",
    line: "When whole spices pop in warm oil, drop in garlic and stir briskly.",
    image: "/images/recipes/step-sizzle.png",
    duration: "02:30",
  },
  {
    id: "simmer",
    label: "Simmer",
    title: "Let the gravy thicken naturally.",
    line: "Gentle bubbles over medium heat while the timer counts down for you.",
    image: "/images/recipes/step-simmer.png",
    duration: "06:00",
  },
  {
    id: "plate",
    label: "Plate",
    title: "Finish fresh, serve hot.",
    line: "Scatter fresh cilantro and lime right from the wok.",
    image: "/images/recipes/step-plate.png",
    duration: "00:45",
  },
] as const;

const PLAYER_CUE_LINES = [
  {
    step: "Step 02",
    line: "Let the tomatoes soften until oil gathers cleanly at the rim.",
    timer: "03:42",
  },
  {
    step: "Step 03",
    line: "Fold in fresh ginger juliennes and keep the flame brisk.",
    timer: "01:55",
  },
  {
    step: "Step 04",
    line: "Finish with green chili and cilantro straight off the stove.",
    timer: "00:30",
  },
] as const;

const PLAYER_WAVE = [
  12, 22, 34, 18, 40, 28, 16, 32, 44, 24, 18, 36, 28, 16, 30, 38, 22, 14, 24, 30, 18, 12,
];

const LANDING_DISHES = [
  {
    slug: "lahori-chicken-karahi",
    title: "Lahori Chicken Karahi",
    handle: "@chef_zainab",
    category: "Pakistani",
    duration: "35m",
    image: "/images/recipes/lahori-chicken-karahi.png",
  },
  {
    slug: "grand-20-step-biryani",
    title: "Hyderabadi Chicken Biryani",
    handle: "@chef_zainab",
    category: "Indian",
    duration: "95m",
    image: "/images/recipes/grand-20-step-biryani.png",
  },
  {
    slug: "masala-chai-single-step",
    title: "Cardamom Masala Chai",
    handle: "@chef_zainab",
    category: "Quick",
    duration: "8m",
    image: "/images/recipes/masala-chai-single-step.png",
  },
  {
    slug: "ai-illustrated-butter-chicken",
    title: "Velvet Butter Chicken",
    handle: "@chef_zainab",
    category: "Indian",
    duration: "40m",
    image: "/images/recipes/ai-illustrated-butter-chicken.png",
  },
  {
    slug: "desi-sooji-halwa",
    title: "Sunday Sooji Halwa",
    handle: "@chef_zainab",
    category: "Desserts",
    duration: "20m",
    image: "/images/recipes/desi-sooji-halwa.png",
  },
  {
    slug: "no-image-dal-tadka",
    title: "Smoky Chana Dal Tadka",
    handle: "@chef_zainab",
    category: "Pakistani",
    duration: "25m",
    image: "/images/recipes/no-image-dal-tadka.png",
  },
] as const;

const LANDING_CATEGORIES = ["All", "Pakistani", "Indian", "Quick", "Desserts"] as const;

export default function LandingStage1() {
  const reducedMotion = useReducedMotionPolicy();
  const [menuOpen, setMenuOpen] = useState(false);

  // Voice sample playback (triggered gently by tapping the hero wave)
  const [isPlayingSample, setIsPlayingSample] = useState(false);
  const [sampleLevel, setSampleLevel] = useState(0);
  const audioBinsRef = useRef<Uint8Array | null>(null);
  const sourceNodeRef = useRef<AudioBufferSourceNode | null>(null);
  const meterRafRef = useRef<number>(0);
  const syntheticTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Apple-clean motion showcase state
  const [playerPlaying, setPlayerPlaying] = useState(true);
  const [playerCueIndex, setPlayerCueIndex] = useState(0);
  const [activeReel, setActiveReel] = useState(0);
  const [reelPaused, setReelPaused] = useState(false);
  const [selectedCategory, setSelectedCategory] =
    useState<(typeof LANDING_CATEGORIES)[number]>("All");

  const filteredDishes = useMemo(() => {
    if (selectedCategory === "All") return LANDING_DISHES;
    return LANDING_DISHES.filter((d) => d.category === selectedCategory);
  }, [selectedCategory]);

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
    document.title = BRAND_NAME;
    return () => {
      stopSample();
    };
  }, [stopSample]);

  useEffect(() => {
    if (reducedMotion || !playerPlaying) return;
    const id = setInterval(() => {
      setPlayerCueIndex((prev) => (prev + 1) % PLAYER_CUE_LINES.length);
    }, 3400);
    return () => clearInterval(id);
  }, [reducedMotion, playerPlaying]);

  useEffect(() => {
    if (reducedMotion || reelPaused) return;
    const id = setInterval(() => {
      setActiveReel((prev) => (prev + 1) % APPLE_REEL_STAGES.length);
    }, 3600);
    return () => clearInterval(id);
  }, [reducedMotion, reelPaused]);

  const handleToggleSample = async () => {
    if (isPlayingSample) {
      stopSample();
      return;
    }
    setIsPlayingSample(true);
    try {
      const ctx = await unlockSharedAudio();
      if (!ctx || typeof ctx.decodeAudioData !== "function") {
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

      source.onended = () => stopSample();
      source.start(0);
      meterRafRef.current = requestAnimationFrame(updateMeter);
    } catch {
      if (!syntheticTimerRef.current) {
        syntheticTimerRef.current = setInterval(() => {
          setSampleLevel(0.42 + Math.random() * 0.35);
        }, 180);
      }
    }
  };

  const currentCue = PLAYER_CUE_LINES[playerCueIndex]!;
  const currentReel = APPLE_REEL_STAGES[activeReel]!;

  return (
    <div
      id="top"
      data-testid="landing-root"
      className="min-h-screen w-full overflow-x-clip bg-[var(--canvas)] text-[var(--ink)]"
    >
      {/* Clean Minimal Floating Pill Navbar with Hanging Pull-String */}
      <header className="sticky top-0 z-40 px-4 pt-4 sm:px-6">
        <div className="relative mx-auto flex h-16 max-w-[1120px] items-center justify-between gap-4 rounded-full border border-[var(--border)] bg-[var(--surface)]/92 px-5 shadow-[0_8px_28px_rgba(11,11,12,0.05)] backdrop-blur-[18px]">
          <Link
            href="#top"
            className="inline-flex items-center gap-2.5 text-lg font-extrabold tracking-[-0.04em] text-[var(--ink)]"
          >
            <span className="rv-brand-icon">
              <BrandPotSvg />
            </span>
            <span>{BRAND_NAME}</span>
          </Link>

          <nav aria-label="Main navigation" className="hidden items-center gap-8 lg:flex">
            <Link
              href={ROUTES.feed}
              className="text-sm font-semibold text-[var(--ink)]/75 transition-colors hover:text-[var(--ink)]"
            >
              Feed
            </Link>
            <Link
              href={ROUTES.explore}
              className="text-sm font-semibold text-[var(--ink)]/75 transition-colors hover:text-[var(--ink)]"
            >
              Explore
            </Link>
            <Link
              href={ROUTES.studioNewRecipe}
              className="text-sm font-semibold text-[var(--ink)]/75 transition-colors hover:text-[var(--ink)]"
            >
              Upload
            </Link>
            <Link
              href={ROUTES.dawat}
              className="text-sm font-semibold text-[var(--ink)]/75 transition-colors hover:text-[var(--ink)]"
            >
              Dawat
            </Link>
          </nav>

          <div className="flex items-center gap-3">
            <Link
              href={ROUTES.login}
              className="hidden sm:inline-flex min-h-[40px] items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-4 text-sm font-bold text-[var(--ink)] transition-colors hover:bg-[var(--cream)]"
            >
              <GoogleMarkSvg />
              <span>Sign in with Google</span>
            </Link>

            {/* Premium Hanging Pull-String dropping cleanly into the Hero */}
            <div className="hidden sm:flex items-start">
              <LightSwitchCord variant="hanging" />
            </div>

            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              aria-expanded={menuOpen}
              aria-label="Open menu"
              className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface-2)] text-[var(--ink)] lg:hidden"
            >
              {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Menu */}
        {menuOpen ? (
          <div className="mx-auto mt-2 max-w-[1120px] rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-xl lg:hidden">
            <div className="grid grid-cols-2 gap-2">
              {[
                { href: ROUTES.feed, label: "Feed" },
                { href: ROUTES.explore, label: "Explore" },
                { href: ROUTES.studioNewRecipe, label: "Upload Recipe" },
                { href: ROUTES.dawat, label: "Dawat" },
              ].map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMenuOpen(false)}
                  className="flex min-h-[44px] items-center rounded-2xl bg-[var(--surface-2)] px-4 text-sm font-bold text-[var(--ink)]"
                >
                  {item.label}
                </Link>
              ))}
            </div>
            <div className="mt-3 flex items-center justify-between gap-2 border-t border-[var(--border)] pt-3">
              <Link
                href={ROUTES.login}
                onClick={() => setMenuOpen(false)}
                className="flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-4 text-sm font-bold text-[var(--ink)]"
              >
                <GoogleMarkSvg />
                <span>Sign in with Google</span>
              </Link>
              <LightSwitchCord variant="inline" />
            </div>
          </div>
        ) : null}
      </header>

      <main id="main-content">
        {/* 1. ULTRA-MINIMAL SPACIOUS HERO (Inter only: "Cook by ear." + bare sound wave) */}
        <section className="mx-auto flex min-h-[78vh] max-w-[1060px] flex-col items-center justify-center px-6 py-20 text-center">
          <motion.h1
            initial={reducedMotion ? false : { opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, ease: EASE_OUT }}
            className="text-[clamp(3.6rem,9.5vw,7.5rem)] font-extrabold leading-[0.95] tracking-[-0.045em] text-[var(--ink)]"
          >
            Cook by ear.
          </motion.h1>

          <motion.div
            initial={reducedMotion ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.12, ease: EASE_OUT }}
            className="mt-10 w-full max-w-[680px]"
          >
            <button
              type="button"
              data-testid="landing-hear-recipe"
              onClick={() => void handleToggleSample()}
              aria-pressed={isPlayingSample}
              aria-label={isPlayingSample ? "Stop sound sample" : "Play sound sample"}
              className="w-full cursor-pointer rounded-3xl py-2 focus-visible:outline-[3px] focus-visible:outline-[var(--ink)]"
            >
              <VoiceLineCanvas
                audioBinsRef={audioBinsRef}
                audioActive={isPlayingSample}
                audioLevel={sampleLevel}
                height={132}
              />
            </button>
          </motion.div>
        </section>

        {/* 2. APPLE-CLEAN VOICE PLAYER SHOWCASE ON WHITE CANVAS */}
        <section className="w-full bg-[var(--surface)] px-6 py-24 sm:py-32">
          <div className="mx-auto grid max-w-[1120px] items-center gap-12 lg:grid-cols-2 lg:gap-16">
            <div className="space-y-6">
              <h2 className="text-[clamp(2.25rem,4.5vw,3.75rem)] font-extrabold leading-[1.04] tracking-[-0.04em] text-[var(--ink)]">
                Real cooks walk you through every step.
              </h2>
              <p className="max-w-[44ch] text-lg font-medium leading-relaxed text-[var(--ink-muted)]">
                Keep your eyes on the pan and your hands in the food. Clear spoken cues move at
                your pace.
              </p>
            </div>

            {/* Clean Apple-style Motion Player */}
            <div className="mx-auto w-full max-w-[400px] rounded-[32px] border border-[var(--border)] bg-[#111113] p-6 text-white shadow-[0_28px_72px_rgba(11,11,12,0.16)]">
              <div className="flex items-center gap-3.5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/images/recipes/lahori-chicken-karahi.png"
                  alt="Lahori Chicken Karahi"
                  className="h-14 w-14 shrink-0 rounded-2xl object-cover"
                />
                <div className="min-w-0">
                  <div className="truncate text-base font-extrabold">Lahori Chicken Karahi</div>
                  <div className="text-sm font-medium text-white/60">@chef_zainab</div>
                </div>
              </div>

              <div
                aria-hidden="true"
                className="mt-6 flex h-12 items-center justify-between gap-1 rounded-2xl bg-white/[0.06] px-3.5"
              >
                {PLAYER_WAVE.map((barH, idx) => (
                  <motion.span
                    key={idx}
                    style={{ height: `${barH}px` }}
                    animate={
                      playerPlaying && !reducedMotion
                        ? { scaleY: [0.45, 1.15, 0.65, 1.05, 0.45] }
                        : { scaleY: 0.7 }
                    }
                    transition={
                      playerPlaying && !reducedMotion
                        ? {
                            duration: 0.85 + (idx % 5) * 0.12,
                            repeat: Infinity,
                            ease: "easeInOut",
                          }
                        : { duration: 0.2 }
                    }
                    className={`w-[3px] origin-center rounded-full ${
                      idx >= 8 && idx <= 13 ? "bg-[#F4DA47]" : "bg-white/75"
                    }`}
                  />
                ))}
              </div>

              <div className="mt-5 min-h-[82px]">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={playerCueIndex}
                    initial={reducedMotion ? false : { opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={reducedMotion ? undefined : { opacity: 0, y: -6 }}
                    transition={{ duration: 0.24, ease: EASE_OUT }}
                    className="space-y-1.5"
                  >
                    <div className="flex items-center justify-between text-xs font-bold text-[#F4DA47]">
                      <span>{currentCue.step}</span>
                      <span className="tabular-nums">{currentCue.timer}</span>
                    </div>
                    <p className="text-base font-semibold leading-snug text-white">
                      {currentCue.line}
                    </p>
                  </motion.div>
                </AnimatePresence>
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-white/10 pt-4">
                <button
                  type="button"
                  onClick={() => setPlayerPlaying((p) => !p)}
                  className="inline-flex min-h-[40px] items-center gap-2 rounded-full bg-white px-4 text-xs font-extrabold text-[#0B0B0C] transition-transform hover:scale-[1.03]"
                >
                  {playerPlaying ? (
                    <Pause className="h-3.5 w-3.5 fill-current" />
                  ) : (
                    <Play className="h-3.5 w-3.5 fill-current" />
                  )}
                  <span>{playerPlaying ? "Pause" : "Play"}</span>
                </button>
                <Link
                  href="/cook/20000000-0000-4000-8000-000000000001"
                  className="inline-flex items-center gap-1 text-sm font-bold text-white/85 hover:text-white"
                >
                  <span>Try cooking mode</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* 3. APPLE-CLEAN STEP MOTION REEL ON WARM PAPER */}
        <section className="mx-auto max-w-[1120px] px-6 py-24 sm:py-32">
          <div className="mx-auto max-w-[700px] text-center">
            <h2 className="text-[clamp(2.2rem,4.5vw,3.75rem)] font-extrabold leading-[1.04] tracking-[-0.04em] text-[var(--ink)]">
              Every stage, timed by sound.
            </h2>
          </div>

          <div
            onMouseEnter={() => setReelPaused(true)}
            onMouseLeave={() => setReelPaused(false)}
            className="mt-12 grid items-center gap-8 rounded-[32px] border border-[var(--border)] bg-[var(--surface)] p-6 shadow-sm sm:p-10 lg:grid-cols-[1.25fr_1fr]"
          >
            <div className="relative aspect-video overflow-hidden rounded-2xl bg-[var(--surface-2)]">
              <AnimatePresence mode="wait">
                <motion.div
                  key={currentReel.id}
                  initial={reducedMotion ? false : { opacity: 0, scale: 1.03 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={reducedMotion ? undefined : { opacity: 0 }}
                  transition={{ duration: 0.4, ease: EASE_OUT }}
                  className="relative h-full w-full"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={currentReel.image}
                    alt={currentReel.title}
                    className="h-full w-full object-cover"
                  />
                  <span className="absolute bottom-3 right-3 rounded-full bg-black/78 px-3 py-1 text-xs font-bold tabular-nums text-white backdrop-blur-sm">
                    {currentReel.duration}
                  </span>
                </motion.div>
              </AnimatePresence>
            </div>

            <div className="space-y-6">
              <div className="flex flex-wrap gap-2">
                {APPLE_REEL_STAGES.map((stage, idx) => {
                  const active = idx === activeReel;
                  return (
                    <button
                      key={stage.id}
                      type="button"
                      onClick={() => setActiveReel(idx)}
                      className={`min-h-[38px] rounded-full px-4 text-xs font-bold transition-colors ${
                        active
                          ? "bg-[var(--ink)] text-[var(--ink-inverse)]"
                          : "bg-[var(--surface-2)] text-[var(--ink-muted)] hover:text-[var(--ink)]"
                      }`}
                    >
                      {stage.label}
                    </button>
                  );
                })}
              </div>

              <AnimatePresence mode="wait">
                <motion.div
                  key={currentReel.id}
                  initial={reducedMotion ? false : { opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reducedMotion ? undefined : { opacity: 0, y: -8 }}
                  transition={{ duration: 0.25, ease: EASE_OUT }}
                  className="space-y-3"
                >
                  <h3 className="text-2xl font-extrabold tracking-[-0.03em] text-[var(--ink)] sm:text-3xl">
                    {currentReel.title}
                  </h3>
                  <p className="text-base font-medium leading-relaxed text-[var(--ink-muted)]">
                    {currentReel.line}
                  </p>
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </section>

        {/* 4. SCROLLABLE EXPLORABLE DISHES RIGHT ON THE LANDING PAGE */}
        <section className="w-full bg-[var(--surface)] px-6 py-24 sm:py-28">
          <div className="mx-auto max-w-[1160px]">
            <div className="flex flex-wrap items-end justify-between gap-6">
              <h2 className="text-[clamp(2rem,4vw,3.2rem)] font-extrabold tracking-[-0.035em] text-[var(--ink)]">
                Explore dishes
              </h2>
              <div className="flex flex-wrap items-center gap-2">
                {LANDING_CATEGORIES.map((cat) => {
                  const active = selectedCategory === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setSelectedCategory(cat)}
                      className={`min-h-[40px] rounded-full px-4 text-sm font-bold transition-colors ${
                        active
                          ? "bg-[var(--ink)] text-[var(--ink-inverse)]"
                          : "bg-[var(--surface-2)] text-[var(--ink-muted)] hover:bg-[var(--cream)] hover:text-[var(--ink)]"
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-x-7 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
              {filteredDishes.map((dish) => (
                <Link
                  key={dish.slug}
                  href={`/r/${dish.slug}`}
                  className="group block space-y-3.5"
                >
                  <div className="relative aspect-video overflow-hidden rounded-2xl bg-[var(--cream)]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={dish.image}
                      alt={dish.title}
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                    <span className="absolute bottom-2.5 right-2.5 rounded-md bg-black/80 px-2 py-0.5 text-xs font-bold tabular-nums text-white">
                      {dish.duration}
                    </span>
                  </div>
                  <div className="space-y-1 px-0.5">
                    <h3 className="text-lg font-bold tracking-[-0.02em] text-[var(--ink)] group-hover:underline">
                      {dish.title}
                    </h3>
                    <div className="text-sm font-medium text-[var(--ink-muted)]">
                      {dish.handle}
                    </div>
                  </div>
                </Link>
              ))}
            </div>

            <div className="mt-12 flex justify-center">
              <Link
                href={ROUTES.feed}
                className="inline-flex min-h-[48px] items-center gap-2 rounded-full bg-[var(--ink)] px-6 text-sm font-bold text-[var(--ink-inverse)] transition-transform hover:scale-[1.02]"
              >
                <span>See full feed</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </section>

        {/* 5. SIMPLE YOUTUBE-STYLE CREATOR STUDIO SECTION */}
        <section className="mx-auto max-w-[1120px] px-6 py-24 sm:py-28">
          <div className="grid items-center gap-10 rounded-[32px] border border-[var(--border)] bg-[var(--surface)] p-8 sm:p-12 lg:grid-cols-2">
            <div className="space-y-5">
              <h2 className="text-[clamp(2rem,3.8vw,3rem)] font-extrabold leading-[1.06] tracking-[-0.035em] text-[var(--ink)]">
                Upload a recipe in one scroll.
              </h2>
              <p className="max-w-[42ch] text-base font-medium leading-relaxed text-[var(--ink-muted)]">
                Drop an audio file from your phone or record your voice, add a title, photos, and
                publish — just like uploading a video.
              </p>
              <Link
                href={ROUTES.studioNewRecipe}
                className="inline-flex min-h-[48px] items-center gap-2 rounded-full bg-[var(--ink)] px-6 text-sm font-bold text-[var(--ink-inverse)] transition-transform hover:scale-[1.02]"
              >
                <span>{copy.share}</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
            <div className="overflow-hidden rounded-2xl bg-[var(--cream)]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/recipes/studio-audio-kitchen.png"
                alt="Studio kitchen microphone setup"
                className="aspect-video w-full object-cover"
              />
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[var(--border)] bg-[var(--surface)] px-6 py-12 text-sm">
        <div className="mx-auto flex max-w-[1120px] flex-wrap items-center justify-between gap-4">
          <div className="inline-flex items-center gap-2.5 font-extrabold text-[var(--ink)]">
            <span className="rv-brand-icon">
              <BrandPotSvg />
            </span>
            <span>{appCopy.brandName}</span>
          </div>
          <div className="flex flex-wrap items-center gap-6 font-semibold text-[var(--ink-muted)]">
            <Link href={ROUTES.feed} className="hover:text-[var(--ink)]">
              Feed
            </Link>
            <Link href={ROUTES.explore} className="hover:text-[var(--ink)]">
              Explore
            </Link>
            <Link href={ROUTES.studioNewRecipe} className="hover:text-[var(--ink)]">
              Upload
            </Link>
            <Link href={ROUTES.dawat} className="hover:text-[var(--ink)]">
              Dawat
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
