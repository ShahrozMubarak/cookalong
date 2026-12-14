"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowRight,
  BookOpen,
  Gauge,
  Hand,
  Headphones,
  ListChecks,
  Menu,
  Mic,
  Pause,
  PenLine,
  Play,
  Sparkles,
  Upload,
  X,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { BRAND_NAME, ROUTES } from "@cookalong/config";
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

interface MarqueeDishItem {
  slug: string;
  title: string;
  handle: string;
  group: "pakistani-indian" | "quick-desserts";
  duration: string;
  image: string;
}

const MARQUEE_DISHES: readonly MarqueeDishItem[] = [
  {
    slug: "lahori-chicken-karahi",
    title: "Lahori Chicken Karahi",
    handle: "@chef_zainab",
    group: "pakistani-indian",
    duration: "35m",
    image: "/images/recipes/lahori-chicken-karahi.png",
  },
  {
    slug: "grand-20-step-biryani",
    title: "Hyderabadi Chicken Biryani",
    handle: "@chef_zainab",
    group: "pakistani-indian",
    duration: "95m",
    image: "/images/recipes/grand-20-step-biryani.png",
  },
  {
    slug: "masala-chai-single-step",
    title: "Cardamom Masala Chai",
    handle: "@chef_zainab",
    group: "quick-desserts",
    duration: "8m",
    image: "/images/recipes/masala-chai-single-step.png",
  },
  {
    slug: "ai-illustrated-butter-chicken",
    title: "Velvet Butter Chicken",
    handle: "@chef_zainab",
    group: "pakistani-indian",
    duration: "40m",
    image: "/images/recipes/ai-illustrated-butter-chicken.png",
  },
  {
    slug: "desi-sooji-halwa",
    title: "Sunday Sooji Halwa",
    handle: "@chef_zainab",
    group: "quick-desserts",
    duration: "20m",
    image: "/images/recipes/desi-sooji-halwa.png",
  },
  {
    slug: "no-image-dal-tadka",
    title: "Smoky Chana Dal Tadka",
    handle: "@chef_zainab",
    group: "pakistani-indian",
    duration: "25m",
    image: "/images/recipes/no-image-dal-tadka.png",
  },
  {
    slug: "moong-masoor-khichdi",
    title: "Soothing Moong Dal Khichdi",
    handle: "@chef_zainab",
    group: "quick-desserts",
    duration: "30m",
    image: "/images/recipes/moong-masoor-khichdi.png",
  },
  {
    slug: "kesar-mango-lassi",
    title: "Kesar Mango Lassi",
    handle: "@chef_zainab",
    group: "quick-desserts",
    duration: "5m",
    image: "/images/recipes/kesar-mango-lassi.png",
  },
] as const;

