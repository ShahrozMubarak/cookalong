"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { copy } from "@cookalong/config";
import { useReducedMotionPolicy } from "@/lib/motion";
import {
  computeInkMaskGeometry,
  INK_TRANSITION_DURATION_MS,
  type InkOrigin,
} from "@/lib/theme/inkTransition";
import { resolveEffectiveTheme, THEME_STORAGE_KEY, useUiStore } from "@/stores/uiStore";

const PULL_TRIGGER_PX = 28;
const TAP_SLOP_PX = 6;
const LOBE_COUNT = 7;
const DROPLET_COUNT = 10;

let sharedCordAudioCtx: AudioContext | null = null;

function playCordClickSound(): void {
  if (typeof window === "undefined") return;
  try {
    const AudioCtx =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    if (!sharedCordAudioCtx || sharedCordAudioCtx.state === "closed") {
      sharedCordAudioCtx = new AudioCtx();
    }
    const ctx = sharedCordAudioCtx;
    if (ctx.state === "suspended") {
      void ctx.resume().catch(() => undefined);
    }
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(1100, now);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.025);
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.028);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.03);
  } catch {
    // Web Audio unavailable in headless / restricted contexts
  }
}

type DocWithViewTransition = Document & {
  startViewTransition?: (cb: () => void) => {
    ready: Promise<void>;
    finished: Promise<void>;
  };
};

export interface LightSwitchCordProps {
  className?: string;
  variant?: "header" | "inline" | "hanging" | "hero";
  testId?: string;
}

