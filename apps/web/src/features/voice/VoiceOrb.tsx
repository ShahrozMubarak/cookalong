"use client";

import { useEffect, useState } from "react";
import { copy } from "@cookalong/config";
import { useReducedMotionPolicy } from "@/lib/motion";
import type { VoiceOrbState } from "./micLevel";
import { VoiceOrbWebGL } from "./VoiceOrbWebGL";

function canUseWebGL(): boolean {
  if (typeof window === "undefined" || typeof document === "undefined") return false;
  try {
    const nav = navigator as Navigator & { connection?: { saveData?: boolean } };
    if (nav.connection?.saveData) return false;
    if (typeof navigator.hardwareConcurrency === "number" && navigator.hardwareConcurrency <= 2) {
      return false;
    }
    const canvas = document.createElement("canvas");
    return Boolean(canvas.getContext("webgl2") || canvas.getContext("webgl"));
  } catch {
    return false;
  }
}

export interface VoiceOrbProps {
  state: VoiceOrbState;
  level?: number;
  size?: number;
  onToggle?: () => void;
  forceFallback?: boolean;
  showPrivacyCue?: boolean;
  className?: string;
}

export function VoiceOrb({
  state,
  level = 0,
  size = 160,
  onToggle,
  forceFallback = false,
  showPrivacyCue = false,
  className = "",
}: VoiceOrbProps) {
  const reducedMotion = useReducedMotionPolicy();
  const [webglReady, setWebglReady] = useState(false);
  const [webglFailed, setWebglFailed] = useState(false);
  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    setWebglReady(canUseWebGL());
    if (typeof document === "undefined") return;
    const syncDark = () => {
      setIsDark(
        document.documentElement.dataset.theme === "dark" ||
          document.documentElement.dataset.kitchenMode === "true",
      );
    };
    syncDark();
    const observer = new MutationObserver(syncDark);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme", "data-kitchen-mode"],
    });
    return () => observer.disconnect();
  }, []);

  const mode: "reduced-motion" | "fallback" | "webgl" = reducedMotion
    ? "reduced-motion"
    : forceFallback || webglFailed || !webglReady
      ? "fallback"
      : "webgl";

  const clampedLevel = Math.max(0, Math.min(1, level));
  const stateLabel = copy.voiceOrb.states[state];
  const isListening = state === "listening";
  const fallbackScale =
    mode === "fallback"
      ? 1 +
        clampedLevel * 0.16 +
        (state === "speaking" ? 0.06 : state === "thinking" ? 0.03 : 0)
      : 1;

  return (
    <div className={`inline-flex flex-col items-center gap-2.5 ${className}`} data-testid="voice-orb-wrap">
      <button
        type="button"
        data-testid="voice-orb-button"
        data-orb-mode={mode}
        data-orb-state={state}
        aria-pressed={isListening}
        aria-label={`${copy.voiceOrb.title}: ${stateLabel}. ${
          isListening ? copy.voiceOrb.stopListening : copy.voiceOrb.tapToTalk
        }`}
        onClick={onToggle}
        style={{ width: `${size}px`, height: `${size}px` }}
        className="relative flex shrink-0 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface-2)] focus-visible:outline-[3px] focus-visible:outline-[var(--text)] focus-visible:outline-offset-2"
      >
        {mode === "webgl" ? (
          <div className="h-full w-full overflow-hidden rounded-full">
            <VoiceOrbWebGL
              size={size}
              state={state}
              level={clampedLevel}
              darkMode={isDark}
              onFallback={() => setWebglFailed(true)}
            />
          </div>
        ) : (
          <span
            aria-hidden="true"
            style={{
              width: `${Math.round(size * 0.78)}px`,
              height: `${Math.round(size * 0.78)}px`,
              transform: `scale(${fallbackScale.toFixed(3)})`,
              background:
                state === "error"
                  ? "radial-gradient(circle at 35% 30%, #F4D3C9 0%, #F2705C 85%)"
                  : isDark
                    ? "radial-gradient(circle at 32% 28%, #FFF6DF 0%, #F6E3A1 45%, #F2705C 100%)"
                    : "radial-gradient(circle at 32% 28%, #F3E7D3 0%, #F6E3A1 50%, #F2705C 100%)",
            }}
            className={`block rounded-full ${
              mode === "fallback" ? "transition-transform duration-150" : ""
            }`}
          />
        )}
      </button>

      <div className="flex flex-col items-center gap-1 text-center">
        <span
          data-testid="voice-orb-state"
          className="rounded-[var(--radius-pill)] border border-[var(--border)] bg-[var(--surface)] px-3 py-1 text-xs font-bold text-[color:var(--text)]"
        >
          {stateLabel}
        </span>
        {showPrivacyCue ? (
          <p className="max-w-[240px] text-xs font-medium text-[color:var(--text)]">
            {copy.voiceOrb.privacyNotice}
          </p>
        ) : null}
      </div>
    </div>
  );
}
