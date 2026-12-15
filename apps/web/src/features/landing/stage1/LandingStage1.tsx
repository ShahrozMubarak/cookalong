"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { QueryClientContext } from "@tanstack/react-query";
import {
  AnimatePresence,
  motion,
  useScroll,
  useTransform,
} from "motion/react";
import {
  ArrowRight,
  BookOpen,
  CalendarClock,
  Clock,
  Film,
  Gauge,
  Hand,
  Headphones,
  ListChecks,
  Menu,
  Mic,
  Pause,
  Play,
  Refrigerator,
  Sparkles,
  Upload,
  Volume2,
  WifiOff,
  X,
} from "lucide-react";
import {
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { BRAND_NAME, ROUTES } from "@cookalong/config";
import { LightSwitchCord } from "@/components/LightSwitchCord";
import { unlockSharedAudio } from "@/lib/audio";
import { island } from "@/lib/island";
import { useReducedMotionPolicy } from "@/lib/motion";
import { prefetchNavTarget, prefetchRecipeDetail } from "@/lib/prefetch";
import { getLandingAudio } from "../assets";
import { MinimalHeroClock } from "../clock/MinimalHeroClock";
import { VoiceLineCanvas } from "../VoiceLineCanvas";
import { copy } from "./config";

const EASE_OUT = [0.22, 1, 0.36, 1] as const;

function BrandMarkSvg() {
  return (
    /* eslint-disable-next-line @next/next/no-img-element */
    <img
      src="/images/brand-logo.png"
      alt=""
      aria-hidden="true"
      className="h-9 w-9 rounded-xl object-cover"
    />
  );
}

function GoogleMarkSvg() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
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
  cuisine: string;
  group: "italian" | "japanese-french" | "dessert";
  duration: string;
  image: string;
}

const MARQUEE_DISHES: readonly MarqueeDishItem[] = [
  {
    slug: "truffle-tagliatelle",
    title: "Truffle Mushroom Tagliatelle",
    handle: "@chef_zainab",
    cuisine: "Italian",
    group: "italian",
    duration: "25m",
    image: "/images/recipes/truffle-tagliatelle.jpg",
  },
  {
    slug: "saffron-risotto",
    title: "Saffron Risotto Milanese",
    handle: "@chef_zainab",
    cuisine: "Italian",
    group: "italian",
    duration: "35m",
    image: "/images/recipes/saffron-risotto.jpg",
  },
  {
    slug: "miso-glazed-salmon",
    title: "Miso-Glazed Seared Salmon",
    handle: "@chef_zainab",
    cuisine: "Japanese",
    group: "japanese-french",
    duration: "20m",
    image: "/images/recipes/miso-glazed-salmon.jpg",
  },
  {
    slug: "herb-roast-chicken",
    title: "French Lemon Herb Chicken",
    handle: "@chef_zainab",
    cuisine: "French",
    group: "japanese-french",
    duration: "45m",
    image: "/images/recipes/herb-roast-chicken.jpg",
  },
  {
    slug: "matcha-tiramisu",
    title: "Matcha Mascarpone Tiramisu",
    handle: "@chef_zainab",
    cuisine: "Dessert",
    group: "dessert",
    duration: "15m",
    image: "/images/recipes/matcha-tiramisu.jpg",
  },
] as const;

const MARQUEE_TABS = [
  { id: "all", label: "All Dishes" },
  { id: "italian", label: "Italian" },
  { id: "japanese-french", label: "Japanese & French" },
  { id: "dessert", label: "Dessert" },
] as const;

const SCROLL_STAGE_PLATES = [
  {
    id: "sear",
    label: "01 · Gentle Sear",
    cue: "Crackle & garlic aroma",
    duration: "02:30",
    image: "/images/recipes/studio-sear.jpg",
  },
  {
    id: "simmer",
    label: "02 · Saffron Reduction",
    cue: "Low steady simmer",
    duration: "06:00",
    image: "/images/recipes/studio-simmer.jpg",
  },
  {
    id: "plate",
    label: "03 · Glossy Emulsion",
    cue: "Toss off direct flame",
    duration: "00:45",
    image: "/images/recipes/studio-plate.jpg",
  },
  {
    id: "serve",
    label: "04 · Fresh Service",
    cue: "Finish with shaved truffle",
    duration: "01:10",
    image: "/images/recipes/truffle-tagliatelle.jpg",
  },
] as const;

const PLAYER_CUE_LINES = [
  {
    step: "Step 01",
    line: "Warm extra-virgin olive oil until shallots turn translucent and fragrant.",
    timer: "02:30",
  },
  {
    step: "Step 02",
    line: "Fold al dente tagliatelle with starch water so the emulsion clings cleanly.",
    timer: "01:45",
  },
  {
    step: "Step 03",
    line: "Plate off-heat and finish immediately with shaved black truffle.",
    timer: "00:40",
  },
] as const;