export function LightSwitchCord({
  className = "",
  variant = "inline",
  testId = "light-switch-cord",
}: LightSwitchCordProps) {
  const themePreference = useUiStore((s) => s.themePreference);
  const setThemePreference = useUiStore((s) => s.setThemePreference);
  const cordSoundEnabled = useUiStore((s) => s.cordSoundEnabled);
  const kitchenMode = useUiStore((s) => s.kitchenMode);
  const reducedMotion = useReducedMotionPolicy();

  const [systemDark, setSystemDark] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [seed, setSeed] = useState(7);
  const [viewport, setViewport] = useState({ w: 1440, h: 900 });

  const filterInstanceId = useId();
  const isPrimarySwitch = testId === "light-switch-cord";

  useEffect(() => {
    setMounted(true);
    if (typeof window === "undefined") return;
    const syncViewport = () => {
      setViewport({ w: Math.max(1, window.innerWidth), h: Math.max(1, window.innerHeight) });
    };
    syncViewport();
    window.addEventListener("resize", syncViewport);

    const mql = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;
    if (mql) {
      setSystemDark(mql.matches);
      const onChange = (event: MediaQueryListEvent) => setSystemDark(event.matches);
      mql.addEventListener?.("change", onChange);
      return () => {
        window.removeEventListener("resize", syncViewport);
        mql.removeEventListener?.("change", onChange);
      };
    }
    return () => window.removeEventListener("resize", syncViewport);
  }, []);

  const effectiveTheme = mounted
    ? resolveEffectiveTheme(themePreference, systemDark)
    : themePreference === "dark"
      ? "dark"
      : "light";
  const isDark = effectiveTheme === "dark";

  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const pendingThemeRef = useRef<"light" | "dark" | null>(null);
  const rafRef = useRef<number>(0);
  const dragRef = useRef({
    active: false,
    pointerId: null as number | null,
    startX: 0,
    startY: 0,
    maxDelta: 0,
    currentDelta: 0,
  });
  const suppressClickRef = useRef(false);

  useEffect(() => {
    return () => {
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = 0;
      }
      if (typeof document !== "undefined") {
        document.documentElement.classList.remove("rv-ink-active");
      }
    };
  }, []);

  const commitTheme = useCallback(
    (nextTheme: "light" | "dark") => {
      if (typeof document !== "undefined") {
        document.documentElement.dataset.theme = nextTheme;
        document.documentElement.style.colorScheme = kitchenMode ? "dark" : nextTheme;
        try {
          window.localStorage.setItem(THEME_STORAGE_KEY, nextTheme);
        } catch {
          // ignore storage unavailability
        }
      }
      setThemePreference(nextTheme);
    },
    [kitchenMode, setThemePreference],
  );

  const driveSvgInkMask = useCallback((origin: InkOrigin, w: number, h: number) => {
    if (typeof document === "undefined") return;
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }

    const core = document.getElementById("rv-ink-core");
    const disp = document.getElementById("rv-ink-disp");
    const lobes = Array.from({ length: LOBE_COUNT }, (_, i) =>
      document.getElementById(`rv-ink-lobe-${i}`),
    );
    const drops = Array.from({ length: DROPLET_COUNT }, (_, i) =>
      document.getElementById(`rv-ink-drop-${i}`),
    );

    if (!core || !disp) return;

    const start = performance.now();
    const step = (now: number) => {
      const progress = Math.min(1, (now - start) / INK_TRANSITION_DURATION_MS);
      const geom = computeInkMaskGeometry(progress, origin, w, h);

      disp.setAttribute("scale", String(geom.displacementScale));
      core.setAttribute("cx", String(origin.x));
      core.setAttribute("cy", String(origin.y));
      core.setAttribute("r", String(geom.coreRadius));

      geom.lobes.forEach((lobe, idx) => {
        const el = lobes[idx];
        if (!el) return;
        el.setAttribute("cx", String(lobe.cx));
        el.setAttribute("cy", String(lobe.cy));
        el.setAttribute("rx", String(lobe.rx));
        el.setAttribute("ry", String(lobe.ry));
        el.setAttribute("transform", `rotate(${lobe.rotationDeg} ${lobe.cx} ${lobe.cy})`);
      });

      geom.droplets.forEach((drop, idx) => {
        const el = drops[idx];
        if (!el) return;
        el.setAttribute("cx", String(drop.cx));
        el.setAttribute("cy", String(drop.cy));
        el.setAttribute("rx", String(drop.rx));
        el.setAttribute("ry", String(drop.ry));
        el.setAttribute("transform", `rotate(${drop.rotationDeg} ${drop.cx} ${drop.cy})`);
      });

      if (progress < 1) {
        rafRef.current = requestAnimationFrame(step);
      } else {
        rafRef.current = 0;
      }
    };

    rafRef.current = requestAnimationFrame(step);
  }, []);

  const toggleTheme = useCallback(
    (explicitOrigin?: InkOrigin) => {
      const domTheme =
        typeof document !== "undefined" && document.documentElement.dataset.theme === "dark"
          ? "dark"
          : resolveEffectiveTheme(themePreference, systemDark);
      const baseTheme = pendingThemeRef.current ?? domTheme;
      const nextTheme: "light" | "dark" = baseTheme === "dark" ? "light" : "dark";
      pendingThemeRef.current = nextTheme;

      if (cordSoundEnabled) {
        playCordClickSound();
      }

      if (typeof document === "undefined" || reducedMotion) {
        pendingThemeRef.current = null;
        commitTheme(nextTheme);
        return;
      }

      const doc = document as DocWithViewTransition;
      if (typeof doc.startViewTransition !== "function") {
        pendingThemeRef.current = null;
        commitTheme(nextTheme);
        return;
      }

      const rect = buttonRef.current?.getBoundingClientRect();
      const origin: InkOrigin = explicitOrigin ?? {
        x: rect
          ? baseTheme === "dark"
            ? rect.right - rect.height * 0.55
            : rect.left + rect.height * 0.55
          : window.innerWidth - 64,
        y: rect ? rect.top + rect.height * 0.5 : 36,
      };
      const w = Math.max(1, window.innerWidth || 1440);
      const h = Math.max(1, window.innerHeight || 900);

      setSeed((prev) => ((prev + 5) % 97) + 1);
      const rootEl = document.documentElement;
      rootEl.classList.add("rv-ink-active");

      try {
        const transition = doc.startViewTransition(() => {
          const finalTheme = pendingThemeRef.current ?? nextTheme;
          commitTheme(finalTheme);
        });

        transition.ready
          .then(() => {
            driveSvgInkMask(origin, w, h);
          })
          .catch(() => {
            rootEl.classList.remove("rv-ink-active");
          });

        transition.finished
          .then(() => {
            if (rafRef.current) {
              cancelAnimationFrame(rafRef.current);
              rafRef.current = 0;
            }
            rootEl.classList.remove("rv-ink-active");
            if (pendingThemeRef.current === nextTheme) {
              pendingThemeRef.current = null;
            }
          })
          .catch(() => {
            if (rafRef.current) {
              cancelAnimationFrame(rafRef.current);
              rafRef.current = 0;
            }
            rootEl.classList.remove("rv-ink-active");
            if (pendingThemeRef.current === nextTheme) {
              pendingThemeRef.current = null;
              commitTheme(nextTheme);
            }
          });
      } catch {
        rootEl.classList.remove("rv-ink-active");
        pendingThemeRef.current = null;
        commitTheme(nextTheme);
      }
    },
    [commitTheme, cordSoundEnabled, driveSvgInkMask, reducedMotion, systemDark, themePreference],
  );

  const handlePointerDown = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (event.button !== 0 && event.pointerType === "mouse") return;
    dragRef.current = {
      active: true,
      pointerId: event.pointerId,
      startX: Number.isFinite(event.clientX) ? event.clientX : 0,
      startY: Number.isFinite(event.clientY) ? event.clientY : 0,
      maxDelta: 0,
      currentDelta: 0,
    };
    suppressClickRef.current = false;
    try {
      event.currentTarget.setPointerCapture?.(event.pointerId);
    } catch {
      // ignore if capture unavailable
    }
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (!dragRef.current.active) return;
    const cx = Number.isFinite(event.clientX) ? event.clientX : dragRef.current.startX;
    const cy = Number.isFinite(event.clientY) ? event.clientY : dragRef.current.startY;
    const delta = Math.hypot(cx - dragRef.current.startX, cy - dragRef.current.startY);
    dragRef.current.currentDelta = delta;
    dragRef.current.maxDelta = Math.max(dragRef.current.maxDelta, delta);
  };

  const finishPointerDrag = (event: React.PointerEvent<HTMLButtonElement>, cancelled: boolean) => {
    if (!dragRef.current.active) return;
    const { maxDelta, currentDelta, pointerId } = dragRef.current;
    dragRef.current.active = false;
    dragRef.current.pointerId = null;

    if (pointerId !== null) {
      try {
        if (event.currentTarget.hasPointerCapture?.(pointerId)) {
          event.currentTarget.releasePointerCapture(pointerId);
        }
      } catch {
        // ignore release error
      }
    }

    if (cancelled) return;

    suppressClickRef.current = true;
    window.setTimeout(() => {
      suppressClickRef.current = false;
    }, 50);

    if (maxDelta < TAP_SLOP_PX || currentDelta >= PULL_TRIGGER_PX) {
      toggleTheme();
    }
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === "Enter" || event.key === " ") {
      suppressClickRef.current = false;
    }
  };

  const handleClick = () => {
    if (suppressClickRef.current) {
      suppressClickRef.current = false;
      return;
    }
    toggleTheme();
  };

  const sizeClass = variant === "hero" ? "is-hero" : "is-compact";
  const pad = 140;

  return (
    <>
      {mounted && isPrimarySwitch && typeof document !== "undefined"
        ? createPortal(
            <svg
              id={`cookalong-ink-svg-${filterInstanceId}`}
              width="0"
              height="0"
              aria-hidden="true"
              style={{
                position: "fixed",
                top: 0,
                left: 0,
                width: 0,
                height: 0,
                pointerEvents: "none",
                overflow: "hidden",
              }}
            >
              <defs>
                <filter
                  id="liquid-ink-bleed-filter"
                  filterUnits="userSpaceOnUse"
                  x={-pad}
                  y={-pad}
                  width={viewport.w + pad * 2}
                  height={viewport.h + pad * 2}
                  colorInterpolationFilters="sRGB"
                >
                  <feTurbulence
                    type="fractalNoise"
                    baseFrequency="0.0085 0.011"
                    numOctaves="3"
                    seed={seed}
                    result="inkNoise"
                  />
                  <feDisplacementMap
                    id="rv-ink-disp"
                    in="SourceGraphic"
                    in2="inkNoise"
                    scale="120"
                    xChannelSelector="R"
                    yChannelSelector="G"
                    result="displaced"
                  />
                  <feGaussianBlur in="displaced" stdDeviation="1.2" result="smoothed" />
                  <feComponentTransfer in="smoothed">
                    <feFuncA type="linear" slope="16" intercept="-6.2" />
                  </feComponentTransfer>
                </filter>

                <mask
                  id="liquid-ink-transition-mask"
                  maskUnits="userSpaceOnUse"
                  x="0"
                  y="0"
                  width={viewport.w}
                  height={viewport.h}
                >
                  <rect x="0" y="0" width={viewport.w} height={viewport.h} fill="black" />
                  <g filter="url(#liquid-ink-bleed-filter)">
                    <circle id="rv-ink-core" cx="0" cy="0" r="0" fill="white" />
                    {Array.from({ length: LOBE_COUNT }, (_, idx) => (
                      <ellipse
                        key={`lobe-${idx}`}
                        id={`rv-ink-lobe-${idx}`}
                        cx="0"
                        cy="0"
                        rx="0"
                        ry="0"
                        fill="white"
                      />
                    ))}
                    {Array.from({ length: DROPLET_COUNT }, (_, idx) => (
                      <ellipse
                        key={`drop-${idx}`}
                        id={`rv-ink-drop-${idx}`}
                        cx="0"
                        cy="0"
                        rx="0"
                        ry="0"
                        fill="white"
                      />
                    ))}
                  </g>
                </mask>
              </defs>
            </svg>,
            document.body,
          )
        : null}

      <button
        ref={buttonRef}
        type="button"
        data-testid={testId}
        aria-pressed={isDark}
        aria-label={isDark ? "Switch to light mode" : copy.theme.toggleLabel}
        title={isDark ? "Switch to light mode" : "Switch to dark mode"}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={(e) => finishPointerDrag(e, false)}
        onPointerCancel={(e) => finishPointerDrag(e, true)}
        onKeyDown={handleKeyDown}
        onClick={handleClick}
        className={`liquid-switch ${isDark ? "is-dark" : "is-light"} ${sizeClass} ${className}`}
      >
        <span className="liquid-switch-glow" aria-hidden="true" />
        <span className="liquid-switch-track" aria-hidden="true">
          <span className="liquid-switch-label liquid-switch-label-light">Light</span>
          <span className="liquid-switch-label liquid-switch-label-dark">Dark</span>
        </span>
        <span className="liquid-switch-lens" aria-hidden="true">
          <span className="liquid-switch-meniscus" />
          <span className="liquid-switch-specular" />

          <svg
            className="liquid-switch-icon liquid-switch-sun"
            viewBox="0 0 32 32"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <circle cx="16" cy="16" r="5.6" fill="currentColor" />
            <g stroke="currentColor" strokeWidth="2.3" strokeLinecap="round">
              <line x1="16" y1="4.4" x2="16" y2="7.4" />
              <line x1="16" y1="24.6" x2="16" y2="27.6" />
              <line x1="4.4" y1="16" x2="7.4" y2="16" />
              <line x1="24.6" y1="16" x2="27.6" y2="16" />
              <line x1="7.8" y1="7.8" x2="9.9" y2="9.9" />
              <line x1="22.1" y1="22.1" x2="24.2" y2="24.2" />
              <line x1="24.2" y1="7.8" x2="22.1" y2="9.9" />
              <line x1="9.9" y1="22.1" x2="7.8" y2="24.2" />
            </g>
          </svg>

          <svg
            className="liquid-switch-icon liquid-switch-moon"
            viewBox="0 0 32 32"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path
              d="M24.2 19.8A9.8 9.8 0 0 1 12.2 7.8a9.8 9.8 0 1 0 12 12Z"
              fill="currentColor"
            />
            <circle cx="23.2" cy="9.2" r="1.65" fill="currentColor" />
          </svg>
        </span>
      </button>
    </>
  );
}
