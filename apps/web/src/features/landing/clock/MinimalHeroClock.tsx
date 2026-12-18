"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play, RotateCcw } from "lucide-react";
import { island } from "@/lib/island";
import { useReducedMotionPolicy } from "@/lib/motion";
import {
  DEFAULT_TIMER_SECONDS,
  formatTimerMMSS,
} from "./clockMath";
import {
  createMinimalWallClock,
  type MinimalClockHandle,
  type TimerStatus,
} from "./clockScene";

export interface MinimalHeroClockProps {
  className?: string;
}

export function MinimalHeroClock({ className = "" }: MinimalHeroClockProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const handleRef = useRef<MinimalClockHandle | null>(null);
  const reducedMotion = useReducedMotionPolicy();

  const [webglFailed, setWebglFailed] = useState(false);
  const [timerState, setTimerState] = useState<{
    remainingSeconds: number;
    status: TimerStatus;
  }>({
    remainingSeconds: DEFAULT_TIMER_SECONDS,
    status: "idle",
  });

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let handle: MinimalClockHandle | null = null;
    try {
      handle = createMinimalWallClock(host, {
        initialSeconds: DEFAULT_TIMER_SECONDS,
        onStateChange: (next) => {
          setTimerState(next);
          if (next.status === "running") {
            island.show({
              id: "landing-hero-timer",
              kind: "timer-running",
              data: {
                title: "Simmer Timer",
                remainingText: formatTimerMMSS(next.remainingSeconds),
                paused: false,
                onPauseToggle: () => handleRef.current?.toggleStartPause(),
                onCancel: () => {
                  handleRef.current?.setSeconds(DEFAULT_TIMER_SECONDS);
                  island.end("landing-hero-timer");
                },
              },
            });
          } else if (next.status === "paused") {
            island.update("landing-hero-timer", {
              remainingText: formatTimerMMSS(next.remainingSeconds),
              paused: true,
            });
          } else if (next.status === "finished") {
            island.end("landing-hero-timer");
            island.show({
              id: "landing-hero-timer-done",
              kind: "alert",
              data: {
                title: "Timer Complete",
                subtitle: "Step ready to plate",
                tone: "success",
              },
            });
          }
        },
      });
      handleRef.current = handle;
    } catch {
      setWebglFailed(true);
    }

    const onScroll = () => {
      if (!handle || reducedMotion) return;
      const y = window.scrollY || 0;
      const ratio = Math.min(1, Math.max(0, y / 520));
      handle.setScrollTilt(ratio * 0.22, ratio * 0.32);
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      handle?.dispose();
      handleRef.current = null;
      island.end("landing-hero-timer");
    };
  }, [reducedMotion]);

  const isRunning = timerState.status === "running";
  const formatted = formatTimerMMSS(timerState.remainingSeconds);

  return (
    <div className={`relative flex flex-col items-center ${className}`}>
      <div
        data-testid="minimal-hero-clock"
        className="relative h-[280px] w-[280px] sm:h-[360px] sm:w-[360px] lg:h-[400px] lg:w-[400px]"
      >
        {webglFailed ? (
          <div className="flex h-full w-full items-center justify-center">
            <div className="relative h-[78%] w-[78%] rounded-full border-[14px] border-[#181A1F] bg-[#14161A] shadow-[0_24px_50px_rgba(0,0,0,0.28)]">
              <span className="absolute left-1/2 top-4 h-5 w-1 -translate-x-1/2 rounded-full bg-[#E6E8EC]" />
              <span className="absolute left-1/2 bottom-4 h-5 w-1 -translate-x-1/2 rounded-full bg-[#E6E8EC]" />
              <span className="absolute top-1/2 left-4 h-1 w-5 -translate-y-1/2 rounded-full bg-[#E6E8EC]" />
              <span className="absolute top-1/2 right-4 h-1 w-5 -translate-y-1/2 rounded-full bg-[#E6E8EC]" />
              <span className="absolute left-1/2 top-1/2 h-[34%] w-2 origin-bottom -translate-x-1/2 -translate-y-full rounded-full bg-[#E6E8EC]" />
              <span className="absolute left-1/2 top-1/2 h-[26%] w-2 origin-bottom -translate-x-1/2 -translate-y-full rotate-[120deg] rounded-full bg-[#E6E8EC]" />
              <span className="absolute left-1/2 top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#E6E8EC]" />
            </div>
          </div>
        ) : (
          <div ref={hostRef} className="h-full w-full" />
        )}
      </div>

      {/* Tactile Liquid Crystal Timer Pill below the clock */}
      <div className="rv-liquid-pill mt-1 inline-flex items-center gap-2 rounded-full px-3 py-1.5 shadow-sm">
        <span className="pl-1.5 text-xs font-extrabold tracking-tight text-[var(--ink)] tabular-nums">
          {formatted}
        </span>
        <button
          type="button"
          onClick={() => handleRef.current?.toggleStartPause()}
          aria-label={isRunning ? "Pause kitchen clock timer" : "Start kitchen clock timer"}
          className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[var(--ink)] text-[var(--ink-inverse)] transition-transform duration-150 hover:scale-105 active:scale-95"
        >
          {isRunning ? (
            <Pause className="h-3.5 w-3.5 fill-current" />
          ) : (
            <Play className="h-3.5 w-3.5 translate-x-[0.5px] fill-current" />
          )}
        </button>
        {timerState.remainingSeconds !== DEFAULT_TIMER_SECONDS ? (
          <button
            type="button"
            onClick={() => {
              handleRef.current?.setSeconds(DEFAULT_TIMER_SECONDS);
              island.end("landing-hero-timer");
            }}
            aria-label="Reset clock timer"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[var(--ink)]/75 hover:bg-black/5 dark:hover:bg-white/10"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        ) : null}
      </div>
    </div>
  );
}
