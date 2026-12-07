import type { SfxBus } from "@/lib/audio";
import type { ActiveTimer } from "@/stores/cookingStore";

export function createTimer(
  id: string,
  label: string,
  durationSeconds: number,
  nowMs = Date.now(),
): ActiveTimer {
  return {
    id,
    label,
    endsAt: nowMs + Math.max(1, durationSeconds) * 1000,
    pausedRemainingMs: null,
  };
}

/** Always computes remaining ms from `endsAt` epoch so background throttling never drifts. */
export function computeRemainingMs(timer: ActiveTimer, nowMs = Date.now()): number {
  if (timer.pausedRemainingMs !== null) {
    return Math.max(0, timer.pausedRemainingMs);
  }
  return Math.max(0, timer.endsAt - nowMs);
}

export function pauseTimer(timer: ActiveTimer, nowMs = Date.now()): ActiveTimer {
  if (timer.pausedRemainingMs !== null) return timer;
  return {
    ...timer,
    pausedRemainingMs: Math.max(0, timer.endsAt - nowMs),
  };
}

export function resumeTimer(timer: ActiveTimer, nowMs = Date.now()): ActiveTimer {
  if (timer.pausedRemainingMs === null) return timer;
  return {
    ...timer,
    endsAt: nowMs + Math.max(0, timer.pausedRemainingMs),
    pausedRemainingMs: null,
  };
}

export function formatTimerMs(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function needsBackgroundTimerWarning(): boolean {
  if (typeof Notification === "undefined") return true;
  return Notification.permission !== "granted";
}

export function fireTimerCompletionAlert(
  label: string,
  options: { sfxBus?: SfxBus; chimeVolume?: number; hapticsEnabled?: boolean } = {},
): void {
  options.sfxBus?.playChime(options.chimeVolume ?? 0.8);

  if (
    options.hapticsEnabled !== false &&
    typeof navigator !== "undefined" &&
    typeof navigator.vibrate === "function"
  ) {
    navigator.vibrate([200, 100, 200]);
  }

  if (typeof Notification !== "undefined" && Notification.permission === "granted") {
    try {
      new Notification(`${label} finished`, { body: "Return to Cookalong for the next step." });
    } catch {
      // Ignore Notification constructor errors in strict contexts
    }
  }
}
