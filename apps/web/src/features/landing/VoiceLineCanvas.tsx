"use client";

import { useEffect, useRef, useState } from "react";
import { copy } from "@cookalong/config";
import { useReducedMotionPolicy } from "@/lib/motion";

export interface VoiceLineCanvasProps {
  audioBinsRef?: { current: Uint8Array | null };
  audioActive?: boolean;
  audioLevel?: number;
  dormant?: boolean;
  height?: number;
  className?: string;
  dataTestId?: string;
  onBarCountChange?: (count: number) => void;
}

const CENTER_ACCENT_COUNT = 7;
const POINTER_RADIUS_PX = 140;

export function getTargetBarCount(viewportWidth: number, halved = false): number {
  const base = viewportWidth >= 768 ? 96 : 48;
  return halved ? Math.max(24, Math.floor(base / 2)) : base;
}

export function VoiceLineCanvas({
  audioBinsRef,
  audioActive = false,
  audioLevel = 0,
  dormant = false,
  height = 176,
  className = "",
  dataTestId = "voice-line-canvas",
  onBarCountChange,
}: VoiceLineCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const reducedMotion = useReducedMotionPolicy();

  const [halved, setHalved] = useState(false);
  const [barCount, setBarCount] = useState(96);
  const [isOffScreen, setIsOffScreen] = useState(false);

  const audioActiveRef = useRef(audioActive);
  audioActiveRef.current = audioActive;
  const audioLevelRef = useRef(audioLevel);
  audioLevelRef.current = audioLevel;
  const dormantRef = useRef(dormant);
  dormantRef.current = dormant;
  const halvedRef = useRef(halved);
  halvedRef.current = halved;

  useEffect(() => {
    onBarCountChange?.(barCount);
  }, [barCount, onBarCountChange]);

  // Track viewport width to set responsive bar count (96 desktop / 48 mobile)
  useEffect(() => {
    if (typeof window === "undefined") return;
    const updateCount = () => {
      const next = getTargetBarCount(window.innerWidth, halvedRef.current);
      setBarCount(next);
    };
    updateCount();
    window.addEventListener("resize", updateCount, { passive: true });
    return () => window.removeEventListener("resize", updateCount);
  }, [halved]);

  // Pause animation cleanly when off-screen
  useEffect(() => {
    const el = wrapRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) {
          setIsOffScreen(!entry.isIntersecting);
        }
      },
      { threshold: 0.05 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let inkColor = "#0B0B0C";
    let accentColor = "#F2705C";
    const readColors = () => {
      const styles = getComputedStyle(document.documentElement);
      inkColor = styles.getPropertyValue("--ink").trim() || "#0B0B0C";
      accentColor = styles.getPropertyValue("--accent").trim() || "#F2705C";
    };
    readColors();

    const themeObserver = new MutationObserver(readColors);
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });

    let widthPx = wrap.clientWidth || 960;
    let dpr = 1;
    const syncCanvasSize = () => {
      widthPx = wrap.clientWidth || 960;
      const isMobile = typeof window !== "undefined" && window.innerWidth < 768;
      const maxDpr = isMobile ? 1.5 : 2;
      dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
      canvas.width = Math.max(1, Math.round(widthPx * dpr));
      canvas.height = Math.max(1, Math.round(height * dpr));
    };
    syncCanvasSize();

    const resizeObserver =
      typeof ResizeObserver !== "undefined" ? new ResizeObserver(syncCanvasSize) : null;
    resizeObserver?.observe(wrap);

    const drawStaticReduced = () => {
      const count = barCount;
      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, widthPx, height);

      const gap = widthPx / count;
      const barWidth = Math.max(2.5, Math.min(6, gap * 0.48));
      const midIndex = (count - 1) / 2;
      const accentRadius = Math.floor(CENTER_ACCENT_COUNT / 2);

      for (let i = 0; i < count; i++) {
        const norm = (i / Math.max(1, count - 1)) * 2 - 1;
        const centerBell = Math.exp(-norm * norm * 2.4);
        const ripple = 0.5 + 0.5 * Math.sin(i * 0.55);
        const barH = dormantRef.current
          ? 6
          : Math.max(8, height * (0.12 + 0.42 * centerBell * (0.55 + 0.45 * ripple)));
        const x = i * gap + (gap - barWidth) / 2;
        const y = (height - barH) / 2;
        const isCenterAccent = Math.abs(i - midIndex) <= accentRadius;
        ctx.fillStyle = isCenterAccent ? accentColor : inkColor;
        ctx.beginPath();
        if (typeof ctx.roundRect === "function") {
          ctx.roundRect(x, y, barWidth, barH, barWidth / 2);
        } else {
          ctx.rect(x, y, barWidth, barH);
        }
        ctx.fill();
      }
      ctx.restore();
    };

    if (reducedMotion) {
      drawStaticReduced();
      return () => {
        themeObserver.disconnect();
        resizeObserver?.disconnect();
      };
    }

    // Dynamic animated speech contour state
    const amps = new Float32Array(barCount);
    const vels = new Float32Array(barCount);
    let pointerX = -9999;
    let scrollBoost = 0;
    let lastScrollY = typeof window !== "undefined" ? window.scrollY : 0;

    // Speech-like syllable bursts (120-260ms intervals)
    let burstEnvelope = 0.25;
    let burstTarget = 0.65;
    let nextBurstAt = performance.now() + 160;
    let burstCenter = 0.5;

    let rafId = 0;
    let prevTime = performance.now();
    let slowFramesStart: number | null = null;

    const onPointerMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      if (e.clientY >= rect.top - 80 && e.clientY <= rect.bottom + 80) {
        pointerX = e.clientX - rect.left;
      } else {
        pointerX = -9999;
      }
    };
    const onPointerLeave = () => {
      pointerX = -9999;
    };
    const onScroll = () => {
      const curY = window.scrollY;
      const dy = Math.abs(curY - lastScrollY);
      lastScrollY = curY;
      scrollBoost = Math.min(1, scrollBoost + Math.min(0.45, dy * 0.008));
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerleave", onPointerLeave, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });

    const renderFrame = (now: number) => {
      if (isOffScreen || document.hidden) {
        rafId = 0;
        return;
      }

      const deltaMs = now - prevTime;
      prevTime = now;
      const dt = Math.min(0.05, Math.max(0.004, deltaMs / 1000));

      // Adaptive performance guard: halve bars if frame time stays > 20ms for 2s
      if (!halvedRef.current && deltaMs > 20) {
        if (slowFramesStart === null) {
          slowFramesStart = now;
        } else if (now - slowFramesStart >= 2000) {
          halvedRef.current = true;
          setHalved(true);
        }
      } else {
        slowFramesStart = null;
      }

      if (now >= nextBurstAt) {
        nextBurstAt = now + 120 + Math.random() * 140;
        burstTarget = 0.38 + Math.random() * 0.62;
        burstCenter = 0.25 + Math.random() * 0.5;
      }
      burstEnvelope += (burstTarget - burstEnvelope) * Math.min(1, dt * 11);
      burstTarget *= Math.max(0.75, 1 - dt * 2.2);
      scrollBoost *= Math.max(0, 1 - dt * 4.5);

      const tSec = now * 0.001;
      const bins = audioBinsRef?.current;
      const usingAudio = audioActiveRef.current && bins && bins.length > 0;
      const fallbackPulse = audioActiveRef.current && !bins ? 0.35 + audioLevelRef.current * 0.65 : 0;

      for (let i = 0; i < barCount; i++) {
        const u = i / Math.max(1, barCount - 1);
        const centered = u * 2 - 1;
        const dome = Math.exp(-centered * centered * 2.1);

        let target = 0.08;
        if (dormantRef.current && !audioActiveRef.current) {
          target = 0.055;
        } else if (usingAudio && bins) {
          const binFloat = Math.pow(u, 1.35) * (bins.length - 1);
          const lo = Math.floor(binFloat);
          const hi = Math.min(bins.length - 1, lo + 1);
          const frac = binFloat - lo;
          const loVal = bins[lo] ?? 0;
          const hiVal = bins[hi] ?? 0;
          const val = (loVal * (1 - frac) + hiVal * frac) / 255;
          target = 0.08 + (0.25 + 0.75 * dome) * Math.min(1, val * 1.45);
        } else {
          const slowWave =
            0.5 +
            0.28 * Math.sin(u * Math.PI * 3.1 - tSec * 1.9) +
            0.22 * Math.sin(u * Math.PI * 6.4 + tSec * 1.15);
          const syllableSpread = Math.exp(-Math.pow((u - burstCenter) * 4.2, 2));
          target =
            0.09 +
            dome *
              (0.18 + slowWave * 0.35) *
              (0.6 + 0.75 * burstEnvelope * syllableSpread) +
            scrollBoost * dome * 0.32 +
            fallbackPulse * dome * (0.4 + 0.6 * Math.abs(Math.sin(tSec * 9 + i * 0.4)));
        }

        // Neighbor coupling + pointer proximity lift
        const curAmp = amps[i] ?? 0.08;
        const leftAmp = i > 0 ? (amps[i - 1] ?? curAmp) : curAmp;
        const rightAmp = i < barCount - 1 ? (amps[i + 1] ?? curAmp) : curAmp;
        const neighborPull = (leftAmp + rightAmp) * 0.5 - curAmp;

        const barCenterX = ((i + 0.5) / barCount) * widthPx;
        const dist = Math.abs(barCenterX - pointerX);
        if (dist < POINTER_RADIUS_PX) {
          const proximity = 1 - dist / POINTER_RADIUS_PX;
          target += proximity * proximity * 0.42;
        }

        const clampedTarget = Math.min(0.96, Math.max(0.06, target));
        const accel = (clampedTarget - curAmp) * 52 + neighborPull * 18;
        const curVel = ((vels[i] ?? 0) + accel * dt) * Math.exp(-8.5 * dt);
        vels[i] = curVel;
        amps[i] = Math.min(1, Math.max(0.05, curAmp + curVel * dt));
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, widthPx, height);

      const gap = widthPx / barCount;
      const barWidth = Math.max(2.5, Math.min(6, gap * 0.48));
      const midIndex = (barCount - 1) / 2;
      const accentRadius = Math.floor(CENTER_ACCENT_COUNT / 2);

      for (let i = 0; i < barCount; i++) {
        const ampVal = amps[i] ?? 0.08;
        const barH = Math.max(6, height * ampVal);
        const x = i * gap + (gap - barWidth) / 2;
        const y = (height - barH) / 2;
        const isCenterAccent = Math.abs(i - midIndex) <= accentRadius;
        ctx.fillStyle = isCenterAccent ? accentColor : inkColor;
        ctx.beginPath();
        if (typeof ctx.roundRect === "function") {
          ctx.roundRect(x, y, barWidth, barH, barWidth / 2);
        } else {
          ctx.rect(x, y, barWidth, barH);
        }
        ctx.fill();
      }
      ctx.restore();

      rafId = window.requestAnimationFrame(renderFrame);
    };

    const onVisibilityChange = () => {
      if (!document.hidden && !isOffScreen && rafId === 0) {
        prevTime = performance.now();
        rafId = window.requestAnimationFrame(renderFrame);
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);

    if (!isOffScreen) {
      rafId = window.requestAnimationFrame(renderFrame);
    }

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerleave", onPointerLeave);
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      themeObserver.disconnect();
      resizeObserver?.disconnect();
    };
  }, [audioBinsRef, barCount, height, isOffScreen, reducedMotion]);

  return (
    <div
      ref={wrapRef}
      data-testid={dataTestId}
      data-voice-bars={barCount}
      data-voice-mode={reducedMotion ? "reduced-motion" : halved ? "adaptive-half" : "full"}
      data-voice-dormant={dormant ? "true" : "false"}
      data-voice-paused={isOffScreen ? "true" : "false"}
      className={`relative w-full select-none ${className}`}
      style={{ height: `${height}px` }}
    >
      <canvas
        ref={canvasRef}
        role="img"
        aria-label={copy.landing.waveformAriaLabel}
        className="block h-full w-full"
      />
      {reducedMotion && audioActive ? (
        <div
          role="progressbar"
          aria-label={copy.landing.sampleAudioLevelLabel}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(Math.min(1, Math.max(0, audioLevel)) * 100)}
          className="mx-auto mt-2 h-2 w-48 overflow-hidden rounded-[var(--radius-pill)] bg-[var(--surface-2)]"
        >
          <div
            className="h-full rounded-[var(--radius-pill)] bg-[var(--accent)] transition-all duration-150"
            style={{ width: `${Math.round(Math.min(1, Math.max(0.08, audioLevel)) * 100)}%` }}
          />
        </div>
      ) : null}
    </div>
  );
}