const PLAYER_WAVE = [
  12, 22, 34, 18, 40, 28, 16, 32, 44, 24, 18, 36, 28, 16, 30, 38, 22, 14, 24, 30, 18, 12,
];

const FEATURE_TONES = [
  "bg-[var(--blush)] text-[var(--blush-text)]",
  "bg-[var(--basil)] text-[var(--basil-text)]",
  "bg-[var(--butter)] text-[var(--butter-text)]",
  "bg-[var(--cream)] text-[var(--ink)]",
  "bg-[var(--accent)] text-[#0B0B0C]",
  "bg-[var(--basil)] text-[var(--basil-text)]",
] as const;

function FeatureIcon({ kind }: { kind: string }): ReactNode {
  const props = { size: 22, strokeWidth: 2.2, "aria-hidden": true as const };
  switch (kind) {
    case "hand":
      return <Hand {...props} />;
    case "timer":
      return <Clock {...props} />;
    case "steps":
      return <ListChecks {...props} />;
    case "offline":
      return <WifiOff {...props} />;
    case "upload":
      return <Upload {...props} />;
    case "speed":
      return <Gauge {...props} />;
    default:
      return <Sparkles {...props} />;
  }
}

const HIGHLIGHT_PILLS = [
  { label: "Instant Cache", detail: "Prefetched routes" },
  { label: "Hands-Free Audio", detail: "Voice cues & timers" },
  { label: "Offline Packs", detail: "Zero signal required" },
  { label: "Dynamic Timers", detail: "Live Island pill" },
] as const;

const MOTION_REELS = [
  {
    id: "reel-salmon",
    slug: "miso-glazed-salmon",
    title: "Searing Miso Salmon",
    cue: "Crisp skin · 4m voice guide",
    duration: "0:42",
    image: "/images/recipes/miso-glazed-salmon.jpg",
  },
  {
    id: "reel-pasta",
    slug: "truffle-tagliatelle",
    title: "Folding Truffle Butter",
    cue: "Silk emulsion · off direct heat",
    duration: "0:58",
    image: "/images/recipes/truffle-tagliatelle.jpg",
  },
  {
    id: "reel-risotto",
    slug: "saffron-risotto",
    title: "Saffron Stock Simmer",
    cue: "Steady ladle cadence",
    duration: "1:15",
    image: "/images/recipes/saffron-risotto.jpg",
  },
  {
    id: "reel-tiramisu",
    slug: "matcha-tiramisu",
    title: "Dusting Matcha Cream",
    cue: "Chilled mascarpone whip",
    duration: "0:34",
    image: "/images/recipes/matcha-tiramisu.jpg",
  },
] as const;

const EDITORIAL_STORIES = [
  {
    step: "01 · Fridge Match",
    titleBefore: "Speak what's in your ",
    highlight: "fridge.",
    body: "Say three ingredients aloud and jump straight into dishes tailored to what you already have on the counter.",
    cta: "Try fridge match",
    href: ROUTES.fridge,
    image: "/images/recipes/studio-sear.jpg",
    badge: "Voice search",
    icon: Refrigerator,
  },
  {
    step: "02 · Multi-Dish Timing",
    titleBefore: "Plan every burner on one ",
    highlight: "timeline.",
    body: "Coordinate mains, sides, and oven windows so every hot dish lands on the table at the exact same minute.",
    cta: "Open Dawat planner",
    href: ROUTES.dawat,
    image: "/images/recipes/herb-roast-chicken.jpg",
    badge: "Smart schedule",
    icon: CalendarClock,
  },
  {
    step: "03 · Creator Studio",
    titleBefore: "Record once, publish ",
    highlight: "step-by-step.",
    body: "Drop an audio clip from your phone or mic, add cover photos, and walk friends through your recipe with clarity.",
    cta: "Upload a recipe",
    href: ROUTES.studioNewRecipe,
    image: "/images/recipes/saffron-risotto.jpg",
    badge: "Guided wizard",
    icon: Mic,
  },
] as const;

