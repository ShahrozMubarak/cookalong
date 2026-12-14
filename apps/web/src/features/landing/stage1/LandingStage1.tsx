"use client";

import Link from "next/link";
import {
  AnimatePresence,
  motion,
  useScroll,
  useTransform,
} from "motion/react";
import {
  ArrowRight,
  Check,
  Clock,
  Compass,
  Flame,
  Gauge,
  Hand,
  Headphones,
  ListChecks,
  Menu,
  Mic,
  Pause,
  Play,
  Sparkles,
  Square,
  Star,
  Type,
  Utensils,
  Volume2,
  X,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { BRAND_NAME, copy as appCopy, ROUTES } from "@cookalong/config";
import { LightSwitchCord } from "@/components/LightSwitchCord";
import { unlockSharedAudio } from "@/lib/audio";
import { useReducedMotionPolicy } from "@/lib/motion";
import { getLandingAudio } from "../assets";
import { VoiceLineCanvas } from "../VoiceLineCanvas";
import { copy, featuredDishes } from "./config";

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

const STORY_STAGES = [
  {
    id: "prep",
    stepLabel: "Step 01 · Prep",
    title: "Prep by voice, never squint at a list.",
    cue: "“Rough-chop four ripe tomatoes, julienne the ginger, and crack six cardamom pods.”",
    duration: "01:15",
    image: "/images/recipes/step-prep.png",
    overlayTag: "Ingredients ready",
    pills: ["4 Ripe Tomatoes", "2\" Fresh Ginger", "6 Green Cardamom"],
  },
  {
    id: "sizzle",
    stepLabel: "Step 02 · Temper",
    title: "Listen for the exact bloom of spices.",
    cue: "“Wait ten seconds until the cumin crackles sharply — that’s your cue for garlic.”",
    duration: "02:30",
    image: "/images/recipes/step-sizzle.png",
    overlayTag: "Audio cue · Crackling cumin",
    pills: ["Medium-high heat", "10s garlic bloom", "Hands-free next"],
  },
  {
    id: "simmer",
    stepLabel: "Step 03 · Simmer",
    title: "Built-in timers follow you automatically.",
    cue: "“Drop the flame to low and cover for six minutes until the oil glides to the rim.”",
    duration: "06:00",
    image: "/images/recipes/step-simmer.png",
    overlayTag: "Timer running · 04:18",
    pills: ["Auto timer 06:00", "Say 'Pause'", "Offline cached"],
  },
  {
    id: "plate",
    stepLabel: "Step 04 · Plate",
    title: "Finish crisp, save memories together.",
    cue: "“Scatter fresh cilantro leaves and finish with lemon while the wok is piping hot.”",
    duration: "00:45",
    image: "/images/recipes/step-plate.png",
    overlayTag: "Cooked hands-free",
    pills: ["Rate 5.0 ★", "Snap a Polaroid", "Fill spice jar"],
  },
] as const;

const STUDIO_CHAPTERS = [
  { label: "01 · Prep", img: "/images/recipes/step-prep.png", bars: [12, 22, 16, 26, 18] },
  { label: "02 · Sizzle", img: "/images/recipes/step-sizzle.png", bars: [24, 30, 18, 28, 22] },
  { label: "03 · Simmer", img: "/images/recipes/step-simmer.png", bars: [16, 20, 26, 18, 14] },
  { label: "04 · Plate", img: "/images/recipes/step-plate.png", bars: [14, 24, 20, 16, 10] },
] as const;

const PLAYER_CUE_LINES = [
  {
    step: "Step 2 of 4 · Tomato blister",
    line: "Let the crushed tomatoes soften until bright oil beads around the edges.",
    timer: "03:42",
  },
  {
    step: "Step 3 of 4 · Ginger & chili heat",
    line: "Fold in julienned ginger now so the aroma stays vibrant — keep flame brisk.",
    timer: "01:55",
  },
  {
    step: "Step 4 of 4 · Fresh cilantro finish",
    line: "Cut the heat, finish with cilantro leaves, and serve piping hot from the karahi.",
    timer: "00:30",
  },
] as const;

const PLAYER_WAVE = [
  14, 24, 38, 20, 44, 30, 18, 36, 48, 28, 22, 40, 32, 18, 34, 42, 24, 16, 28, 36, 20, 14, 22, 12,
];

function FeatureIcon({ kind }: { kind: string }): ReactNode {
  const props = { size: 22, strokeWidth: 2.1, "aria-hidden": true as const };
  switch (kind) {
    case "hand":
      return <Hand {...props} />;
    case "steps":
      return <ListChecks {...props} />;
    case "type":
      return <Type {...props} />;
    case "speed":
      return <Gauge {...props} />;
    default:
      return <Sparkles {...props} />;
  }
}

export default function LandingStage1() {
  const reducedMotion = useReducedMotionPolicy();
  const [menuOpen, setMenuOpen] = useState(false);

  // Audio sample preview
  const [isPlayingSample, setIsPlayingSample] = useState(false);
  const [sampleLevel, setSampleLevel] = useState(0);
  const audioBinsRef = useRef<Uint8Array | null>(null);
  const sourceNodeRef = useRef<AudioBufferSourceNode | null>(null);
  const meterRafRef = useRef<number>(0);
  const syntheticTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Motion showcase states
  const [playerPlaying, setPlayerPlaying] = useState(true);
  const [playerCueIndex, setPlayerCueIndex] = useState(0);
  const [activeStory, setActiveStory] = useState(0);
  const [storyPaused, setStoryPaused] = useState(false);
  const [activeStudioChapter, setActiveStudioChapter] = useState(0);

  // Compositor-only parallax for the Epidemic-inspired showcase
  const showcaseRef = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({
    target: showcaseRef,
    offset: ["start end", "end start"],
  });
  const yPhone = useTransform(scrollYProgress, [0, 1], reducedMotion ? [0, 0] : [22, -22]);
  const yBlueCard = useTransform(scrollYProgress, [0, 1], reducedMotion ? [0, 0] : [36, -18]);
  const yPinkCard = useTransform(scrollYProgress, [0, 1], reducedMotion ? [0, 0] : [-14, 26]);
  const yPhotoLeft = useTransform(scrollYProgress, [0, 1], reducedMotion ? [0, 0] : [18, -26]);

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

  // Auto-advance motion loops (skipped under reduced motion)
  useEffect(() => {
    if (reducedMotion || !playerPlaying) return;
    const id = setInterval(() => {
      setPlayerCueIndex((prev) => (prev + 1) % PLAYER_CUE_LINES.length);
    }, 3400);
    return () => clearInterval(id);
  }, [reducedMotion, playerPlaying]);

  useEffect(() => {
    if (reducedMotion || storyPaused) return;
    const id = setInterval(() => {
      setActiveStory((prev) => (prev + 1) % STORY_STAGES.length);
    }, 3600);
    return () => clearInterval(id);
  }, [reducedMotion, storyPaused]);

  useEffect(() => {
    if (reducedMotion) return;
    const id = setInterval(() => {
      setActiveStudioChapter((prev) => (prev + 1) % STUDIO_CHAPTERS.length);
    }, 2400);
    return () => clearInterval(id);
  }, [reducedMotion]);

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

  const currentStory = STORY_STAGES[activeStory]!;
  const currentCue = PLAYER_CUE_LINES[playerCueIndex]!;

  return (
    <div
      id="top"
      data-testid="landing-root"
      className="min-h-screen w-full overflow-x-clip bg-[var(--canvas)] text-[var(--ink)]"
    >
      {/* Floating Epidemic-style Pill Top Navigation */}
      <header className="sticky top-0 z-40 px-4 pt-4 sm:px-6">
        <div className="mx-auto flex h-16 max-w-[1160px] items-center justify-between gap-3 rounded-full border border-[var(--border)] bg-[var(--surface)]/90 px-4 shadow-[0_8px_28px_rgba(11,11,12,0.06)] backdrop-blur-[18px] sm:px-5">
          <Link
            href="#top"
            className="inline-flex items-center gap-2.5 text-lg font-extrabold tracking-[-0.04em] text-[var(--ink)]"
          >
            <span className="rv-brand-icon">
              <BrandPotSvg />
            </span>
            <span>{BRAND_NAME}</span>
          </Link>

          <nav aria-label="Main navigation" className="hidden items-center gap-6 lg:flex">
            <Link
              href={ROUTES.feed}
              className="text-sm font-semibold text-[var(--ink)]/80 transition-colors hover:text-[var(--ink)]"
            >
              Feed
            </Link>
            <Link
              href={ROUTES.explore}
              className="text-sm font-semibold text-[var(--ink)]/80 transition-colors hover:text-[var(--ink)]"
            >
              Explore
            </Link>
            <Link
              href={ROUTES.trending}
              className="text-sm font-semibold text-[var(--ink)]/80 transition-colors hover:text-[var(--ink)]"
            >
              Trending
            </Link>
            <Link
              href={ROUTES.studio}
              className="text-sm font-semibold text-[var(--ink)]/80 transition-colors hover:text-[var(--ink)]"
            >
              Studio
            </Link>
            <Link
              href={ROUTES.dawat}
              className="text-sm font-semibold text-[var(--ink)]/80 transition-colors hover:text-[var(--ink)]"
            >
              Dawat
            </Link>
          </nav>

          <div className="flex items-center gap-2">
            <div className="hidden sm:flex items-center">
              <LightSwitchCord />
            </div>

            <Link
              href={ROUTES.login}
              className="hidden sm:inline-flex min-h-[40px] items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-4 text-sm font-bold text-[var(--ink)] transition-colors hover:bg-[var(--cream)]"
            >
              <GoogleMarkSvg />
              <span>Sign in with Google</span>
            </Link>

            <Link
              href={ROUTES.feed}
              className="hidden sm:inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[var(--ink)] px-4 text-sm font-bold text-[var(--ink-inverse)] transition-transform duration-150 hover:scale-[1.02] active:scale-[0.97]"
            >
              <Play aria-hidden="true" className="h-3.5 w-3.5 fill-current" />
              <span>Start listening</span>
            </Link>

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

        {/* Mobile Nav Sheet */}
        {menuOpen ? (
          <div className="mx-auto mt-2 max-w-[1160px] rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-xl lg:hidden">
            <div className="grid grid-cols-2 gap-2">
              {[
                { href: ROUTES.feed, label: "Home Feed" },
                { href: ROUTES.explore, label: "Explore" },
                { href: ROUTES.trending, label: "Trending" },
                { href: ROUTES.studio, label: "Creator Studio" },
                { href: ROUTES.saved, label: "Saved" },
                { href: ROUTES.dawat, label: "Dawat Planner" },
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
            <div className="mt-3 flex flex-col gap-2 border-t border-[var(--border)] pt-3">
              <div className="flex items-center justify-between px-1">
                <span className="text-xs font-bold text-[var(--ink-muted)]">Appearance</span>
                <LightSwitchCord />
              </div>
              <Link
                href={ROUTES.login}
                onClick={() => setMenuOpen(false)}
                className="flex min-h-[46px] items-center justify-center gap-2 rounded-full border border-[var(--border-strong)] bg-[var(--surface)] px-4 text-sm font-bold text-[var(--ink)]"
              >
                <GoogleMarkSvg />
                <span>Sign in with Google</span>
              </Link>
            </div>
          </div>
        ) : null}
      </header>

      <main id="main-content">
        {/* 1. EXPRESSIVE HERO (Image 2 Milkies Playful Bold Display Typography + Clean Centered 3D Model Slot) */}
        <section className="relative mx-auto flex max-w-[1180px] flex-col items-center px-4 pb-16 pt-12 text-center sm:px-6 sm:pt-16 lg:pb-24 lg:pt-20">
          <motion.div
            initial={reducedMotion ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: EASE_OUT }}
            className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--cream)] px-4 py-1.5 text-xs font-extrabold uppercase tracking-[0.08em] text-[var(--ink)]"
          >
            <Headphones aria-hidden="true" className="h-3.5 w-3.5 text-[var(--accent-text)]" />
            <span>Audio-first cooking · No sign-in wall</span>
          </motion.div>

          {/* Milkies-inspired playful sculptural display type */}
          <motion.div
            initial={reducedMotion ? false : { opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.06, ease: EASE_OUT }}
            className="relative mt-6 w-full max-w-[1040px]"
          >
            <h1 className="font-hero-display select-none text-[clamp(3.6rem,12.5vw,9.25rem)] font-bold leading-[0.88] tracking-[-0.03em] text-[var(--ink)]">
              <span className="inline-block">Cook</span>{" "}
              <span className="relative inline-block text-[var(--accent-text)]">
                by
              </span>{" "}
              <span className="inline-block">Ear</span>
            </h1>

            {/* Centered 3D Model Mount Slot (ready to swap in user's 3D model without layout changes) */}
            <div
              data-hero-model-slot
              className="mx-auto mt-6 flex max-w-[540px] flex-col items-center justify-center rounded-[32px] border border-[var(--border)] bg-[var(--surface)]/85 px-5 py-4 shadow-[0_14px_40px_rgba(11,11,12,0.06)] backdrop-blur-md"
            >
              <div className="mb-2 flex w-full items-center justify-between text-xs font-bold text-[var(--ink-muted)]">
                <span className="inline-flex items-center gap-1.5 text-[var(--ink)]">
                  <Volume2 aria-hidden="true" className="h-4 w-4 text-[var(--accent-text)]" />
                  {isPlayingSample ? "Playing real kitchen voice" : "Live recipe voice line"}
                </span>
                <span className="rounded-full bg-[var(--butter)] px-2.5 py-0.5 text-[11px] font-extrabold text-[var(--butter-text)] tabular-nums">
                  {isPlayingSample ? `Level ${Math.round(sampleLevel * 100)}%` : "Tap to listen"}
                </span>
              </div>
              <div className="w-full overflow-hidden rounded-2xl bg-[var(--surface-2)] px-2 py-1.5">
                <VoiceLineCanvas
                  audioBinsRef={audioBinsRef}
                  audioActive={isPlayingSample}
                  audioLevel={sampleLevel}
                  height={68}
                />
              </div>
            </div>
          </motion.div>

          <motion.p
            initial={reducedMotion ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.14, ease: EASE_OUT }}
            className="mt-7 max-w-[56ch] text-base font-medium leading-relaxed text-[var(--ink-muted)] sm:text-lg"
          >
            Follow real home cooks guiding every chop, sizzle, and simmer by voice — so your hands
            stay in the food, never on a messy screen.
          </motion.p>

          <motion.div
            initial={reducedMotion ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.2, ease: EASE_OUT }}
            className="mt-7 flex flex-wrap items-center justify-center gap-3"
          >
            <Link
              href={ROUTES.feed}
              className="inline-flex min-h-[50px] items-center gap-2.5 rounded-full bg-[var(--ink)] px-6 text-base font-bold text-[var(--ink-inverse)] shadow-sm transition-transform duration-150 hover:scale-[1.02] active:scale-[0.97]"
            >
              <Play aria-hidden="true" className="h-4 w-4 fill-current" />
              <span>Start listening</span>
            </Link>

            <Link
              href={ROUTES.explore}
              className="inline-flex min-h-[50px] items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--cream)] px-5 text-base font-bold text-[var(--ink)] transition-colors hover:bg-[var(--cream-deep)] active:scale-[0.97]"
            >
              <Compass aria-hidden="true" className="h-4 w-4" />
              <span>Browse dishes</span>
            </Link>

            <button
              type="button"
              data-testid="landing-hear-recipe"
              onClick={() => void handleToggleSample()}
              aria-pressed={isPlayingSample}
              className={`inline-flex min-h-[50px] items-center gap-2 rounded-full border px-5 text-base font-bold transition-all duration-150 active:scale-[0.97] ${
                isPlayingSample
                  ? "border-[var(--accent)] bg-[var(--accent)] text-[#0B0B0C]"
                  : "border-[var(--border)] bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--surface-2)]"
              }`}
            >
              {isPlayingSample ? (
                <Square aria-hidden="true" className="h-4 w-4 fill-current" />
              ) : (
                <Flame aria-hidden="true" className="h-4 w-4 text-[var(--accent-text)]" />
              )}
              <span>{isPlayingSample ? "Stop audio preview" : "Hear a recipe"}</span>
            </button>
          </motion.div>
        </section>

        {/* 2. EPIDEMIC-INSPIRED MOTION COMPOSITION ("Let real voices do the guiding.") */}
        <section
          ref={showcaseRef}
          className="relative mx-auto max-w-[1180px] px-4 py-14 sm:px-6 lg:py-20"
        >
          <div className="mx-auto max-w-[740px] text-center">
            <h2 className="text-[clamp(2.2rem,5vw,4.1rem)] font-extrabold leading-[1.04] tracking-[-0.04em] text-[var(--ink)]">
              Let{" "}
              <span className="font-editorial-serif font-normal italic text-[var(--accent-text)]">
                real voices
              </span>{" "}
              do the prep work.
            </h2>
            <p className="mx-auto mt-4 max-w-[54ch] text-base font-medium text-[var(--ink-muted)] sm:text-lg">
              Step-by-step spoken cues, sound alerts when spices hit oil, and smart timers — built
              cleanly into one calm cooking player.
            </p>
          </div>

          {/* Layered Motion Graphics Stage (inspired by Reference Image 1) */}
          <div className="relative mx-auto mt-12 flex min-h-[440px] max-w-[960px] items-center justify-center sm:min-h-[520px]">
            {/* Left Pink Geometric Motion Block */}
            <motion.div
              aria-hidden="true"
              style={{ y: yPinkCard }}
              className="absolute left-[4%] top-[28%] h-[180px] w-[40%] rounded-[24px] bg-[#F39AE8]/85 sm:left-[8%] sm:h-[240px] sm:w-[34%]"
            />

            {/* Right Sky-Blue Geometric Motion Block */}
            <motion.div
              aria-hidden="true"
              style={{ y: yBlueCard }}
              className="absolute right-[4%] top-[22%] h-[190px] w-[42%] rounded-[24px] bg-[var(--sky,#4AA8FF)] sm:right-[7%] sm:h-[260px] sm:w-[36%]"
            />

            {/* Floating Left Dish Card */}
            <motion.div
              style={{ y: yPhotoLeft }}
              className="hidden sm:block absolute left-[6%] bottom-[8%] z-10 w-[230px] -rotate-3 overflow-hidden rounded-2xl border-4 border-[var(--surface)] bg-[var(--surface)] shadow-xl md:w-[270px]"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/recipes/lahori-chicken-karahi.png"
                alt="Sizzling Lahori Chicken Karahi"
                className="aspect-video w-full object-cover"
              />
              <div className="flex items-center justify-between px-3 py-2 text-xs font-bold text-[#0B0B0C] bg-white">
                <span>Lahori Karahi</span>
                <span className="rounded-full bg-[#F6E3A1] px-2 py-0.5 text-[10px] font-extrabold">
                  4 steps
                </span>
              </div>
            </motion.div>

            {/* Floating Right Step Stage Mini Card */}
            <motion.div
              style={{ y: yPinkCard }}
              className="hidden sm:block absolute right-[6%] bottom-[12%] z-10 w-[210px] rotate-2 overflow-hidden rounded-2xl border-4 border-[var(--surface)] bg-[var(--surface)] shadow-xl md:w-[240px]"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/recipes/step-sizzle.png"
                alt="Spices sizzling in cast-iron pan"
                className="aspect-video w-full object-cover"
              />
              <div className="flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-[#0B0B0C] bg-white">
                <Flame className="h-3.5 w-3.5 text-[#C83E2B]" />
                <span>High heat sear · 02:10</span>
              </div>
            </motion.div>

            {/* Center Dark Interactive Cooking Player Card */}
            <motion.div
              style={{ y: yPhone }}
              className="relative z-20 w-[300px] -rotate-[1.5deg] rounded-[30px] border border-white/15 bg-[#121215] p-5 text-white shadow-[0_28px_70px_rgba(11,11,12,0.34)] sm:w-[340px]"
            >
              <div className="flex items-center justify-between text-xs font-bold text-white/75">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-[#4ADE80]" />
                  Voice guiding live
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-white/12 px-2.5 py-0.5 tabular-nums text-white">
                  <Clock className="h-3 w-3 text-[#F4DA47]" />
                  {currentCue.timer}
                </span>
              </div>

              <div className="mt-4 flex items-center gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/images/recipes/lahori-chicken-karahi.png"
                  alt="Lahori Karahi"
                  className="h-14 w-14 shrink-0 rounded-xl object-cover"
                />
                <div className="min-w-0">
                  <div className="truncate text-base font-extrabold">Lahori Chicken Karahi</div>
                  <div className="text-xs font-semibold text-white/65">Chef Zainab · Hands-free</div>
                </div>
              </div>

              {/* Animated Waveform Bars */}
              <div
                aria-hidden="true"
                className="mt-5 flex h-12 items-center justify-between gap-[3px] rounded-2xl bg-white/[0.06] px-3"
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
                            duration: 0.8 + (idx % 5) * 0.12,
                            repeat: Infinity,
                            ease: "easeInOut",
                          }
                        : { duration: 0.2 }
                    }
                    className={`w-[3px] origin-center rounded-full ${
                      idx >= 8 && idx <= 14 ? "bg-[#F4DA47]" : "bg-white/70"
                    }`}
                  />
                ))}
              </div>

              {/* Spoken Cue Text Swap */}
              <div className="mt-4 min-h-[76px] rounded-2xl bg-white/[0.05] p-3">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={playerCueIndex}
                    initial={reducedMotion ? false : { opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={reducedMotion ? undefined : { opacity: 0, y: -6 }}
                    transition={{ duration: 0.24, ease: EASE_OUT }}
                  >
                    <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#F4DA47]">
                      {currentCue.step}
                    </div>
                    <p className="mt-1 text-sm font-semibold leading-snug text-white">
                      {currentCue.line}
                    </p>
                  </motion.div>
                </AnimatePresence>
              </div>

              <div className="mt-4 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setPlayerPlaying((p) => !p)}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-white px-4 text-xs font-extrabold text-[#0B0B0C] transition-transform hover:scale-[1.03]"
                >
                  {playerPlaying ? (
                    <Pause className="h-3.5 w-3.5 fill-current" />
                  ) : (
                    <Play className="h-3.5 w-3.5 fill-current" />
                  )}
                  <span>{playerPlaying ? "Pause demo" : "Play demo"}</span>
                </button>
                <Link
                  href="/cook/20000000-0000-4000-8000-000000000001"
                  className="inline-flex items-center gap-1 text-xs font-bold text-white/85 hover:text-white"
                >
                  <span>Try cooking mode</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </motion.div>
          </div>
        </section>

        {/* 3. FULL-BLEED GOLDEN YELLOW BAND (Image 1 Yellow Section + Looping 4-Stage Video/Motion Storyboard) */}
        <section className="w-full bg-[var(--sun,#F4DA47)] px-4 py-16 text-[#0B0B0C] sm:px-6 lg:py-24">
          <div className="mx-auto max-w-[1160px]">
            <div className="mx-auto max-w-[780px] text-center">
              <div className="inline-flex items-center gap-2 rounded-full bg-black/10 px-3.5 py-1 text-xs font-extrabold uppercase tracking-[0.1em]">
                <span>[≈]</span>
                <span>Watch how Cookalong works</span>
              </div>
              <h2 className="mt-4 text-[clamp(2.2rem,5.2vw,4.3rem)] font-extrabold leading-[1.04] tracking-[-0.04em] text-[#0B0B0C]">
                Use{" "}
                <span className="font-editorial-serif font-normal italic">sound</span> to
                master{" "}
                <span className="font-editorial-serif font-normal italic">every dish</span>.
              </h2>
              <p className="mx-auto mt-3 max-w-[54ch] text-base font-semibold text-[#0B0B0C]/80 sm:text-lg">
                Four quiet visual cues replace cluttered blogs — tap any stage or let the motion
                reel play through.
              </p>
            </div>

            {/* Interactive Motion Reel Storyboard */}
            <div
              onMouseEnter={() => setStoryPaused(true)}
              onMouseLeave={() => setStoryPaused(false)}
              className="mx-auto mt-10 grid max-w-[1060px] items-center gap-8 rounded-[32px] bg-[#0B0B0C] p-5 text-white shadow-2xl sm:p-8 lg:grid-cols-[1.25fr_1fr]"
            >
              {/* Left Animated 16:9 Stage Frame */}
              <div className="relative aspect-video overflow-hidden rounded-2xl bg-[#18181B]">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={currentStory.id}
                    initial={reducedMotion ? false : { opacity: 0, scale: 1.04 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={reducedMotion ? undefined : { opacity: 0, scale: 0.98 }}
                    transition={{ duration: 0.38, ease: EASE_OUT }}
                    className="relative h-full w-full"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={currentStory.image}
                      alt={currentStory.title}
                      className="h-full w-full object-cover"
                    />
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent"
                    />

                    {/* Motion Graphic Overlay Badge */}
                    <motion.div
                      initial={reducedMotion ? false : { opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.3, delay: 0.12, ease: EASE_OUT }}
                      className="absolute bottom-3.5 left-3.5 right-3.5 flex flex-wrap items-center justify-between gap-2"
                    >
                      <span className="inline-flex items-center gap-2 rounded-full bg-black/80 px-3.5 py-1.5 text-xs font-extrabold text-white backdrop-blur-md">
                        <span className="h-2 w-2 rounded-full bg-[#F4DA47]" />
                        {currentStory.overlayTag}
                      </span>
                      <span className="rounded-full bg-[#F4DA47] px-3 py-1 text-xs font-extrabold tabular-nums text-[#0B0B0C]">
                        {currentStory.duration}
                      </span>
                    </motion.div>
                  </motion.div>
                </AnimatePresence>
              </div>

              {/* Right Stage Selector & Animated Caption */}
              <div className="flex flex-col justify-between gap-5">
                <div className="flex flex-wrap gap-2">
                  {STORY_STAGES.map((stage, idx) => {
                    const active = idx === activeStory;
                    return (
                      <button
                        key={stage.id}
                        type="button"
                        onClick={() => setActiveStory(idx)}
                        className={`min-h-[38px] rounded-full px-3.5 text-xs font-extrabold transition-colors ${
                          active
                            ? "bg-[#F4DA47] text-[#0B0B0C]"
                            : "bg-white/10 text-white/80 hover:bg-white/20"
                        }`}
                      >
                        {stage.stepLabel}
                      </button>
                    );
                  })}
                </div>

                <AnimatePresence mode="wait">
                  <motion.div
                    key={currentStory.id}
                    initial={reducedMotion ? false : { opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={reducedMotion ? undefined : { opacity: 0, y: -8 }}
                    transition={{ duration: 0.28, ease: EASE_OUT }}
                    className="space-y-3"
                  >
                    <h3 className="text-2xl font-extrabold leading-tight tracking-[-0.03em] text-white sm:text-3xl">
                      {currentStory.title}
                    </h3>
                    <p className="rounded-2xl border border-white/10 bg-white/[0.06] p-3.5 text-sm font-medium leading-relaxed text-white/90">
                      {currentStory.cue}
                    </p>
                    <div className="flex flex-wrap gap-2 pt-1">
                      {currentStory.pills.map((pill) => (
                        <span
                          key={pill}
                          className="inline-flex items-center gap-1 rounded-full bg-white/10 px-3 py-1 text-xs font-bold text-white"
                        >
                          <Check className="h-3 w-3 text-[#F4DA47]" />
                          {pill}
                        </span>
                      ))}
                    </div>
                  </motion.div>
                </AnimatePresence>

                <div className="flex items-center justify-between pt-2">
                  <Link
                    href={ROUTES.feed}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-white px-5 text-sm font-extrabold text-[#0B0B0C] transition-transform hover:scale-[1.02]"
                  >
                    <span>Explore full feed</span>
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <button
                    type="button"
                    onClick={() => setStoryPaused((p) => !p)}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-white/20 px-3.5 text-xs font-bold text-white/85 hover:bg-white/10"
                  >
                    {storyPaused ? (
                      <Play className="h-3.5 w-3.5" />
                    ) : (
                      <Pause className="h-3.5 w-3.5" />
                    )}
                    <span>{storyPaused ? "Resume reel" : "Pause reel"}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 4. CREATOR STUDIO MOTION PREVIEW + FEATURE GRID */}
        <section className="mx-auto max-w-[1160px] px-4 py-16 sm:px-6 lg:py-24">
          <div className="grid items-center gap-8 rounded-[32px] border border-[var(--border)] bg-[var(--surface)] p-6 shadow-sm sm:p-10 lg:grid-cols-2">
            <div className="space-y-5">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--basil)] px-3.5 py-1 text-xs font-extrabold text-[var(--basil-text)]">
                <Mic className="h-3.5 w-3.5" />
                <span>Creator Studio</span>
              </span>
              <h2 className="text-[clamp(1.9rem,3.6vw,3rem)] font-extrabold leading-[1.06] tracking-[-0.035em] text-[var(--ink)]">
                Speak one recipe, auto-build{" "}
                <span className="font-editorial-serif font-normal italic text-[var(--accent-text)]">
                  visual chapters
                </span>
                .
              </h2>
              <p className="text-base font-medium leading-relaxed text-[var(--ink-muted)]">
                Record straight from your stovetop microphone. Cookalong slices your voice into
                clean step markers, links stage photos, and publishes ready to listen.
              </p>

              {/* Animated Studio Chapters Sequence */}
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {STUDIO_CHAPTERS.map((chap, idx) => {
                  const active = idx === activeStudioChapter;
                  return (
                    <button
                      key={chap.label}
                      type="button"
                      onClick={() => setActiveStudioChapter(idx)}
                      className={`group overflow-hidden rounded-2xl border p-1.5 text-left transition-all ${
                        active
                          ? "border-[var(--ink)] bg-[var(--cream)] shadow-xs"
                          : "border-[var(--border)] bg-[var(--surface-2)] hover:border-[var(--border-hover)]"
                      }`}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={chap.img}
                        alt={chap.label}
                        className="aspect-video w-full rounded-xl object-cover"
                      />
                      <div className="mt-1.5 px-1 text-[11px] font-extrabold text-[var(--ink)]">
                        {chap.label}
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="pt-1">
                <Link
                  href={ROUTES.studio}
                  className="inline-flex min-h-[46px] items-center gap-2 rounded-full bg-[var(--ink)] px-5 text-sm font-bold text-[var(--ink-inverse)] transition-transform hover:scale-[1.02]"
                >
                  <Mic className="h-4 w-4 text-[var(--sun,#F4DA47)]" />
                  <span>Open Creator Studio</span>
                </Link>
              </div>
            </div>

            <div className="relative overflow-hidden rounded-[26px] border border-[var(--border)] bg-[var(--cream)]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/recipes/studio-audio-kitchen.png"
                alt="Warm kitchen audio recording setup"
                className="aspect-video w-full object-cover"
              />
              <div className="flex flex-wrap items-center justify-between gap-2 bg-[var(--surface)] px-4 py-3 text-xs font-bold text-[var(--ink)]">
                <span className="inline-flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5 text-[var(--basil-text)]" />
                  4 voice tracks + stage photos linked
                </span>
                <span className="rounded-full bg-[var(--basil)] px-2.5 py-0.5 text-[var(--basil-text)]">
                  Open for testing
                </span>
              </div>
            </div>
          </div>

          {/* 4-Card Concise Capabilities Grid */}
          <div className="mt-14 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {copy.items.map(([title, text, icon], idx) => (
              <article
                key={title ?? idx}
                className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 transition-transform duration-200 hover:-translate-y-0.5"
              >
                <div className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--cream)] text-[var(--ink)]">
                  <FeatureIcon kind={icon ?? "sparkles"} />
                </div>
                <h3 className="mt-4 text-lg font-extrabold tracking-[-0.025em] text-[var(--ink)]">
                  {title}
                </h3>
                <p className="mt-1.5 text-sm font-medium leading-relaxed text-[var(--ink-muted)]">
                  {text}
                </p>
              </article>
            ))}
          </div>
        </section>

        {/* 5. FEATURED DISHES */}
        <section className="mx-auto max-w-[1160px] px-4 pb-16 sm:px-6 lg:pb-24">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-[clamp(1.85rem,3.4vw,2.75rem)] font-extrabold tracking-[-0.035em] text-[var(--ink)]">
                Cook straight from{" "}
                <span className="font-editorial-serif font-normal italic text-[var(--accent-text)]">
                  real kitchens
                </span>
              </h2>
              <p className="mt-1.5 text-base font-medium text-[var(--ink-muted)]">
                Real voice recordings, timed audio cues, and clear dish photography.
              </p>
            </div>
            <Link
              href={ROUTES.explore}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 text-sm font-bold text-[var(--ink)] hover:bg-[var(--cream)]"
            >
              <span>Explore all dishes</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {featuredDishes.map((dish) => (
              <Link
                key={dish.slug}
                href={`/r/${dish.slug}`}
                className="group overflow-hidden rounded-3xl border border-[var(--border)] bg-[var(--surface)] transition-transform duration-200 hover:-translate-y-1"
              >
                <div className="relative aspect-video overflow-hidden bg-[var(--cream)]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={dish.image}
                    alt={dish.title}
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
                  />
                  <span className="absolute bottom-2.5 right-2.5 rounded-md bg-black/80 px-2 py-0.5 text-xs font-bold text-white tabular-nums">
                    {`${dish.duration} · ${dish.steps}`}
                  </span>
                </div>
                <div className="p-4">
                  <div className="flex items-center justify-between gap-2 text-xs font-bold text-[var(--ink-muted)]">
                    <span>{dish.cuisine}</span>
                    <span className="inline-flex items-center gap-0.5 text-[var(--amber)]">
                      <Star className="h-3.5 w-3.5 fill-current" />
                      {dish.rating}
                    </span>
                  </div>
                  <h3 className="mt-1 text-lg font-extrabold tracking-[-0.025em] text-[var(--ink)]">
                    {dish.title}
                  </h3>
                  <p className="mt-0.5 text-xs font-semibold text-[var(--ink-muted)]">
                    {dish.cook}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* 6. DARK CLOSING CTA */}
        <section className="w-full bg-[#0B0B0C] px-4 py-20 text-center text-white sm:px-6 lg:py-28">
          <div className="mx-auto max-w-[780px] space-y-6">
            <h2 className="font-hero-display text-[clamp(2.4rem,6vw,4.5rem)] leading-[0.98] tracking-[-0.03em]">
              Keep your hands in the food.
            </h2>
            <p className="mx-auto max-w-[46ch] text-base font-medium text-white/75 sm:text-lg">
              Jump straight into Feed, Explore, Cooking Mode, or Creator Studio — everything is open
              to test right now.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <Link
                href={ROUTES.feed}
                className="inline-flex min-h-[50px] items-center gap-2 rounded-full bg-[#F4DA47] px-6 text-base font-extrabold text-[#0B0B0C] transition-transform hover:scale-[1.03]"
              >
                <Utensils className="h-4 w-4" />
                <span>Open Home Feed</span>
              </Link>
              <Link
                href={ROUTES.login}
                className="inline-flex min-h-[50px] items-center gap-2 rounded-full bg-white px-6 text-base font-extrabold text-[#0B0B0C] transition-transform hover:scale-[1.03]"
              >
                <GoogleMarkSvg />
                <span>Sign in with Google</span>
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[var(--border)] bg-[var(--surface)] px-4 py-12 text-sm sm:px-6">
        <div className="mx-auto flex max-w-[1160px] flex-wrap items-center justify-between gap-4">
          <div className="inline-flex items-center gap-2.5 font-extrabold text-[var(--ink)]">
            <span className="rv-brand-icon">
              <BrandPotSvg />
            </span>
            <span>{appCopy.brandName}</span>
          </div>
          <div className="flex flex-wrap items-center gap-5 font-semibold text-[var(--ink-muted)]">
            <Link href={ROUTES.feed} className="hover:text-[var(--ink)]">
              Feed
            </Link>
            <Link href={ROUTES.explore} className="hover:text-[var(--ink)]">
              Explore
            </Link>
            <Link href={ROUTES.studio} className="hover:text-[var(--ink)]">
              Studio
            </Link>
            <Link href={ROUTES.dawat} className="hover:text-[var(--ink)]">
              Dawat
            </Link>
            <Link href={ROUTES.about} className="hover:text-[var(--ink)]">
              About
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
