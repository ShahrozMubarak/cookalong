"use client";

import Link from "next/link";
import {
  ArrowDown,
  ArrowRight,
  BookOpen,
  Flame,
  Gauge,
  Hand,
  Headphones,
  ListChecks,
  Menu,
  Mic,
  PenLine,
  Play,
  Sparkles,
  Square,
  Type,
  Upload,
  X,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import "lenis/dist/lenis.css";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import { BRAND_NAME, copy as appCopy, ROUTES } from "@cookalong/config";
import { LightSwitchCord } from "@/components/LightSwitchCord";
import { unlockSharedAudio } from "@/lib/audio";
import { getLandingAudio } from "../assets";
import { VoiceLineCanvas } from "../VoiceLineCanvas";
import { chapters, copy, featuredDishes, motion } from "./config";
import { desktopQuery } from "./scene/responsive";
import { reducedMotion } from "./utils/reducedMotion";
import { clamp01 } from "./utils/lerp";
import { scrollTimeline } from "./scene/scrollTimeline";
import { debugPanel } from "./scene/debug";
import { createScene } from "./scene/createScene";
import "./styles/stage1.css";

function BrandPotSvg() {
  return (
    <svg
      className="icon"
      viewBox="0 0 32 32"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M4 17h24l-1.5 8a4 4 0 0 1-4 3H9.5a4 4 0 0 1-4-3Z" fill="currentColor" stroke="none" />
      <path d="M2 17.5h28M6 13.7h20M10 9V6m6 3V2m6 7V5" />
    </svg>
  );
}

function GoogleMarkSvg() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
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

function renderChapterTitle(index: number, fallbackTitle: string): ReactNode {
  switch (index) {
    case 0:
      return (
        <>
          <span className="hero-line">Cook it</span>{" "}
          <span>
            by <span className="hl-tomato">ear.</span>
          </span>
        </>
      );
    case 1:
      return (
        <>
          Lift the <span className="hl-basil">lid</span> on any{" "}
          <span className="hl-tomato">recipe.</span>
        </>
      );
    case 2:
      return (
        <>
          Every dish, <span className="hl-butter-mark">one voice</span> at a time.
        </>
      );
    case 3:
      return (
        <>
          Steam becomes <span className="hl-tomato">sound.</span>
        </>
      );
    case 4:
      return (
        <>
          Read it. <span className="hl-tomato">Hear it.</span>{" "}
          <span className="hl-basil">Cook it.</span>
        </>
      );
    default:
      return fallbackTitle;
  }
}

function FeatureIcon({ kind }: { kind: string }) {
  const props = { size: 24, strokeWidth: 2.2, "aria-hidden": true as const };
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

const WAVE_BARS = [
  5, 9, 17, 12, 23, 34, 18, 12, 26, 40, 30, 16, 22, 33, 18, 9, 16, 24, 13, 8, 4,
];

export default function LandingStage1() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);

  // Interactive VoiceLineCanvas audio preview (preserved from original Cookalong landing)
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
      if (!syntheticTimerRef.current) {
        syntheticTimerRef.current = setInterval(() => {
          setSampleLevel(0.42 + Math.random() * 0.35);
        }, 180);
      }
    }
  };

  useEffect(() => {
    if (!canvasRef.current) return;
    const root = document.documentElement;
    root.style.setProperty("--scene-height", `${motion.desktopHeight}vh`);
    root.style.setProperty("--mobile-scene-height", `${motion.mobileHeight}vh`);
    document.title = BRAND_NAME;

    const header = document.querySelector(".rv-stage1 .rv-header") as HTMLElement | null;
    const menu = document.querySelector(".rv-stage1 #mobile-menu") as HTMLElement | null;
    const toggle = document.querySelector(".rv-stage1 .menu-toggle") as HTMLElement | null;
    const canvas = canvasRef.current;
    const fallback = document.querySelector(".rv-stage1 .fallback-art") as HTMLElement | null;
    const panels = [...document.querySelectorAll(".rv-stage1 .chapter")];
    const links = [...document.querySelectorAll(".rv-stage1 .chapter-nav a")];
    const next = document.querySelector(".rv-stage1 .next") as HTMLAnchorElement | null;
    const count = document.querySelector(".rv-stage1 .count");
    let timeline: ReturnType<typeof scrollTimeline> | null = null;
    let scene: ReturnType<typeof createScene> | null = null;
    let lenis: InstanceType<typeof Lenis> | null = null;
    let active = -1;
    const scrollTick = (t: number) => lenis?.raf(t * 1000);
    const debug = debugPanel(jump);

    function mark(p: number, i: number) {
      debug?.update(p, i);
      if (active === i) return;
      active = i;
      if (count) {
        count.textContent = `${String(i + 1).padStart(2, "0")} / ${String(chapters.length).padStart(2, "0")}`;
      }
      links.forEach((a, n) => {
        if (i === n) a.setAttribute("aria-current", "step");
        else a.removeAttribute("aria-current");
      });
      if (next) next.href = i < chapters.length - 1 ? `#chapter-${i + 2}` : "#voice-demo";
    }

    function scrollToY(y: number, immediate = false) {
      if (lenis) lenis.scrollTo(y, { immediate, force: true });
      else window.scrollTo({ top: y, behavior: "instant" });
    }

    function jump(value: number, immediate = true) {
      const p = clamp01(value);
      if (timeline) {
        const tr = timeline.trigger;
        scrollToY(tr.start! + p * (tr.end! - tr.start!), immediate);
        if (immediate) {
          ScrollTrigger.update();
          tr.getTween()?.progress(1);
          tr.animation?.progress(p);
        }
      } else {
        const i = chapters.findLastIndex((ch) => p >= ch.start);
        const el = panels[i];
        if (el) {
          const rect = el.getBoundingClientRect();
          scrollToY(rect.top + scrollY - (header?.offsetHeight ?? 0), true);
        }
      }
    }

    function closeMenu() {
      if (menu) menu.hidden = true;
      setMenuOpen(false);
      header?.classList.remove("open");
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !menu?.hidden) {
        closeMenu();
        toggle?.focus();
      }
    };

    function syncNav() {
      header?.classList.toggle("solid", scrollY > motion.solidNavAt);
      if (reducedMotion.matches) {
        const i = Math.max(
          0,
          panels.findLastIndex(
            (el) => el.getBoundingClientRect().top <= innerHeight * 0.6,
          ),
        );
        mark(chapters[i]!.start, i);
      }
    }

    function syncHash(hash: string, immediate = false) {
      if (!hash || hash === "#") {
        scrollToY(0, immediate);
        return;
      }
      const target = document.getElementById(hash.slice(1));
      if (!target) return;
      const i = panels.indexOf(target as HTMLElement);
      if (i >= 0) {
        jump(
          chapters[i]!.start + (i && timeline ? motion.fade / 2 + 0.001 : 0),
          immediate,
        );
      } else {
        scrollToY(
          target.id === "top"
            ? 0
            : target.getBoundingClientRect().top + scrollY - (header?.offsetHeight ?? 0),
          true,
        );
      }
      if (!immediate && ["main", "voice-demo", "featured", "listen", "share", "features"].includes(target.id)) {
        target.setAttribute("tabindex", "-1");
        target.focus({ preventScroll: true });
      }
    }

    const handleAnchorClick = (e: MouseEvent) => {
      const a = (e.target as HTMLElement).closest('a[href^="#"]');
      if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const hash = a.getAttribute("href");
      if (!hash) return;
      closeMenu();
      if (hash === "#") {
        e.preventDefault();
        return;
      }
      e.preventDefault();
      if (location.hash !== hash) history.pushState(null, "", hash);
      syncHash(hash);
    };

    const handlePopState = () => syncHash(location.hash, true);

    document.addEventListener("keydown", handleKeyDown);
    window.addEventListener("scroll", syncNav, { passive: true });
    document.addEventListener("click", handleAnchorClick);
    window.addEventListener("popstate", handlePopState);

    function rebuild() {
      const old = timeline?.trigger;
      const restore =
        old && scrollY >= old.start! && scrollY <= old.end! ? old!.progress : null;
      timeline?.destroy();
      timeline = null;
      gsap.ticker.remove(scrollTick);
      lenis?.destroy();
      lenis = null;
      closeMenu();
      const mobile = !desktopQuery?.matches;
      const stacked = reducedMotion.matches;
      root.classList.toggle("stacked", stacked);
      scene?.pose(mobile, stacked);
      if (!stacked) {
        lenis = new Lenis();
        lenis.on("scroll", ScrollTrigger.update);
        gsap.ticker.add(scrollTick);
        timeline = scrollTimeline(scene, mobile, mark);
        ScrollTrigger.refresh();
        if (restore !== null) jump(restore);
      }
      syncNav();
    }

    function unavailable() {
      scene?.dispose();
      scene = null;
      canvas.hidden = true;
      if (fallback) fallback.hidden = false;
      rebuild();
    }

    desktopQuery?.addEventListener("change", rebuild);
    reducedMotion.addEventListener("change", rebuild);
    gsap.ticker.lagSmoothing(0);

    async function init() {
      await document.fonts.ready;
      try {
        scene = createScene(canvas, unavailable);
        rebuild();
      } catch {
        unavailable();
      }
      if (location.hash) syncHash(location.hash, true);
    }

    root.classList.toggle("stacked", reducedMotion.matches);
    void init();

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("scroll", syncNav);
      document.removeEventListener("click", handleAnchorClick);
      window.removeEventListener("popstate", handlePopState);
      desktopQuery?.removeEventListener("change", rebuild);
      reducedMotion.removeEventListener("change", rebuild);
      timeline?.destroy();
      scene?.dispose();
      lenis?.destroy();
      gsap.ticker.remove(scrollTick);
      debug?.destroy();
      root.classList.remove("stacked");
    };
  }, []);

  const handleToggleMobileMenu = () => {
    const header = document.querySelector(".rv-stage1 .rv-header") as HTMLElement | null;
    const menu = document.querySelector(".rv-stage1 #mobile-menu") as HTMLElement | null;
    const nextOpen = !menuOpen;
    setMenuOpen(nextOpen);
    if (menu) menu.hidden = !nextOpen;
    header?.classList.toggle("open", nextOpen);
  };

  return (
    <div id="top" data-testid="landing-root" className="rv-stage1 min-h-screen w-full overflow-x-clip">
      <a href="#main" className="skip">
        Skip to content
      </a>

      <header className="rv-header">
        <div className="nav-inner">
          <a className="brand" href="#top" aria-label={`${BRAND_NAME} home`}>
            <span className="brand-icon">
              <BrandPotSvg />
            </span>
            <span>{BRAND_NAME}</span>
          </a>

          <nav className="rv-nav" aria-label="Main navigation">
            <a href="#voice-demo">{copy.how}</a>
            <Link href={ROUTES.explore}>{copy.explore}</Link>
            <Link href={ROUTES.trending}>{appCopy.landing.navTrending}</Link>
            <Link href={ROUTES.studio} prefetch={false}>{appCopy.landing.navStudio}</Link>
            <LightSwitchCord />
            <Link href={ROUTES.login} className="button google">
              <GoogleMarkSvg />
              <span>{copy.signInGoogle}</span>
            </Link>
            <Link href={ROUTES.explore} className="button tomato">
              <Play size={16} strokeWidth={2.4} fill="currentColor" aria-hidden="true" />
              <span>{copy.listen}</span>
            </Link>
          </nav>

          <div className="mobile-header-actions">
            <LightSwitchCord />
            <button
              type="button"
              className="menu-toggle"
              aria-label={menuOpen ? "Close menu" : "Open menu"}
              aria-expanded={menuOpen}
              aria-controls="mobile-menu"
              onClick={handleToggleMobileMenu}
            >
              {menuOpen ? (
                <X size={22} strokeWidth={2.2} aria-hidden="true" />
              ) : (
                <Menu size={22} strokeWidth={2.2} aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        <nav id="mobile-menu" aria-label="Mobile navigation" hidden>
          <a href="#voice-demo">{copy.how}</a>
          <Link href={ROUTES.explore} onClick={handleToggleMobileMenu}>
            {copy.explore}
          </Link>
          <Link href={ROUTES.trending} onClick={handleToggleMobileMenu}>
            {appCopy.landing.navTrending}
          </Link>
          <Link href={ROUTES.studio} prefetch={false} onClick={handleToggleMobileMenu}>
            {appCopy.landing.navStudio}
          </Link>
          <Link href={ROUTES.login} className="button google" onClick={handleToggleMobileMenu}>
            <GoogleMarkSvg />
            <span>{copy.signInGoogle}</span>
          </Link>
          <Link href={ROUTES.explore} className="button tomato" onClick={handleToggleMobileMenu}>
            <Play size={16} strokeWidth={2.4} fill="currentColor" aria-hidden="true" />
            <span>{copy.listen}</span>
          </Link>
        </nav>
      </header>

      <main id="main">
        {/* Stage 1 3D Talking Pot Scroll Story */}
        <div id="scene">
          <div className="stage">
            <div className="visual" aria-hidden="true">
              <canvas id="pot-canvas" ref={canvasRef} aria-hidden="true" />
              <div className="fallback-art" hidden />
            </div>

            <div className="chapter-wrap">
              {chapters.map((ch, i) => (
                <section
                  key={ch.name}
                  id={`chapter-${i + 1}`}
                  className="chapter"
                  aria-labelledby={`title-${i}`}
                >
                  {i === 0 ? (
                    <>
                      <span className="hero-kicker">
                        <Sparkles size={14} strokeWidth={2.2} aria-hidden="true" />
                        <span>Audio-first cooking for real kitchens</span>
                      </span>
                      <h1 id={`title-${i}`}>{renderChapterTitle(i, ch.title)}</h1>
                    </>
                  ) : (
                    <h2 id={`title-${i}`}>{renderChapterTitle(i, ch.title)}</h2>
                  )}
                  <p>{ch.text}</p>
                  {i === 0 ? (
                    <div className="actions">
                      <Link href={ROUTES.explore} className="button tomato">
                        <Play size={16} strokeWidth={2.4} fill="currentColor" aria-hidden="true" />
                        <span>{copy.listen}</span>
                      </Link>
                      <Link href={ROUTES.studioNewRecipe} prefetch={false} className="button">
                        <Mic size={16} strokeWidth={2.2} aria-hidden="true" />
                        <span>{copy.share}</span>
                      </Link>
                      <a href="#voice-demo" className="button secondary">
                        <Flame size={16} strokeWidth={2.2} aria-hidden="true" />
                        <span>{appCopy.landing.hearRecipe}</span>
                      </a>
                    </div>
                  ) : null}
                  {i === 4 ? (
                    <a href="#voice-demo" className="button tomato">
                      <span>{copy.see}</span>
                      <ArrowRight size={17} strokeWidth={2.3} aria-hidden="true" />
                    </a>
                  ) : null}
                </section>
              ))}
            </div>

            <div className="scene-tools">
              <a className="next" href="#chapter-2">
                <span className="next-icon" aria-hidden="true">
                  <ArrowDown size={15} strokeWidth={2.2} />
                </span>
                <span>{copy.scroll}</span>
              </a>
              <div className="chapter-nav" aria-label="Story chapters" role="navigation">
                <span className="count" aria-hidden="true">
                  01 / {String(chapters.length).padStart(2, "0")}
                </span>
                {chapters.map((x, i) => (
                  <a
                    key={x.name}
                    href={`#chapter-${i + 1}`}
                    aria-label={`Chapter ${i + 1}: ${x.name}`}
                  >
                    <i />
                  </a>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Preserved Original Cookalong Interactive Voice Animation in Stage 1 UI */}
        <section className="section voice-band" id="voice-demo" aria-labelledby="voice-demo-heading">
          <div className="voice-card">
            <div className="voice-card-header">
              <div>
                <h2 id="voice-demo-heading">
                  Hear a <span className="hl-tomato">real cook</span> talk you{" "}
                  <span className="hl-butter-mark">through it.</span>
                </h2>
                <p>
                  Move across the voice line or press play to hear how every recipe guides you hands-free in the kitchen.
                </p>
              </div>
              <button
                type="button"
                data-testid="landing-hear-recipe"
                aria-pressed={isPlayingSample}
                onClick={() => void handleToggleSample()}
                className={`button ${isPlayingSample ? "" : "tomato"}`}
              >
                {isPlayingSample ? (
                  <Square size={15} strokeWidth={2.4} fill="currentColor" aria-hidden="true" />
                ) : (
                  <Play size={16} strokeWidth={2.4} fill="currentColor" aria-hidden="true" />
                )}
                <span>
                  {isPlayingSample ? appCopy.landing.stopSample : appCopy.landing.hearRecipe}
                </span>
              </button>
            </div>

            <div className="voice-canvas-stage">
              <VoiceLineCanvas
                audioBinsRef={audioBinsRef}
                audioActive={isPlayingSample}
                audioLevel={sampleLevel}
                height={168}
              />
            </div>
          </div>
        </section>

        {/* Featured Real Dish Audio Cards */}
        <section className="section featured-band" id="featured" aria-labelledby="featured-heading">
          <div className="featured-header">
            <div>
              <h2 id="featured-heading">
                Fresh <span className="hl-tomato">voices</span> in the{" "}
                <span className="hl-basil">kitchen.</span>
              </h2>
              <p>{copy.featuredSub}</p>
            </div>
            <Link href={ROUTES.explore} className="button secondary">
              <span>Browse all recipes</span>
              <ArrowRight size={17} strokeWidth={2.2} aria-hidden="true" />
            </Link>
          </div>

          <div className="featured-grid">
            {featuredDishes.map((dish) => (
              <Link key={dish.slug} href={`/r/${dish.slug}`} className="featured-card">
                <div className="featured-thumb">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={dish.image} alt={dish.title} loading="lazy" decoding="async" />
                  <span className="featured-scrim" aria-hidden="true" />
                  <span className="featured-cuisine-pill" data-tone={dish.tone}>
                    {dish.cuisine}
                  </span>
                  <span className="featured-play-pill">
                    <Play size={12} strokeWidth={2.5} fill="currentColor" aria-hidden="true" />
                    <span>Voice</span>
                  </span>
                  <span className="featured-duration-pill">{`${dish.duration} · ${dish.steps}`}</span>
                </div>
                <div className="featured-body">
                  <h3>{dish.title}</h3>
                  <div className="featured-meta">
                    <span>{dish.cook}</span>
                    <span aria-hidden="true">·</span>
                    <span className="featured-rating">{`★ ${dish.rating}`}</span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* Listen or Read Mode Card with Real Dish Photography */}
        <section className="section modes" id="listen">
          <div className="mode-card">
            <div
              className="mock"
              role="img"
              aria-label="Recipe interface preview showing Lahori Chicken Karahi photo, voice waveform, and step guidance"
            >
              <div className="sample">
                <div className="sample-photo">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={copy.demoImage}
                    alt={copy.demoTitle}
                    loading="lazy"
                    decoding="async"
                  />
                  <span className="sample-photo-badge">Step 2 / 4 · Sizzle</span>
                </div>
                <b>{copy.demoTitle}</b>
                <div className="sample-sub">{copy.demoMeta}</div>
                <div className="audio-line">
                  <button
                    type="button"
                    aria-label={isPlayingSample ? appCopy.landing.stopSample : appCopy.landing.hearRecipe}
                    onClick={() => void handleToggleSample()}
                  >
                    {isPlayingSample ? (
                      <Square size={15} strokeWidth={2.5} fill="currentColor" aria-hidden="true" />
                    ) : (
                      <Play size={16} strokeWidth={2.5} fill="currentColor" aria-hidden="true" />
                    )}
                  </button>
                  <div className={`wave ${isPlayingSample ? "playing" : ""}`} aria-hidden="true">
                    {WAVE_BARS.map((n, idx) => (
                      <i key={idx} style={{ "--bar": `${n}px` } as CSSProperties} />
                    ))}
                  </div>
                </div>
                <div className="sample-caption">
                  &ldquo;Wait for the <span className="hl-butter-mark">steady crisp sizzle</span>{" "}
                  around the ginger before folding in the crushed tomatoes.&rdquo;
                </div>
              </div>
            </div>
            <div className="card-copy">
              <h2>
                <span className="hl-basil-mark">Two ways</span> to follow along.
              </h2>
              <p>{copy.modesBody}</p>
              <div className="mode-pills">
                <span className="mode-pill listen">
                  <Headphones size={16} strokeWidth={2.2} aria-hidden="true" />
                  <span>{copy.modeLabels[0]}</span>
                </span>
                <span className="mode-pill read">
                  <BookOpen size={16} strokeWidth={2.2} aria-hidden="true" />
                  <span>{copy.modeLabels[1]}</span>
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Share / Upload Steps */}
        <section className="section upload" id="share">
          <h2>
            Your recipe, in <span className="hl-tomato">your voice.</span>
          </h2>
          <ol className="steps">
            {copy.steps.map((s, i) => (
              <li key={s}>
                <span className="step-tile">
                  {i === 0 ? (
                    <PenLine size={34} strokeWidth={2.1} aria-hidden="true" />
                  ) : i === 1 ? (
                    <Mic size={34} strokeWidth={2.1} aria-hidden="true" />
                  ) : (
                    <Upload size={34} strokeWidth={2.1} aria-hidden="true" />
                  )}
                </span>
                <b>{`${i + 1}. ${s}`}</b>
              </li>
            ))}
          </ol>
          <Link href={ROUTES.studioNewRecipe} prefetch={false} className="button tomato">
            <Mic size={17} strokeWidth={2.2} aria-hidden="true" />
            <span>{copy.share}</span>
            <ArrowRight size={17} strokeWidth={2.2} aria-hidden="true" />
          </Link>
        </section>

        {/* Features Grid */}
        <section className="section features" id="features">
          <h2>
            Made for <span className="hl-butter-mark">messy hands</span>
          </h2>
          <div className="feature-grid">
            {copy.items.map(([a, b, k]) => (
              <div key={k} className="feature-item">
                <span className="feature-icon-chip" aria-hidden="true">
                  <FeatureIcon kind={k ?? "hand"} />
                </span>
                <h3>{a}</h3>
                <p>{b}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Dark Closing CTA Band */}
        <section className="closing">
          <h2>
            Your kitchen has <span className="hl-tomato">a voice.</span>
          </h2>
          <div className="closing-actions">
            <Link href={ROUTES.explore} className="button tomato">
              <Play size={16} strokeWidth={2.4} fill="currentColor" aria-hidden="true" />
              <span>{copy.listen}</span>
            </Link>
            <Link href={ROUTES.login} className="button light">
              <GoogleMarkSvg />
              <span>{copy.signInGoogle}</span>
            </Link>
          </div>
        </section>
      </main>

      <footer className="section">
        <div className="footer-main">
          <a className="brand" href="#top" aria-label={`${BRAND_NAME} home`}>
            <span className="brand-icon">
              <BrandPotSvg />
            </span>
            <span>{BRAND_NAME}</span>
          </a>

          <div>
            <h2>{copy.footer[0]}</h2>
            <a href="#voice-demo">{copy.how}</a>
            <Link href={ROUTES.explore}>{copy.explore}</Link>
            <Link href={ROUTES.trending}>{appCopy.landing.navTrending}</Link>
            <Link href={ROUTES.fridge}>{appCopy.nav.fridge}</Link>
          </div>

          <div>
            <h2>{copy.footer[1]}</h2>
            <Link href={ROUTES.studioNewRecipe} prefetch={false}>{copy.share}</Link>
            <Link href={ROUTES.studio} prefetch={false}>{appCopy.landing.navStudio}</Link>
            <Link href={ROUTES.dawat} prefetch={false}>Dawat planner</Link>
            <Link href={ROUTES.vaults} prefetch={false}>Family vaults</Link>
          </div>

          <div>
            <h2>{copy.footer[2]}</h2>
            <Link href={ROUTES.about}>{copy.about}</Link>
            <Link href={ROUTES.howItWorks}>How it works</Link>
            <Link href={ROUTES.privacy}>Privacy</Link>
            <Link href={ROUTES.terms}>Terms</Link>
          </div>
        </div>

        <div className="legal">
          <span>{`© ${BRAND_NAME}`}</span>
          <a href="#top">{copy.back}</a>
        </div>
      </footer>
    </div>
  );
}