function MarqueeDishCard({ dish }: { dish: MarqueeDishItem }) {
  const router = useRouter();
  const queryClient = useContext(QueryClientContext);

  const warm = () => {
    router.prefetch(`/r/${dish.slug}`);
    prefetchRecipeDetail(queryClient, dish.slug, dish.image);
  };

  return (
    <Link
      href={`/r/${dish.slug}`}
      onPointerEnter={warm}
      onTouchStart={warm}
      onFocus={warm}
      className="rv-liquid-glass group w-[236px] shrink-0 rounded-[26px] p-3 transition-transform duration-200 hover:-translate-y-1 sm:w-[264px]"
    >
      <div className="relative aspect-[4/3] overflow-hidden rounded-[18px] bg-white ring-1 ring-black/[0.06] dark:ring-white/[0.12]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={dish.image}
          alt={dish.title}
          loading="lazy"
          decoding="async"
          className="h-full w-full object-cover object-center transition-transform duration-300 group-hover:scale-[1.04]"
        />
        <span className="rv-liquid-pill absolute bottom-2 right-2 rounded-full px-2.5 py-0.5 text-[11px] font-extrabold tabular-nums text-[var(--ink)]">
          {dish.duration}
        </span>
      </div>
      <div className="px-1 pt-3">
        <div className="truncate text-[15px] font-bold tracking-[-0.015em] text-[var(--ink)] group-hover:text-[var(--accent-text)]">
          {dish.title}
        </div>
        <div className="mt-0.5 flex items-center justify-between text-xs font-semibold text-[var(--ink-muted)]">
          <span>{dish.cuisine}</span>
          <span>{dish.handle}</span>
        </div>
      </div>
    </Link>
  );
}

