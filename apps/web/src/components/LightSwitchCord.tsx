"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { motion, useMotionValue, useSpring } from "motion/react";
import { copy } from "@cookalong/config";
import { SPRING, DURATION_MS, useReducedMotionPolicy } from "@/lib/motion";
import { resolveEffectiveTheme, THEME_STORAGE_KEY, useUiStore } from "@/stores/uiStore";

const PULL_TRIGGER_PX = 28;
const PULL_MAX_PX = 44;
const TAP_SLOP_PX = 6;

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
  variant?: "header" | "inline";
  testId?: string;
}

export function LightSwitchCord({
  className = "",
  variant = "header",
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
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mql = window.matchMedia("(prefers-color-scheme: dark)");
    setSystemDark(mql.matches);
    const onChange = (event: MediaQueryListEvent) => setSystemDark(event.matches);
    mql.addEventListener?.("change", onChange);
    return () => mql.removeEventListener?.("change", onChange);
  }, []);

  const effectiveTheme = mounted
    ? resolveEffectiveTheme(themePreference, systemDark)
    : themePreference === "dark"
      ? "dark"
      : "light";
  const isDark = effectiveTheme === "dark";

  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const pendingThemeRef = useRef<"light" | "dark" | null>(null);
  const dragRef = useRef({
    active: false,
    pointerId: null as number | null,
    startY: 0,
    maxDeltaY: 0,
    currentDeltaY: 0,
  });
  const suppressClickRef = useRef(false);

  const rawPullY = useMotionValue(0);
  const springPullY = useSpring(rawPullY, SPRING.cord);
  const displayedY = reducedMotion ? rawPullY : springPullY;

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

  const toggleTheme = useCallback(() => {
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
    const x = rect ? rect.left + rect.width / 2 : window.innerWidth - 32;
    const y = rect ? rect.top + rect.height / 2 : 24;
    const maxRadius = Math.hypot(
      Math.max(x, window.innerWidth - x),
      Math.max(y, window.innerHeight - y),
    );

    try {
      const transition = doc.startViewTransition(() => {
        const finalTheme = pendingThemeRef.current ?? nextTheme;
        commitTheme(finalTheme);
      });
      transition.finished
        .then(() => {
          if (pendingThemeRef.current === nextTheme) {
            pendingThemeRef.current = null;
          }
        })
        .catch(() => {
          if (pendingThemeRef.current === nextTheme) {
            pendingThemeRef.current = null;
            commitTheme(nextTheme);
          }
        });
      transition.ready
        .then(() => {
          if (typeof document.documentElement.animate !== "function") return;
          document.documentElement.animate(
            {
              clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${maxRadius}px at ${x}px ${y}px)`],
            },
            {
              duration: DURATION_MS.base,
              easing: "cubic-bezier(0.22, 1, 0.36, 1)",
              pseudoElement: "::view-transition-new(root)",
            },
          );
        })
        .catch(() => undefined);
    } catch {
      pendingThemeRef.current = null;
      commitTheme(nextTheme);
    }
  }, [commitTheme, cordSoundEnabled, reducedMotion, systemDark, themePreference]);

  const handlePointerDown = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (event.button !== 0 && event.pointerType === "mouse") return;
    const startY = Number.isFinite(event.clientY) ? event.clientY : 0;
    dragRef.current = {
      active: true,
      pointerId: event.pointerId,
      startY,
      maxDeltaY: 0,
      currentDeltaY: 0,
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
    const clientY = Number.isFinite(event.clientY) ? event.clientY : dragRef.current.startY;
    const dy = Math.max(0, Math.min(PULL_MAX_PX, clientY - dragRef.current.startY));
    dragRef.current.currentDeltaY = dy;
    dragRef.current.maxDeltaY = Math.max(dragRef.current.maxDeltaY, dy);
    if (!reducedMotion) {
      rawPullY.set(dy);
    }
  };

  const finishPointerDrag = (event: React.PointerEvent<HTMLButtonElement>, cancelled: boolean) => {
    if (!dragRef.current.active) return;
    const { maxDeltaY, currentDeltaY, pointerId } = dragRef.current;
    dragRef.current.active = false;
    dragRef.current.pointerId = null;
    rawPullY.set(0);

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

    if (maxDeltaY < TAP_SLOP_PX || currentDeltaY >= PULL_TRIGGER_PX) {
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

  return (
    <button
      ref={buttonRef}
      type="button"
      data-testid={testId}
      aria-pressed={isDark}
      aria-label={copy.theme.toggleLabel}
      title={copy.theme.pullHint}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={(e) => finishPointerDrag(e, false)}
      onPointerCancel={(e) => finishPointerDrag(e, true)}
      onKeyDown={handleKeyDown}
      onClick={handleClick}
      className={`group relative inline-flex min-h-[44px] min-w-[44px] touch-none select-none flex-col items-center justify-start rounded-[var(--radius-pill)] focus-visible:outline-[3px] focus-visible:outline-[var(--text)] focus-visible:outline-offset-2 ${
        variant === "inline" ? "border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5" : "pt-0.5"
      } ${className}`}
    >
      <motion.span
        aria-hidden="true"
        style={reducedMotion ? undefined : { y: displayedY }}
        className="flex flex-col items-center"
      >
        <span className="block h-3.5 w-[2px] rounded-full bg-[var(--ink)]" />
        <span className="flex h-5 w-3 items-center justify-center rounded-full border-2 border-[var(--ink)] bg-[var(--canvas)] transition-transform duration-150 group-hover:scale-105">
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              isDark ? "bg-[var(--accent)]" : "bg-[var(--ink)]"
            }`}
          />
        </span>
      </motion.span>
    </button>
  );
}
