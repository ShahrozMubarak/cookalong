"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { copy } from "@cookalong/config";
import { useReducedMotionPolicy } from "@/lib/motion";
import type { ThemeMode } from "@/lib/theme/inkTransition";
import { resolveEffectiveTheme, THEME_STORAGE_KEY, useUiStore } from "@/stores/uiStore";

const PULL_TRIGGER_PX = 28;
const TAP_SLOP_PX = 6;
const THEME_REVEAL_MS = 560;

interface ViewTransitionLike {
  ready: Promise<void>;
  finished: Promise<void>;
  skipTransition?: () => void;
}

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

  useEffect(() => {
    setMounted(true);
    if (typeof window === "undefined") return;

    const mql = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;
    if (!mql) return;
    setSystemDark(mql.matches);
    const onChange = (event: MediaQueryListEvent) => setSystemDark(event.matches);
    mql.addEventListener?.("change", onChange);
    return () => {
      mql.removeEventListener?.("change", onChange);
    };
  }, []);

  const effectiveTheme: ThemeMode = mounted
    ? resolveEffectiveTheme(themePreference, systemDark)
    : themePreference === "dark"
      ? "dark"
      : "light";
  const isDark = effectiveTheme === "dark";

  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const activeTransitionRef = useRef<ViewTransitionLike | null>(null);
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
      activeTransitionRef.current?.skipTransition?.();
      activeTransitionRef.current = null;
    };
  }, []);

  const commitTheme = useCallback(
    (nextTheme: ThemeMode) => {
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

  const toggleTheme = useCallback(() => {
    activeTransitionRef.current?.skipTransition?.();
    activeTransitionRef.current = null;

    const domTheme: ThemeMode =
      typeof document !== "undefined" && document.documentElement.dataset.theme === "dark"
        ? "dark"
        : resolveEffectiveTheme(themePreference, systemDark);
    const nextTheme: ThemeMode = domTheme === "dark" ? "light" : "dark";

    if (cordSoundEnabled) {
      playCordClickSound();
    }

    const doc =
      typeof document !== "undefined"
        ? (document as Document & {
            startViewTransition?: (cb: () => void) => ViewTransitionLike;
          })
        : null;

    if (!doc || reducedMotion || typeof doc.startViewTransition !== "function") {
      commitTheme(nextTheme);
      return;
    }

    const rect = buttonRef.current?.getBoundingClientRect();
    const x = rect
      ? domTheme === "dark"
        ? rect.right - rect.height * 0.55
        : rect.left + rect.height * 0.55
      : window.innerWidth - 64;
    const y = rect ? rect.top + rect.height * 0.5 : 40;
    const maxRadius = Math.hypot(
      Math.max(x, window.innerWidth - x),
      Math.max(y, window.innerHeight - y),
    );

    const transition = doc.startViewTransition(() => {
      commitTheme(nextTheme);
    });
    activeTransitionRef.current = transition;

    void transition.ready
      .then(() => {
        if (typeof document.documentElement.animate !== "function") return;
        document.documentElement.animate(
          {
            clipPath: [
              `circle(0px at ${x}px ${y}px)`,
              `circle(${maxRadius}px at ${x}px ${y}px)`,
            ],
          },
          {
            duration: THEME_REVEAL_MS,
            easing: "cubic-bezier(0.22, 1, 0.36, 1)",
            pseudoElement: "::view-transition-new(root)",
          },
        );
      })
      .catch(() => undefined);

    void transition.finished
      .catch(() => undefined)
      .finally(() => {
        if (activeTransitionRef.current === transition) {
          activeTransitionRef.current = null;
        }
      });
  }, [commitTheme, cordSoundEnabled, reducedMotion, systemDark, themePreference]);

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

  return (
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
  );
}