export default function LandingStage1() {
  const router = useRouter();
  const queryClient = useContext(QueryClientContext);
  const reducedMotion = useReducedMotionPolicy();
  const [menuOpen, setMenuOpen] = useState(false);

  // Voice sample playback (relocated below marquee)
  const [isPlayingSample, setIsPlayingSample] = useState(false);
  const [sampleLevel, setSampleLevel] = useState(0);
  const audioBinsRef = useRef<Uint8Array | null>(null);
  const sourceNodeRef = useRef<AudioBufferSourceNode | null>(null);
  const meterRafRef = useRef<number>(0);
  const syntheticTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Interactive landing controls
  const [marqueeTab, setMarqueeTab] = useState<(typeof MARQUEE_TABS)[number]["id"]>("all");
  const [marqueePaused, setMarqueePaused] = useState(false);
  const [playerPlaying, setPlayerPlaying] = useState(true);
  const [playerCueIndex, setPlayerCueIndex] = useState(0);

  // Scroll-driven motion refs & transforms (strictly transform GPU props)
  const heroRef = useRef<HTMLElement | null>(null);
  const motionStageRef = useRef<HTMLElement | null>(null);

  const { scrollYProgress: heroScroll } = useScroll({
    target: heroRef,
    offset: ["start start", "end start"],
  });
  const bgWordY = useTransform(heroScroll, [0, 1], [0, -72]);
  const bgWordScale = useTransform(heroScroll, [0, 1], [1, 1.08]);
  const heroClockY = useTransform(heroScroll, [0, 1], [0, 36]);

  const { scrollYProgress: motionStageScroll } = useScroll({
    target: motionStageRef,
    offset: ["start end", "end start"],
  });
  const trackLeftX = useTransform(motionStageScroll, [0, 1], [-36, 48]);
  const trackRightX = useTransform(motionStageScroll, [0, 1], [48, -42]);

  const { rowA, rowB } = useMemo(() => {
    const filtered =
      marqueeTab === "all"
        ? MARQUEE_DISHES
        : MARQUEE_DISHES.filter((d) => d.group === marqueeTab);
    const pool = filtered.length > 0 ? filtered : MARQUEE_DISHES;
    // Repeat items seamlessly to fill desktop viewports while showcasing strictly these 5 dishes
    const filled =
      pool.length >= 6
        ? pool
        : [...pool, ...pool, ...(pool.length < 3 ? pool : [])].slice(0, 6);
    const rotated = [
      ...filled.slice(Math.floor(filled.length / 2)),
      ...filled.slice(0, Math.floor(filled.length / 2)),
    ];
    return {
      rowA: [...filled, ...filled],
      rowB: [...rotated, ...rotated],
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
    island.end("landing-sample-audio");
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

  const handleToggleSample = async () => {
    if (isPlayingSample) {
      stopSample();
      return;
    }
    setIsPlayingSample(true);
    island.show({
      id: "landing-sample-audio",
      kind: "audio-playing",
      data: {
        title: copy.demoTitle,
        subtitle: "Hands-free audio cue",
        paused: false,
        onPlayToggle: () => stopSample(),
      },
    });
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

  const handleToggleDemoPlayer = () => {
    setPlayerPlaying((prev) => {
      const next = !prev;
      if (next) {
        island.show({
          id: "landing-sample-audio",
          kind: "audio-playing",
          data: {
            title: copy.demoTitle,
            subtitle: PLAYER_CUE_LINES[playerCueIndex]?.step ?? "Step 01",
            paused: false,
            onPlayToggle: () => setPlayerPlaying(false),
          },
        });
      } else {
        island.end("landing-sample-audio");
      }
      return next;
    });
  };

  const currentCue = PLAYER_CUE_LINES[playerCueIndex]!;

  return (
    <div
      id="top"
      data-testid="landing-root"
      className="min-h-screen w-full overflow-x-clip bg-[var(--canvas)] text-[var(--ink)]"
    >
      {/* Floating Liquid Crystal Navigation Bar */}
      <header className="sticky top-0 z-40 px-4 pt-4 sm:px-6">
        <div className="rv-liquid-glass relative mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-4 rounded-full px-4 sm:px-6">
          <div className="flex items-center gap-4">
            <Link
              href="#top"
              className="inline-flex items-center gap-2 text-lg font-extrabold tracking-[-0.04em] text-[var(--ink)]"
            >
              <span className="rv-brand-icon">
                <BrandMarkSvg />
              </span>
              <span>{BRAND_NAME}</span>
            </Link>

            <nav aria-label="Main navigation" className="hidden items-center gap-3.5 lg:flex">
              <Link
                href={ROUTES.feed}
                className="text-[13px] font-semibold text-[var(--ink)]/80 transition-colors hover:text-[var(--ink)]"
              >
                Feed
              </Link>
              <Link
                href={ROUTES.explore}
                className="text-[13px] font-semibold text-[var(--ink)]/80 transition-colors hover:text-[var(--ink)]"
              >
                Explore
              </Link>
              <Link
                href={ROUTES.trending}
                className="text-[13px] font-semibold text-[var(--ink)]/80 transition-colors hover:text-[var(--ink)]"
              >
                Trending
              </Link>
              <Link
                href={ROUTES.studioNewRecipe}
                className="text-[13px] font-semibold text-[var(--ink)]/80 transition-colors hover:text-[var(--ink)]"
              >
                Upload
              </Link>
              <Link
                href={ROUTES.dawat}
                className="text-[13px] font-semibold text-[var(--ink)]/80 transition-colors hover:text-[var(--ink)]"
              >
                Dawat
              </Link>
            </nav>
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              href={ROUTES.login}
              className="rv-liquid-pill hidden sm:inline-flex min-h-[40px] items-center gap-2 rounded-full px-4 text-sm font-bold text-[var(--ink)]"
            >
              <GoogleMarkSvg />
              <span>Sign in</span>
            </Link>

            <Link
              href={ROUTES.feed}
              className="hidden sm:inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[var(--accent)] px-4 text-sm font-extrabold text-[#0B0B0C] shadow-[0_6px_18px_rgba(242,112,92,0.28)] transition-transform duration-150 hover:scale-[1.03] active:scale-[0.97]"
            >
              <Play aria-hidden="true" className="h-3.5 w-3.5 fill-current" />
              <span>{copy.listen}</span>
            </Link>

            <div className="flex items-center pl-1">
              <LightSwitchCord variant="inline" />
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
          <div className="rv-liquid-glass mx-auto mt-2 max-w-[1200px] rounded-3xl p-4 lg:hidden">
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
              <LightSwitchCord variant="inline" testId="mobile-light-switch" />
            </div>
          </div>
        ) : null}
      </header>

      <main id="main-content">
        {/* 1. NIKE-AIR EDITORIAL HERO: Background Word + Mid 3D Clock + Pushed-Down Bottom Headline */}
        <section
          ref={heroRef}
          className="relative mx-auto flex min-h-[calc(100svh-84px)] max-w-[1200px] flex-col items-center justify-between overflow-hidden px-6 pb-10 pt-8 text-center sm:pb-12 sm:pt-12"
        >
          {/* Giant Background Display Typography behind the 3D Clock */}
          <motion.div
            aria-hidden="true"
            style={reducedMotion ? undefined : { y: bgWordY, scale: bgWordScale }}
            className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-[58%] select-none text-center"
          >
            <div className="text-[clamp(4.4rem,16vw,13.5rem)] font-black uppercase leading-[0.84] tracking-[-0.06em] text-[var(--ink)] opacity-[0.09]">
              COOK
              <br />
              BY EAR
            </div>
          </motion.div>

          {/* Subtle Top Air Gap matching Nike composition */}
          <div className="h-4 sm:h-6" aria-hidden="true" />

          {/* Centered Sculpted Matte-Black 3D Wall Clock */}
          <motion.div
            style={reducedMotion ? undefined : { y: heroClockY }}
            initial={reducedMotion ? false : { opacity: 0, scale: 0.92 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.65, ease: EASE_OUT }}
            className="relative z-10 flex flex-col items-center"
          >
            <MinimalHeroClock />
          </motion.div>

          {/* Pushed-Down Lower-Center Hero Title + Mobile Quick CTA + Scroll Indicator */}
          <motion.div
            initial={reducedMotion ? false : { opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.14, ease: EASE_OUT }}
            className="relative z-10 mt-auto flex flex-col items-center gap-4 pt-6"
          >
            <h1 className="text-[clamp(2.8rem,6.5vw,5.25rem)] font-extrabold leading-[0.96] tracking-[-0.045em] text-[var(--ink)]">
              Cook by <span className="rv-hl-tomato">ear.</span>
            </h1>
            <Link
              href={ROUTES.feed}
              onTouchStart={() => prefetchNavTarget(queryClient, ROUTES.feed)}
              className="inline-flex min-h-[46px] items-center gap-2 rounded-full bg-[var(--accent)] px-6 text-sm font-extrabold text-[#0B0B0C] shadow-[0_8px_22px_rgba(242,112,92,0.32)] sm:hidden"
            >
              <Play aria-hidden="true" className="h-3.5 w-3.5 fill-current" />
              <span>{copy.listen}</span>
            </Link>
            <a
              href="#motion-showcase"
              aria-label="Scroll to explore dishes and motion showcase"
              className="rv-liquid-pill hidden sm:inline-flex h-9 w-6 items-start justify-center rounded-full pt-1.5"
            >
              <span className="h-2 w-1 rounded-full bg-[var(--ink)]" />
            </a>
          </motion.div>
        </section>

        {/* 2. SCROLL-DRIVEN CULINARY MOTION SHOWCASE (Desktop Parallax + Mobile Snap-X Swipe) */}
        <section
          id="motion-showcase"
          ref={motionStageRef}
          className="w-full overflow-hidden py-20 sm:py-32"
        >
          <div className="mx-auto max-w-[1200px] px-5 text-center sm:px-6">
            <h2 className="text-[clamp(2.1rem,4.5vw,3.6rem)] font-extrabold leading-[1.04] tracking-[-0.04em] text-[var(--ink)]">
              Every stage, timed by <span className="rv-hl-tomato">sound.</span>
            </h2>
          </div>

          {/* Mobile Horizontal Swipeable Showcase (< 768px) */}
          <div className="rv-scrollbar-hide mt-10 flex snap-x snap-mandatory gap-4 overflow-x-auto px-5 pb-2 md:hidden">
            {SCROLL_STAGE_PLATES.map((stage) => (
              <div
                key={`mob-${stage.id}`}
                className="rv-liquid-glass w-[78vw] max-w-[310px] shrink-0 snap-center rounded-[28px] p-3.5"
              >
                <div className="relative aspect-[4/3] overflow-hidden rounded-[20px] bg-white ring-1 ring-black/[0.05]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={stage.image}
                    alt={stage.label}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover object-center"
                  />
                  <span className="rv-liquid-pill absolute bottom-2.5 right-2.5 rounded-full px-3 py-1 text-xs font-extrabold tabular-nums text-[var(--ink)]">
                    {stage.duration}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 px-1 pt-3">
                  <span className="truncate text-sm font-extrabold tracking-[-0.015em] text-[var(--ink)]">
                    {stage.label}
                  </span>
                  <span className="truncate text-xs font-semibold text-[var(--ink-muted)]">
                    {stage.cue}
                  </span>
                </div>
              </div>
            ))}
          </div>

          {/* Desktop Scroll-Linked Opposing Parallax Rows (>= 768px) */}
          <div className="mt-12 hidden space-y-6 md:block">
            {/* Scroll Row 1 */}
            <motion.div
              style={reducedMotion ? undefined : { x: trackLeftX }}
              className="flex justify-center gap-6 px-6"
            >
              {SCROLL_STAGE_PLATES.slice(0, 3).map((stage) => (
                <div
                  key={stage.id}
                  className="rv-liquid-glass w-[280px] shrink-0 rounded-[28px] p-3.5 sm:w-[360px]"
                >
                  <div className="relative aspect-[4/3] overflow-hidden rounded-[20px] bg-white ring-1 ring-black/[0.05]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={stage.image}
                      alt={stage.label}
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-cover object-center"
                    />
                    <span className="rv-liquid-pill absolute bottom-2.5 right-2.5 rounded-full px-3 py-1 text-xs font-extrabold tabular-nums text-[var(--ink)]">
                      {stage.duration}
                    </span>
                  </div>
                  <div className="flex items-center justify-between px-1 pt-3">
                    <span className="text-sm font-extrabold tracking-[-0.015em] text-[var(--ink)]">
                      {stage.label}
                    </span>
                    <span className="text-xs font-semibold text-[var(--ink-muted)]">
                      {stage.cue}
                    </span>
                  </div>
                </div>
              ))}
            </motion.div>

            {/* Scroll Row 2 */}
            <motion.div
              style={reducedMotion ? undefined : { x: trackRightX }}
              className="flex items-center justify-center gap-6 px-6"
            >
              {SCROLL_STAGE_PLATES.slice(1, 4).map((stage) => (
                <div
                  key={`b-${stage.id}`}
                  className="rv-liquid-glass w-[280px] shrink-0 rounded-[28px] p-3.5 sm:w-[360px]"
                >
                  <div className="relative aspect-[4/3] overflow-hidden rounded-[20px] bg-white ring-1 ring-black/[0.05]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={stage.image}
                      alt={stage.label}
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-cover object-center"
                    />
                    <span className="rv-liquid-pill absolute bottom-2.5 left-2.5 rounded-full px-3 py-1 text-xs font-extrabold text-[var(--ink)]">
                      {stage.label}
                    </span>
                  </div>
                </div>
              ))}
            </motion.div>
          </div>
        </section>

        {/* 2B. VIDEO-STYLE LIQUID CRYSTAL MOTION REELS (Interactive Sound & Step Clips) */}
        <section
          id="kitchen-reels"
          className="mx-auto max-w-[1200px] px-5 py-20 sm:px-6 sm:py-32"
        >
          <div className="flex flex-wrap items-end justify-between gap-4">
            <h2 className="text-[clamp(2.1rem,4.5vw,3.5rem)] font-extrabold leading-[1.04] tracking-[-0.04em] text-[var(--ink)]">
              Watch &amp; listen in <span className="rv-hl-tomato">motion.</span>
            </h2>
            <Link
              href={ROUTES.trending}
              onPointerEnter={() => prefetchNavTarget(queryClient, ROUTES.trending)}
              className="rv-liquid-pill inline-flex min-h-[42px] items-center gap-2 rounded-full px-5 text-sm font-extrabold text-[var(--ink)]"
            >
              <Film aria-hidden="true" className="h-4 w-4 text-[var(--accent-text)]" />
              <span>Trending now</span>
            </Link>
          </div>

          <div
            data-testid="landing-motion-reels"
            className="rv-scrollbar-hide -mx-5 mt-10 flex snap-x snap-mandatory gap-5 overflow-x-auto px-5 pb-3 md:mx-0 md:grid md:grid-cols-2 md:overflow-visible md:px-0 lg:grid-cols-4"
          >
            {MOTION_REELS.map((reel) => {
              const warmReel = () => {
                router.prefetch(`/r/${reel.slug}`);
                prefetchRecipeDetail(queryClient, reel.slug, reel.image);
              };
              return (
                <article
                  key={reel.id}
                  onPointerEnter={warmReel}
                  onTouchStart={warmReel}
                  className="rv-liquid-glass group relative w-[76vw] max-w-[300px] shrink-0 snap-center overflow-hidden rounded-[30px] p-2.5 transition-transform duration-200 hover:-translate-y-1 md:w-auto md:max-w-none"
                >
                  <Link href={`/r/${reel.slug}`} className="relative block aspect-[4/5] overflow-hidden rounded-[22px] bg-white">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={reel.image}
                      alt={reel.title}
                      loading="lazy"
                      decoding="async"
                      className="rv-reel-media h-full w-full object-cover object-center"
                    />
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent"
                    />

                    {/* Top Liquid Crystal Clip Telemetry Pill */}
                    <div className="rv-liquid-pill absolute left-2.5 right-2.5 top-2.5 flex items-center justify-between rounded-full px-3 py-1.5 text-[11px] font-extrabold text-[var(--ink)]">
                      <span className="inline-flex items-center gap-1.5">
                        <Volume2 aria-hidden="true" className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                        <span>Audio clip</span>
                      </span>
                      <span className="tabular-nums">{reel.duration}</span>
                    </div>

                    {/* Bottom Frosted Reel HUD */}
                    <div className="rv-liquid-glass absolute bottom-2.5 left-2.5 right-2.5 rounded-[18px] p-3 text-left">
                      <div className="truncate text-sm font-extrabold tracking-[-0.015em] text-[var(--ink)]">
                        {reel.title}
                      </div>
                      <div className="mt-0.5 flex items-center justify-between gap-2 text-xs font-semibold text-[var(--ink-muted)]">
                        <span className="truncate">{reel.cue}</span>
                        <ArrowRight aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-[var(--ink)]" />
                      </div>
                    </div>
                  </Link>
                </article>
              );
            })}
          </div>
        </section>

        {/* 3. APPLE BOOKS DUAL-ROW ANIMATED DISH MARQUEE (5 White-Studio Global Dishes) */}
        <section className="w-full bg-[var(--surface)] py-24 sm:py-32">
          <div className="mx-auto max-w-[1200px] px-5 text-center sm:px-6">
            <h2 className="text-[clamp(2.2rem,4.5vw,3.6rem)] font-extrabold leading-[1.04] tracking-[-0.04em] text-[var(--ink)]">
              Dishes worth getting <span className="rv-hl-tomato">lost</span> in.
            </h2>

            {/* Liquid Crystal Segmented Category Switcher */}
            <div className="rv-liquid-glass rv-scrollbar-hide mt-8 inline-flex max-w-full items-center gap-1.5 overflow-x-auto whitespace-nowrap rounded-full p-1.5">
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

          <div className="mx-auto mt-6 flex max-w-[1200px] justify-end px-6">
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

        {/* 4. RELOCATED INTERACTIVE VOICE LINE + BASIL SPLIT PLAYER */}
        <section className="mx-auto max-w-[1200px] px-6 py-24 sm:py-32">
          {/* Interactive Voice Wave moved below the hero */}
          <div className="mx-auto mb-16 max-w-[780px] text-center">
            <h2 className="text-[clamp(2rem,4vw,3.2rem)] font-extrabold leading-[1.04] tracking-[-0.04em] text-[var(--ink)]">
              Hear the <span className="rv-hl-tomato">voice line.</span>
            </h2>
            <div className="rv-liquid-glass mt-8 rounded-[32px] p-4 sm:p-6">
              <button
                type="button"
                data-testid="landing-hear-recipe"
                onClick={() => void handleToggleSample()}
                aria-pressed={isPlayingSample}
                aria-label={isPlayingSample ? "Stop sound sample" : "Play sound sample"}
                className="w-full cursor-pointer rounded-2xl py-2 focus-visible:outline-[3px] focus-visible:outline-[var(--ink)]"
              >
                <VoiceLineCanvas
                  audioBinsRef={audioBinsRef}
                  audioActive={isPlayingSample}
                  audioLevel={sampleLevel}
                  height={112}
                />
              </button>
            </div>
          </div>

          {/* Basil Split Voice-Player Card */}
          <div className="grid items-center gap-10 rounded-[36px] bg-[var(--basil)] p-7 sm:p-12 lg:grid-cols-2 lg:gap-14">
            <div className="mx-auto w-full max-w-[420px] -rotate-1 rounded-[28px] bg-[#111113] p-6 text-white shadow-[0_26px_64px_rgba(11,11,12,0.22)]">
              <div className="flex items-center gap-3.5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/images/recipes/truffle-tagliatelle.jpg"
                  alt="Truffle Mushroom Tagliatelle"
                  className="h-14 w-14 shrink-0 rounded-2xl bg-white object-cover"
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

              <div className="mt-4 min-h-[76px] rounded-2xl bg-white/[0.05] p-3.5">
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
                  onClick={handleToggleDemoPlayer}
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

            <div className="space-y-6">
              <h2 className="text-[clamp(2.1rem,4.2vw,3.4rem)] font-extrabold leading-[1.04] tracking-[-0.035em] text-[var(--ink)]">
                <span className="rv-mark-butter">Two ways</span> to follow along.
              </h2>
              <div className="flex flex-wrap gap-3">
                <span className="rv-liquid-pill inline-flex min-h-[44px] items-center gap-2 rounded-full px-5 text-sm font-extrabold text-[var(--ink)]">
                  <Headphones className="h-4 w-4 text-[var(--accent-text)]" />
                  <span>{copy.modeLabels[0]}</span>
                </span>
                <span className="rv-liquid-pill inline-flex min-h-[44px] items-center gap-2 rounded-full px-5 text-sm font-extrabold text-[var(--ink)]">
                  <BookOpen className="h-4 w-4 text-[var(--basil-text)]" />
                  <span>{copy.modeLabels[1]}</span>
                </span>
              </div>
              <div>
                <Link
                  href={ROUTES.studioNewRecipe}
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-full bg-[#0B0B0C] px-6 text-sm font-extrabold text-white transition-transform hover:scale-[1.02]"
                >
                  <Mic className="h-4 w-4" />
                  <span>{copy.share}</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* 4B. 3-STEP LIQUID CRYSTAL EDITORIAL STORY CARDS ("From fridge to plated.") */}
        <section className="mx-auto max-w-[1200px] px-5 py-20 sm:px-6 sm:py-32">
          <h2 className="text-center text-[clamp(2.1rem,4.5vw,3.5rem)] font-extrabold leading-[1.04] tracking-[-0.04em] text-[var(--ink)]">
            From fridge to <span className="rv-hl-tomato">plated.</span>
          </h2>

          <div
            data-testid="landing-editorial-stories"
            className="mt-12 space-y-8"
          >
            {EDITORIAL_STORIES.map((story, idx) => {
              const StoryIcon = story.icon;
              return (
                <article
                  key={story.step}
                  onPointerEnter={() => prefetchNavTarget(queryClient, story.href)}
                  onTouchStart={() => prefetchNavTarget(queryClient, story.href)}
                  className="rv-liquid-glass grid items-center gap-8 rounded-[34px] p-5 sm:p-8 lg:grid-cols-2 lg:gap-12 lg:p-10"
                >
                  <div className={idx % 2 === 1 ? "lg:order-2" : undefined}>
                    <div className="relative aspect-[16/10] overflow-hidden rounded-[24px] bg-white ring-1 ring-black/[0.06]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={story.image}
                        alt={story.highlight}
                        loading="lazy"
                        decoding="async"
                        className="rv-reel-media h-full w-full object-cover object-center"
                      />
                      <span className="rv-liquid-pill absolute left-3.5 top-3.5 inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-extrabold text-[var(--ink)]">
                        <StoryIcon aria-hidden="true" className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                        <span>{story.badge}</span>
                      </span>
                    </div>
                  </div>

                  <div className="space-y-4">
                    <span className="text-xs font-extrabold uppercase tracking-[0.09em] text-[var(--ink-muted)]">
                      {story.step}
                    </span>
                    <h3 className="text-[clamp(1.8rem,3.4vw,2.7rem)] font-extrabold leading-[1.06] tracking-[-0.035em] text-[var(--ink)]">
                      {story.titleBefore}
                      <span className="rv-hl-tomato">{story.highlight}</span>
                    </h3>
                    <p className="max-w-[46ch] text-base font-medium leading-relaxed text-[var(--ink-muted)]">
                      {story.body}
                    </p>
                    <div className="pt-1">
                      <Link
                        href={story.href}
                        className="inline-flex min-h-[46px] items-center gap-2 rounded-full bg-[var(--accent)] px-6 text-sm font-extrabold text-[#0B0B0C] shadow-[0_6px_18px_rgba(242,112,92,0.28)] transition-transform duration-150 hover:scale-[1.02] hover:bg-[var(--accent-press)]"
                      >
                        <span>{story.cta}</span>
                        <ArrowRight aria-hidden="true" className="h-4 w-4" />
                      </Link>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* 5. 6-CARD LIQUID CRYSTAL BENTO GRID ("Made for messy hands.") */}
        <section className="w-full bg-[var(--surface)] px-5 py-24 sm:px-6 sm:py-32">
          <div className="mx-auto max-w-[1200px]">
            <h2 className="text-center text-[clamp(2.1rem,4.2vw,3.4rem)] font-extrabold tracking-[-0.035em] text-[var(--ink)]">
              Made for <span className="rv-mark-butter">messy hands.</span>
            </h2>

            <div className="mt-12 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {copy.items.map(([title, body, iconKind], idx) => (
                <article
                  key={title ?? idx}
                  className="rv-liquid-glass rounded-[30px] p-7 transition-transform duration-200 hover:-translate-y-1"
                >
                  <span
                    className={`inline-flex h-12 w-12 items-center justify-center rounded-2xl ${
                      FEATURE_TONES[idx % FEATURE_TONES.length]
                    }`}
                  >
                    <FeatureIcon kind={iconKind ?? "hand"} />
                  </span>
                  <h3 className="mt-5 text-xl font-extrabold tracking-[-0.025em] text-[var(--ink)]">
                    {title}
                  </h3>
                  <p className="mt-2 text-sm font-semibold leading-relaxed text-[var(--ink-muted)]">
                    {body}
                  </p>
                </article>
              ))}
            </div>

            {/* 5B. LIQUID CRYSTAL HIGHLIGHTS STRIP */}
            <div className="mt-12 grid grid-cols-2 gap-4 lg:grid-cols-4">
              {HIGHLIGHT_PILLS.map((pill) => (
                <div
                  key={pill.label}
                  className="rv-liquid-pill flex flex-col justify-center rounded-2xl px-4 py-3.5 text-center"
                >
                  <span className="text-sm font-extrabold text-[var(--ink)]">{pill.label}</span>
                  <span className="mt-0.5 text-xs font-semibold text-[var(--ink-muted)]">
                    {pill.detail}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 6. DARK CLOSING CTA BAND */}
        <section className="w-full bg-[#0B0B0C] px-6 py-24 text-center text-white sm:py-32">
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
      <footer className="border-t border-[var(--border)] bg-[var(--surface)] px-6 py-16 text-sm text-[var(--ink)]">
        <div className="mx-auto grid max-w-[1200px] grid-cols-1 gap-10 sm:grid-cols-2 lg:grid-cols-[1.8fr_1fr_1fr_1fr]">
          <div className="space-y-3">
            <a
              href="#top"
              className="inline-flex items-center gap-2.5 text-xl font-extrabold tracking-[-0.04em]"
            >
              <span className="rv-brand-icon">
                <BrandMarkSvg />
              </span>
              <span>{BRAND_NAME}</span>
            </a>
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

        <div className="mx-auto mt-10 flex max-w-[1200px] flex-wrap items-center justify-between gap-4 border-t border-[var(--border)] pt-6 text-xs font-bold text-[var(--ink-muted)]">
          <span>{`© ${BRAND_NAME}`}</span>
          <a href="#top" className="hover:text-[var(--ink)]">
            {copy.back}
          </a>
        </div>
      </footer>
    </div>
  );
}
