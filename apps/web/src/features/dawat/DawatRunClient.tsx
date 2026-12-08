"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { copy } from "@cookalong/config";
import { Badge, Button, EmptyState, ErrorState, Skeleton } from "@cookalong/ui";
import { SfxBus } from "@/lib/audio";
import { getApiClient } from "@/lib/api";
import {
  computeRemainingMs,
  createTimer,
  fireTimerCompletionAlert,
  formatTimerMs,
} from "@/lib/cooking/timers";
import { WakeLockController } from "@/lib/cooking/wakeLock";
import { mapApiError, type ApiProblem } from "@/lib/errors";
import { dawatKeys } from "@/lib/query-keys";
import type { ActiveTimer } from "@/stores/cookingStore";
import {
  formatClockTime,
  formatTMinus,
  partitionRunTimeline,
  type RunPartitionedItem,
} from "./dawatSchedule";

interface DawatRunClientProps {
  planId: string;
}

export function DawatRunClient({ planId }: DawatRunClientProps) {
  const planQuery = useQuery({
    queryKey: dawatKeys.detail(planId),
    queryFn: async () => {
      const api = getApiClient();
      const res = await api.GET("/v1/dawat/plans/{id}", {
        params: { path: { id: planId } },
      });
      if (!res.response.ok || !res.data) {
        const errObj = (res as { error?: ApiProblem }).error ?? null;
        throw new Error(mapApiError({ status: res.response.status, problem: errObj }).message);
      }
      return res.data;
    },
  });

  const [manualOffsetMin, setManualOffsetMin] = useState(0);
  const [tickNowMs, setTickNowMs] = useState(() => Date.now());
  const [doneKeys, setDoneKeys] = useState<Set<string>>(() => new Set());
  const [snoozeMinByKey, setSnoozeMinByKey] = useState<Map<string, number>>(() => new Map());
  const [playingKey, setPlayingKey] = useState<string | null>(null);
  const [timers, setTimers] = useState<ActiveTimer[]>([]);
  const [wakeLockEnabled, setWakeLockEnabled] = useState(true);
  const [wakeLockActive, setWakeLockActive] = useState(false);

  const firedTimersRef = useRef<Set<string>>(new Set());
  const wakeLockRef = useRef<WakeLockController | null>(null);
  const sfxBusRef = useRef<SfxBus | null>(null);

  useEffect(() => {
    const controller = new WakeLockController();
    wakeLockRef.current = controller;
    const detach = controller.attachVisibilityRestore();
    void controller.request().then((ok) => setWakeLockActive(ok));
    return () => {
      detach();
      controller.destroy();
      wakeLockRef.current = null;
    };
  }, []);

  useEffect(() => {
    const sfx = new SfxBus();
    sfxBusRef.current = sfx;
    return () => {
      sfx.destroy();
      sfxBusRef.current = null;
    };
  }, []);

  useEffect(() => {
    const updateNow = () => setTickNowMs(Date.now());
    const id = setInterval(updateNow, 1000);
    const onVis = () => {
      if (document.visibilityState === "visible") {
        updateNow();
      }
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, []);

  useEffect(() => {
    if (timers.length === 0) return;
    for (const timer of timers) {
      const rem = computeRemainingMs(timer, tickNowMs);
      if (rem === 0 && !firedTimersRef.current.has(timer.id)) {
        firedTimersRef.current.add(timer.id);
        fireTimerCompletionAlert(timer.label, {
          sfxBus: sfxBusRef.current ?? undefined,
          hapticsEnabled: true,
        });
      }
    }
  }, [timers, tickNowMs]);

  const effectiveNowMs = tickNowMs + manualOffsetMin * 60_000;

  const partitioned = useMemo(() => {
    if (!planQuery.data) {
      return { now: [], next: [], later: [], done: [] };
    }
    return partitionRunTimeline(planQuery.data.timeline, effectiveNowMs, doneKeys, snoozeMinByKey);
  }, [planQuery.data, effectiveNowMs, doneKeys, snoozeMinByKey]);

  function toggleWakeLock() {
    const controller = wakeLockRef.current;
    const next = !wakeLockEnabled;
    setWakeLockEnabled(next);
    if (!controller) return;
    controller.setEnabled(next);
    if (next) {
      void controller.request().then((ok) => setWakeLockActive(ok));
    } else {
      setWakeLockActive(false);
    }
  }

  function handlePlayAudio(entry: RunPartitionedItem) {
    if (playingKey === entry.key) {
      setPlayingKey(null);
      return;
    }
    setPlayingKey(entry.key);
    sfxBusRef.current?.playChime(0.45);
    if (wakeLockEnabled && wakeLockRef.current && !wakeLockRef.current.isActive()) {
      void wakeLockRef.current.request().then((ok) => setWakeLockActive(ok));
    }
  }

  function handleStartTimer(entry: RunPartitionedItem) {
    const timerId = `dawat-${entry.key}`;
    setTimers((prev) => {
      if (prev.some((t) => t.id === timerId)) return prev;
      return [
        ...prev,
        createTimer(
          timerId,
          `${entry.item.recipe_title} · Step ${entry.item.step_position}`,
          Math.max(5, entry.item.duration_sec),
          Date.now(),
        ),
      ];
    });
  }

  function handleDone(key: string) {
    if (playingKey === key) setPlayingKey(null);
    setDoneKeys((prev) => new Set(prev).add(key));
  }

  function handleSnooze(key: string) {
    setSnoozeMinByKey((prev) => {
      const next = new Map(prev);
      next.set(key, (next.get(key) ?? 0) + 5);
      return next;
    });
  }

  if (planQuery.isLoading) {
    return (
      <div className="mx-auto max-w-4xl space-y-4 p-4">
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-44 w-full" />
        <Skeleton className="h-44 w-full" />
      </div>
    );
  }

  if (planQuery.isError || !planQuery.data) {
    return (
      <div className="mx-auto max-w-4xl space-y-4 p-4">
        <ErrorState
          message={planQuery.error?.message ?? copy.dawat.planNotFoundBody}
          onRetry={() => void planQuery.refetch()}
        />
        <Link href={`/dawat/${planId}`}>
          <Button type="button" variant="secondary">
            {copy.dawat.exitRunModeCta}
          </Button>
        </Link>
      </div>
    );
  }

  const plan = planQuery.data;

  function renderCard(entry: RunPartitionedItem, bucket: "now" | "next" | "later") {
    const isPlaying = playingKey === entry.key;
    return (
      <li
        key={entry.key}
        data-testid={`run-item-${bucket}`}
        className={`rounded-[var(--radius-card)] bg-[var(--surface)] p-5 space-y-3 ${
          bucket === "now"
            ? "border-2 border-[var(--ink)]"
            : "border border-[var(--border)]"
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={bucket === "now" ? "info" : "neutral"}>
              {formatTMinus(entry.item.at_offset_min)}
            </Badge>
            <span className="text-xs font-bold tabular-nums text-[color:var(--text)]">
              {formatClockTime(entry.effectiveAtMs)}
              {entry.snoozedMin > 0 ? ` (+${entry.snoozedMin}m)` : ""}
            </span>
            <Badge tone={entry.item.action === "wait" ? "warn" : "neutral"}>
              {entry.item.action}
            </Badge>
          </div>
          <span className="text-xs font-bold tabular-nums text-[color:var(--text)]">
            {Math.max(1, Math.round(entry.item.duration_sec / 60))} min
          </span>
        </div>

        <div>
          <div className="text-lg font-bold text-[color:var(--text)]">
            {entry.item.recipe_title}
          </div>
          <div className="text-sm font-medium text-[color:var(--text)]">
            Step {entry.item.step_position}: {entry.item.step_title}
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="secondary"
            onClick={() => handlePlayAudio(entry)}
          >
            {isPlaying ? copy.dawat.stopAudioCta : copy.dawat.playAudioCta}
          </Button>
          {entry.item.duration_sec > 0 && (
            <Button
              type="button"
              variant="secondary"
              onClick={() => handleStartTimer(entry)}
            >
              {copy.dawat.startTimerCta}
            </Button>
          )}
          <Button
            type="button"
            variant="secondary"
            onClick={() => handleSnooze(entry.key)}
          >
            {copy.dawat.snoozeCta}
          </Button>
          <Button type="button" onClick={() => handleDone(entry.key)}>
            {copy.dawat.doneCta}
          </Button>
        </div>
      </li>
    );
  }

  return (
    <main className="min-h-screen bg-[var(--canvas)] px-4 py-6 text-[color:var(--text)]">
      <div className="mx-auto max-w-4xl space-y-8">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] pb-4">
          <div className="space-y-1">
            <h1 className="type-h1 text-[color:var(--text)]">
              {plan.title} · {copy.dawat.runModeTitle}
            </h1>
            <div className="flex flex-wrap items-center gap-2 text-xs font-bold tabular-nums text-[color:var(--text)]">
              <span data-testid="run-clock-readout">{formatClockTime(effectiveNowMs)}</span>
              {manualOffsetMin !== 0 && (
                <span>
                  ({copy.dawat.simulatedOffsetPrefix} +{manualOffsetMin}m)
                </span>
              )}
              <Badge tone={wakeLockEnabled && wakeLockActive ? "info" : "neutral"}>
                {wakeLockEnabled ? copy.dawat.wakeLockOn : copy.dawat.wakeLockOff}
              </Badge>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setManualOffsetMin((m) => m + 5)}
            >
              {copy.dawat.advanceClockCta}
            </Button>
            {manualOffsetMin !== 0 && (
              <Button
                type="button"
                variant="ghost"
                onClick={() => setManualOffsetMin(0)}
              >
                {copy.dawat.resetClockCta}
              </Button>
            )}
            <Button
              type="button"
              variant="ghost"
              aria-pressed={wakeLockEnabled}
              onClick={toggleWakeLock}
            >
              {copy.dawat.wakeLockToggle}
            </Button>
            <Link href={`/dawat/${planId}`}>
              <Button type="button" variant="secondary">
                {copy.dawat.exitRunModeCta}
              </Button>
            </Link>
          </div>
        </header>

        {timers.length > 0 && (
          <section
            aria-label={copy.dawat.activeTimersTitle}
            data-testid="run-timers-bar"
            className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 space-y-2"
          >
            <h2 className="text-sm font-semibold text-[var(--color-text)]">
              {copy.dawat.activeTimersTitle}
            </h2>
            <div className="flex flex-wrap gap-3">
              {timers.map((timer) => {
                const remaining = computeRemainingMs(timer, tickNowMs);
                return (
                  <div
                    key={timer.id}
                    className="flex items-center gap-2 rounded border border-[var(--color-border)] px-3 py-1.5 text-sm"
                  >
                    <span className="font-medium text-[var(--color-text)]">{timer.label}</span>
                    <span className="font-mono font-semibold text-[var(--color-text)]">
                      {formatTimerMs(remaining)}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setTimers((prev) => prev.filter((item) => item.id !== timer.id))
                      }
                      className="text-xs text-[var(--color-muted)] hover:underline"
                    >
                      {copy.dawat.removeDishCta}
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {partitioned.now.length === 0 &&
        partitioned.next.length === 0 &&
        partitioned.later.length === 0 ? (
          <EmptyState
            title={copy.dawat.allDoneTitle}
            description={copy.dawat.allDoneBody}
            action={
              <Link href={`/dawat/${planId}`}>
                <Button type="button">{copy.dawat.exitRunModeCta}</Button>
              </Link>
            }
          />
        ) : (
          <div className="space-y-6">
            <section aria-labelledby="dawat-run-now">
              <h2
                id="dawat-run-now"
                className="text-lg font-bold text-[var(--color-text)] mb-2"
              >
                {copy.dawat.nowSectionTitle} ({partitioned.now.length})
              </h2>
              {partitioned.now.length > 0 ? (
                <ul className="space-y-3">
                  {partitioned.now.map((entry) => renderCard(entry, "now"))}
                </ul>
              ) : (
                <p className="text-sm text-[var(--color-muted)]">—</p>
              )}
            </section>

            <section aria-labelledby="dawat-run-next">
              <h2
                id="dawat-run-next"
                className="text-lg font-bold text-[var(--color-text)] mb-2"
              >
                {copy.dawat.nextSectionTitle} ({partitioned.next.length})
              </h2>
              {partitioned.next.length > 0 ? (
                <ul className="space-y-3">
                  {partitioned.next.map((entry) => renderCard(entry, "next"))}
                </ul>
              ) : (
                <p className="text-sm text-[var(--color-muted)]">—</p>
              )}
            </section>

            <section aria-labelledby="dawat-run-later">
              <h2
                id="dawat-run-later"
                className="text-lg font-bold text-[var(--color-text)] mb-2"
              >
                {copy.dawat.laterSectionTitle} ({partitioned.later.length})
              </h2>
              {partitioned.later.length > 0 ? (
                <ul className="space-y-3">
                  {partitioned.later.map((entry) => renderCard(entry, "later"))}
                </ul>
              ) : (
                <p className="text-sm text-[var(--color-muted)]">—</p>
              )}
            </section>
          </div>
        )}

        {partitioned.done.length > 0 && (
          <section aria-labelledby="dawat-run-done" className="pt-2 border-t border-[var(--color-border)]">
            <h2
              id="dawat-run-done"
              className="text-sm font-semibold text-[var(--color-muted)] mb-2"
            >
              {copy.dawat.completedSectionTitle} ({partitioned.done.length})
            </h2>
            <ul className="space-y-1 text-sm text-[var(--color-muted)]">
              {partitioned.done.map((entry) => (
                <li key={entry.key}>
                  ✓ {entry.item.recipe_title} · Step {entry.item.step_position}:{" "}
                  {entry.item.step_title}
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </main>
  );
}