const MARQUEE_TABS = [
  { id: "all", label: "All Recipes" },
  { id: "pakistani-indian", label: "Pakistani & Indian" },
  { id: "quick-desserts", label: "Quick & Desserts" },
] as const;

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
    line: "Wait for a steady crisp sizzle around the ginger before adding tomatoes.",
    timer: "03:42",
  },
  {
    step: "Step 03",
    line: "Drop the flame medium-high and stir until the oil separates neatly.",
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

const UPLOAD_STEPS = [
  {
    title: "1. Pick audio.",
    detail: "Choose an audio file or record straight from your phone.",
    tone: "bg-[var(--cream)] text-[var(--ink)]",
    iconBg: "bg-[var(--surface)] text-[var(--ink)]",
    kind: "audio" as const,
  },
  {
    title: "2. Add photos.",
    detail: "Drop in a title, summary, and dish pictures on one scroll.",
    tone: "bg-[var(--blush)] text-[var(--ink)]",
    iconBg: "bg-[var(--surface)] text-[var(--accent-text)]",
    kind: "photo" as const,
  },
  {
    title: "3. Cook & share.",
    detail: "Publish instantly so anyone can listen hands-free.",
    tone: "bg-[var(--butter)] text-[var(--ink)]",
    iconBg: "bg-[var(--surface)] text-[var(--butter-text)]",
    kind: "publish" as const,
  },
] as const;

const FEATURE_TONES = [
  "bg-[var(--cream)] text-[var(--ink)]",
  "bg-[var(--blush)] text-[var(--blush-text)]",
  "bg-[var(--basil)] text-[var(--basil-text)]",
  "bg-[var(--butter)] text-[var(--butter-text)]",
] as const;

function FeatureIcon({ kind }: { kind: string }): ReactNode {
  const props = { size: 22, strokeWidth: 2.2, "aria-hidden": true as const };
  switch (kind) {
    case "hand":
      return <Hand {...props} />;
    case "steps":
      return <ListChecks {...props} />;
    case "type":
      return <Gauge {...props} />;
    case "speed":
      return <Sparkles {...props} />;
    default:
      return <Hand {...props} />;
  }
}

function MarqueeDishCard({ dish }: { dish: MarqueeDishItem }) {
  return (
    <Link
      href={`/r/${dish.slug}`}
      className="group w-[224px] shrink-0 space-y-2.5 sm:w-[248px]"
    >
      <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-[var(--cream)] shadow-[0_8px_24px_rgba(11,11,12,0.08)] ring-1 ring-black/[0.06] dark:ring-white/[0.1]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={dish.image}
          alt={dish.title}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
        />
        <span className="rv-liquid-pill absolute bottom-2 right-2 rounded-full px-2.5 py-0.5 text-[11px] font-extrabold tabular-nums text-[var(--ink)]">
          {dish.duration}
        </span>
      </div>
      <div className="px-0.5">
        <div className="truncate text-[15px] font-bold tracking-[-0.015em] text-[var(--ink)] group-hover:text-[var(--accent-text)]">
          {dish.title}
        </div>
        <div className="truncate text-xs font-medium text-[var(--ink-muted)]">
          {dish.handle}
        </div>
      </div>
    </Link>
  );
}

export default function LandingStage1() {
  const reducedMotion = useReducedMotionPolicy();
  const [menuOpen, setMenuOpen] = useState(false);

  // Voice sample playback (triggered by tapping the hero wave)
  const [isPlayingSample, setIsPlayingSample] = useState(false);
  const [sampleLevel, setSampleLevel] = useState(0);
  const audioBinsRef = useRef<Uint8Array | null>(null);
  const sourceNodeRef = useRef<AudioBufferSourceNode | null>(null);
  const meterRafRef = useRef<number>(0);
  const syntheticTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Interactive sections
  const [marqueeTab, setMarqueeTab] = useState<(typeof MARQUEE_TABS)[number]["id"]>("all");
  const [marqueePaused, setMarqueePaused] = useState(false);
  const [playerPlaying, setPlayerPlaying] = useState(true);
  const [playerCueIndex, setPlayerCueIndex] = useState(0);
  const [activeReel, setActiveReel] = useState(0);
  const [reelPaused, setReelPaused] = useState(false);

  const { rowA, rowB } = useMemo(() => {
    const filtered =
      marqueeTab === "all"
        ? MARQUEE_DISHES
        : MARQUEE_DISHES.filter((d) => d.group === marqueeTab);
    const pool =
      filtered.length >= 6
        ? filtered
        : [...filtered, ...MARQUEE_DISHES.filter((d) => d.group !== marqueeTab).slice(0, 6 - filtered.length)];
    const first = pool;
    const second = [...pool.slice(Math.floor(pool.length / 2)), ...pool.slice(0, Math.floor(pool.length / 2))];
    return {
      rowA: [...first, ...first],
      rowB: [...second, ...second],
    };
  }, [marqueeTab]);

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
      {/* Floating Liquid-Glass Top Navigation + Hanging Pull-String */}
      <header className="sticky top-0 z-40 px-4 pt-4 sm:px-6">
        <div className="rv-liquid-glass relative mx-auto flex h-16 max-w-[1160px] items-center justify-between gap-4 rounded-full px-4 sm:px-5">
          <Link
            href="#top"
            className="inline-flex items-center gap-2.5 text-lg font-extrabold tracking-[-0.04em] text-[var(--ink)]"
          >
            <span className="rv-brand-icon">
              <BrandPotSvg />
            </span>
            <span>{BRAND_NAME}</span>
          </Link>

          <nav aria-label="Main navigation" className="hidden items-center gap-7 lg:flex">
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
              href={ROUTES.studioNewRecipe}
              className="text-sm font-semibold text-[var(--ink)]/80 transition-colors hover:text-[var(--ink)]"
            >
              Upload
            </Link>
            <Link
              href={ROUTES.dawat}
              className="text-sm font-semibold text-[var(--ink)]/80 transition-colors hover:text-[var(--ink)]"
            >
              Dawat
            </Link>
          </nav>

          <div className="flex items-center gap-2.5">
            <Link
              href={ROUTES.login}
              className="rv-liquid-pill hidden sm:inline-flex min-h-[40px] items-center gap-2 rounded-full px-4 text-sm font-bold text-[var(--ink)]"
            >
              <GoogleMarkSvg />
              <span>Sign in with Google</span>
            </Link>

            <Link
              href={ROUTES.feed}
              className="hidden sm:inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[var(--accent)] px-4 text-sm font-extrabold text-[#0B0B0C] shadow-[0_6px_18px_rgba(242,112,92,0.28)] transition-transform duration-150 hover:scale-[1.03] active:scale-[0.97]"
            >
              <Play aria-hidden="true" className="h-3.5 w-3.5 fill-current" />
              <span>{copy.listen}</span>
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
              className="rv-liquid-pill inline-flex h-11 w-11 items-center justify-center rounded-full text-[var(--ink)] lg:hidden"
            >
              {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Menu */}
        {menuOpen ? (
          <div className="rv-liquid-glass mx-auto mt-2 max-w-[1160px] rounded-3xl p-4 lg:hidden">
            <div className="grid grid-cols-2 gap-2">
              {[
                { href: ROUTES.feed, label: "Feed" },
                { href: ROUTES.explore, label: "Explore" },
                { href: ROUTES.trending, label: "Trending" },
                { href: ROUTES.studioNewRecipe, label: "Upload Recipe" },
                { href: ROUTES.saved, label: "Saved" },
                { href: ROUTES.dawat, label: "Dawat" },
              ].map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMenuOpen(false)}
                  className="flex min-h-[44px] items-center rounded-2xl bg-[var(--surface)]/80 px-4 text-sm font-bold text-[var(--ink)]"
                >
                  {item.label}
                </Link>
              ))}
            </div>
            <div className="mt-3 flex items-center justify-between gap-2 border-t border-[var(--border)] pt-3">
              <Link
                href={ROUTES.login}
                onClick={() => setMenuOpen(false)}
                className="flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-full bg-[var(--surface)] px-4 text-sm font-bold text-[var(--ink)]"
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
        {/* 1. ULTRA-MINIMAL SPACIOUS INTER HERO ("Cook by ear." + bare sound wave) */}
        <section className="mx-auto flex min-h-[72vh] max-w-[1060px] flex-col items-center justify-center px-6 py-16 text-center sm:py-20">
          <motion.h1
            initial={reducedMotion ? false : { opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, ease: EASE_OUT }}
            className="text-[clamp(3.6rem,9.5vw,7.5rem)] font-extrabold leading-[0.95] tracking-[-0.045em] text-[var(--ink)]"
          >
            Cook by <span className="rv-hl-tomato">ear.</span>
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

        {/* 2. APPLE BOOKS DUAL-ROW ANIMATED DISH MARQUEE + LIQUID GLASS CONTROLS */}
        <section className="w-full bg-[var(--surface)] py-20 sm:py-24">
          <div className="mx-auto max-w-[1160px] px-6 text-center">
            <h2 className="text-[clamp(2.2rem,4.5vw,3.6rem)] font-extrabold leading-[1.04] tracking-[-0.04em] text-[var(--ink)]">
              Dishes worth getting <span className="rv-hl-tomato">lost</span> in.
            </h2>
            <p className="mx-auto mt-3 max-w-[52ch] text-base font-medium text-[var(--ink-muted)] sm:text-lg">
              Listen to real home cooks guide you from prep to plate across curated kitchens.
            </p>

            {/* Liquid Glass Segmented Switcher */}
            <div className="mt-8 inline-flex flex-wrap items-center justify-center gap-1.5 rounded-full p-1.5 rv-liquid-glass">
              {MARQUEE_TABS.map((tab) => {
                const active = marqueeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setMarqueeTab(tab.id)}
                    aria-pressed={active}
                    className={`min-h-[40px] rounded-full px-5 text-sm font-bold transition-all ${
                      active
                        ? "bg-[var(--ink)] text-[var(--ink-inverse)] shadow-sm"
                        : "text-[var(--ink)]/80 hover:bg-black/[0.05] dark:hover:bg-white/[0.08]"
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Dual Opposite-Scrolling Horizontal Dish Rows */}
          <div className="rv-marquee-viewport relative mt-12 space-y-8 overflow-hidden [mask-image:linear-gradient(90deg,transparent,#000_6%,#000_94%,transparent)]">
            <div
              className={`flex w-max gap-6 ${
                marqueePaused || reducedMotion
                  ? "rv-marquee-track-left rv-marquee-paused"
                  : "rv-marquee-track-left"
              }`}
            >
              {rowA.map((dish, idx) => (
                <MarqueeDishCard key={`a-${dish.slug}-${idx}`} dish={dish} />
              ))}
            </div>

            <div
              className={`flex w-max gap-6 ${
                marqueePaused || reducedMotion
                  ? "rv-marquee-track-right rv-marquee-paused"
                  : "rv-marquee-track-right"
              }`}
            >
              {rowB.map((dish, idx) => (
                <MarqueeDishCard key={`b-${dish.slug}-${idx}`} dish={dish} />
              ))}
            </div>
          </div>

          {/* Bottom-Right Liquid Glass Marquee Pause/Play Control */}
          <div className="mx-auto mt-6 flex max-w-[1260px] justify-end px-6">
            <button
              type="button"
              onClick={() => setMarqueePaused((p) => !p)}
              aria-label={marqueePaused ? "Play dish carousel" : "Pause dish carousel"}
              className="rv-liquid-pill inline-flex h-10 w-10 items-center justify-center rounded-full text-[var(--ink)]"
            >
              {marqueePaused ? (
                <Play className="h-4 w-4 fill-current" />
              ) : (
                <Pause className="h-4 w-4 fill-current" />
              )}
            </button>
          </div>
        </section>

        {/* 3. RESTORED BASIL SPLIT SHOWCASE CARD ("Two ways to follow along.") */}
        <section className="mx-auto max-w-[1160px] px-6 py-16 sm:py-24">
          <div className="grid items-center gap-10 rounded-[36px] bg-[var(--basil)] p-7 sm:p-12 lg:grid-cols-2 lg:gap-14">
            {/* Left Interactive Dark Player Mockup */}
            <div className="mx-auto w-full max-w-[420px] -rotate-1 rounded-[28px] bg-[#111113] p-6 text-white shadow-[0_26px_64px_rgba(11,11,12,0.22)]">
              <div className="flex items-center gap-3.5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/images/recipes/lahori-chicken-karahi.png"
                  alt="Lahori Chicken Karahi"
                  className="h-14 w-14 shrink-0 rounded-2xl object-cover"
                />
                <div className="min-w-0">
                  <div className="truncate text-base font-extrabold">{copy.demoTitle}</div>
                  <div className="text-xs font-semibold text-white/65">
                    Chef Zainab · Hands-free
                  </div>
                </div>
              </div>

              <div
                aria-hidden="true"
                className="mt-5 flex h-12 items-center justify-between gap-1 rounded-2xl bg-white/[0.06] px-3.5"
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
                      idx >= 8 && idx <= 13 ? "bg-[#F2705C]" : "bg-white/75"
                    }`}
                  />
                ))}
              </div>

              <div className="mt-4 min-h-[80px] rounded-2xl bg-white/[0.05] p-3.5">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={playerCueIndex}
                    initial={reducedMotion ? false : { opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={reducedMotion ? undefined : { opacity: 0, y: -6 }}
                    transition={{ duration: 0.24, ease: EASE_OUT }}
                  >
                    <div className="flex items-center justify-between text-[11px] font-extrabold uppercase tracking-wider text-[#F6E3A1]">
                      <span>{currentCue.step}</span>
                      <span className="tabular-nums">{currentCue.timer}</span>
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
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[var(--accent)] px-4 text-xs font-extrabold text-[#0B0B0C]"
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
                  className="inline-flex items-center gap-1 text-xs font-bold text-white/85 hover:text-white"
                >
                  <span>Try cooking mode</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>

            {/* Right Copy & Listen / Read Mode Pills */}
            <div className="space-y-6">
              <h2 className="text-[clamp(2.1rem,4.2vw,3.4rem)] font-extrabold leading-[1.04] tracking-[-0.035em] text-[var(--ink)]">
                <span className="rv-mark-butter">Two ways</span> to follow along.
              </h2>
              <p className="max-w-[42ch] text-base font-semibold leading-relaxed text-[var(--ink)]/85 sm:text-lg">
                {copy.modesBody}
              </p>
              <div className="flex flex-wrap gap-3">
                <span className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[var(--surface)] px-5 text-sm font-extrabold text-[var(--ink)] shadow-sm">
                  <Headphones className="h-4 w-4 text-[var(--accent-text)]" />
                  <span>{copy.modeLabels[0]}</span>
                </span>
                <span className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[var(--surface)]/80 px-5 text-sm font-extrabold text-[var(--ink)]">
                  <BookOpen className="h-4 w-4 text-[var(--basil-text)]" />
                  <span>{copy.modeLabels[1]}</span>
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* 4. APPLE-CLEAN STEP MOTION REEL ("Every stage, timed by sound.") */}
        <section className="w-full bg-[var(--surface)] px-6 py-20 sm:py-24">
          <div className="mx-auto max-w-[1120px]">
            <div className="mx-auto max-w-[700px] text-center">
              <h2 className="text-[clamp(2.2rem,4.5vw,3.6rem)] font-extrabold leading-[1.04] tracking-[-0.04em] text-[var(--ink)]">
                Every stage, timed by <span className="rv-hl-tomato">sound.</span>
              </h2>
            </div>

            <div
              onMouseEnter={() => setReelPaused(true)}
              onMouseLeave={() => setReelPaused(false)}
              className="mt-12 grid items-center gap-8 rounded-[32px] border border-[var(--border)] bg-[var(--surface-2)] p-6 shadow-sm sm:p-10 lg:grid-cols-[1.25fr_1fr]"
            >
              <div className="relative aspect-video overflow-hidden rounded-2xl bg-[var(--cream)]">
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
                    <span className="rv-liquid-pill absolute bottom-3 right-3 rounded-full px-3 py-1 text-xs font-extrabold tabular-nums text-[var(--ink)]">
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
                        className={`min-h-[38px] rounded-full px-4 text-xs font-extrabold transition-colors ${
                          active
                            ? "bg-[var(--ink)] text-[var(--ink-inverse)]"
                            : "bg-[var(--cream)] text-[var(--ink)] hover:bg-[var(--butter)]"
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
          </div>
        </section>

        {/* 5. RESTORED COLORFUL UPLOAD STEP TILES ("Your recipe, in your voice.") */}
        <section className="mx-auto max-w-[1120px] px-6 py-20 text-center sm:py-24">
          <h2 className="text-[clamp(2.2rem,4.5vw,3.6rem)] font-extrabold leading-[1.04] tracking-[-0.04em] text-[var(--ink)]">
            Your recipe, in <span className="rv-hl-tomato">your voice.</span>
          </h2>

          <ol className="mt-12 grid grid-cols-1 gap-6 sm:grid-cols-3">
            {UPLOAD_STEPS.map((step) => (
              <li
                key={step.title}
                className={`flex flex-col items-center rounded-[28px] p-8 text-center shadow-xs transition-transform duration-200 hover:-translate-y-1 ${step.tone}`}
              >
                <span
                  className={`inline-flex h-16 w-16 items-center justify-center rounded-2xl shadow-xs ${step.iconBg}`}
                >
                  {step.kind === "audio" ? (
                    <Mic className="h-7 w-7" />
                  ) : step.kind === "photo" ? (
                    <PenLine className="h-7 w-7" />
                  ) : (
                    <Upload className="h-7 w-7" />
                  )}
                </span>
                <h3 className="mt-5 text-xl font-extrabold tracking-[-0.025em]">{step.title}</h3>
                <p className="mt-2 max-w-[24ch] text-sm font-semibold opacity-80">{step.detail}</p>
              </li>
            ))}
          </ol>

          <div className="mt-10">
            <Link
              href={ROUTES.studioNewRecipe}
              className="inline-flex min-h-[52px] items-center gap-2 rounded-full bg-[var(--accent)] px-7 text-base font-extrabold text-[#0B0B0C] shadow-[0_10px_26px_rgba(242,112,92,0.34)] transition-transform duration-150 hover:scale-[1.03] active:scale-[0.97]"
            >
              <Mic className="h-5 w-5" />
              <span>{copy.share}</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </section>

        {/* 6. RESTORED MADE FOR MESSY HANDS 4-CARD GRID */}
        <section className="w-full bg-[var(--surface)] px-6 py-20 sm:py-24">
          <div className="mx-auto max-w-[1120px]">
            <h2 className="text-center text-[clamp(2rem,4vw,3.2rem)] font-extrabold tracking-[-0.035em] text-[var(--ink)]">
              Made for <span className="rv-mark-butter">messy hands</span>
            </h2>

            <div className="mt-12 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {copy.items.map(([title, body, iconKind], idx) => (
                <article
                  key={title ?? idx}
                  className="rounded-[28px] border border-[var(--border)] bg-[var(--surface-2)] p-6 transition-transform duration-200 hover:-translate-y-1"
                >
                  <span
                    className={`inline-flex h-12 w-12 items-center justify-center rounded-2xl ${
                      FEATURE_TONES[idx % FEATURE_TONES.length]
                    }`}
                  >
                    <FeatureIcon kind={iconKind ?? "hand"} />
                  </span>
                  <h3 className="mt-5 text-lg font-extrabold tracking-[-0.025em] text-[var(--ink)]">
                    {title}
                  </h3>
                  <p className="mt-2 text-sm font-medium leading-relaxed text-[var(--ink-muted)]">
                    {body}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* 7. CLEAR DARK CLOSING CTA BAND */}
        <section className="w-full bg-[#0B0B0C] px-6 py-24 text-center text-white sm:py-28">
          <div className="mx-auto max-w-[780px] space-y-8">
            <h2 className="text-[clamp(2.6rem,6vw,4.75rem)] font-extrabold leading-[0.96] tracking-[-0.04em]">
              Your kitchen has <span className="text-[#F2705C]">a voice.</span>
            </h2>
            <div className="flex flex-wrap items-center justify-center gap-3.5">
              <Link
                href={ROUTES.feed}
                className="inline-flex min-h-[52px] items-center gap-2 rounded-full bg-[#F2705C] px-7 text-base font-extrabold text-[#0B0B0C] shadow-[0_10px_26px_rgba(242,112,92,0.34)] transition-transform hover:scale-[1.03]"
              >
                <Play className="h-4 w-4 fill-current" />
                <span>{copy.listen}</span>
              </Link>
              <Link
                href={ROUTES.login}
                className="inline-flex min-h-[52px] items-center gap-2 rounded-full bg-white px-7 text-base font-extrabold text-[#0B0B0C] transition-transform hover:scale-[1.03]"
              >
                <GoogleMarkSvg />
                <span>Sign in with Google</span>
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* STRUCTURED 4-COLUMN EDITORIAL FOOTER */}
      <footer className="border-t border-[var(--border)] bg-[var(--surface)] px-6 py-14 text-sm text-[var(--ink)]">
        <div className="mx-auto grid max-w-[1160px] grid-cols-1 gap-10 sm:grid-cols-2 lg:grid-cols-[1.8fr_1fr_1fr_1fr]">
          <div className="space-y-3">
            <a
              href="#top"
              className="inline-flex items-center gap-2.5 text-xl font-extrabold tracking-[-0.04em]"
            >
              <span className="rv-brand-icon">
                <BrandPotSvg />
              </span>
              <span>{BRAND_NAME}</span>
            </a>
            <p className="max-w-[30ch] text-sm font-medium text-[var(--ink-muted)]">
              Audio-first recipes crafted by home cooks so your hands stay in the dish.
            </p>
          </div>

          <div className="space-y-2.5">
            <h2 className="text-base font-extrabold tracking-[-0.02em]">{copy.footer[0]}</h2>
            <div className="flex flex-col gap-2 font-semibold text-[var(--ink-muted)]">
              <Link href={ROUTES.feed} className="hover:text-[var(--ink)]">
                Home Feed
              </Link>
              <Link href={ROUTES.explore} className="hover:text-[var(--ink)]">
                Explore
              </Link>
              <Link href={ROUTES.trending} className="hover:text-[var(--ink)]">
                Trending
              </Link>
              <Link href={ROUTES.fridge} className="hover:text-[var(--ink)]">
                What&apos;s in my fridge
              </Link>
            </div>
          </div>

          <div className="space-y-2.5">
            <h2 className="text-base font-extrabold tracking-[-0.02em]">{copy.footer[1]}</h2>
            <div className="flex flex-col gap-2 font-semibold text-[var(--ink-muted)]">
              <Link href={ROUTES.studioNewRecipe} className="hover:text-[var(--ink)]">
                {copy.share}
              </Link>
              <Link href={ROUTES.studio} className="hover:text-[var(--ink)]">
                Creator Studio
              </Link>
              <Link href={ROUTES.dawat} className="hover:text-[var(--ink)]">
                Dawat planner
              </Link>
              <Link href={ROUTES.vaults} className="hover:text-[var(--ink)]">
                Family vaults
              </Link>
            </div>
          </div>

          <div className="space-y-2.5">
            <h2 className="text-base font-extrabold tracking-[-0.02em]">{copy.footer[2]}</h2>
            <div className="flex flex-col gap-2 font-semibold text-[var(--ink-muted)]">
              <Link href={ROUTES.about} className="hover:text-[var(--ink)]">
                {copy.about}
              </Link>
              <Link href={ROUTES.howItWorks} className="hover:text-[var(--ink)]">
                {copy.how}
              </Link>
              <Link href={ROUTES.privacy} className="hover:text-[var(--ink)]">
                Privacy
              </Link>
              <Link href={ROUTES.terms} className="hover:text-[var(--ink)]">
                Terms
              </Link>
            </div>
          </div>
        </div>

        <div className="mx-auto mt-10 flex max-w-[1160px] flex-wrap items-center justify-between gap-4 border-t border-[var(--border)] pt-6 text-xs font-bold text-[var(--ink-muted)]">
          <span>{`© ${BRAND_NAME}`}</span>
          <a href="#top" className="hover:text-[var(--ink)]">
            {copy.back}
          </a>
        </div>
      </footer>
    </div>
  );
}
