"use client";

import { useEffect, useRef, useState } from "react";
import { copy } from "@cookalong/config";
import {
  computeRemainingMs,
  formatTimerMs,
  needsBackgroundTimerWarning,
  pauseTimer,
  resumeTimer,
} from "@/lib/cooking/timers";
import { useCookingStore } from "@/stores/cookingStore";
import { useOfflineStore } from "@/stores/offlineStore";
import { usePlayerStore } from "@/stores/playerStore";
import { useUploadStore } from "@/stores/uploadStore";
import {
  closeTimerPiP,
  isDocumentPiPSupported,
  isTimerPiPOpen,
  openTimerPiP,
} from "./pipTimer";
import { island } from "./store";

const BG_NOTICE_STORAGE_KEY = "cookalong.timer_bg_notice.v1";

export function IslandActivitySync() {
  const timers = useCookingStore((s) => s.timers);
  const upsertTimer = useCookingStore((s) => s.upsertTimer);
  const removeTimer = useCookingStore((s) => s.removeTimer);

  const playerRecipeId = usePlayerStore((s) => s.recipeId);
  const playerTitle = usePlayerStore((s) => s.recipeTitle);
  const playerStepIndex = usePlayerStore((s) => s.stepIndex);
  const playerTotalSteps = usePlayerStore((s) => s.totalSteps);
  const playerPlaying = usePlayerStore((s) => s.playing);
  const setPlayerPlaying = usePlayerStore((s) => s.setPlaying);
  const setPlayerStepIndex = usePlayerStore((s) => s.setStepIndex);
  const closePlayer = usePlayerStore((s) => s.closePlayer);

  const uploadItems = useUploadStore((s) => s.items);
  const downloads = useOfflineStore((s) => s.downloads);
  const online = useOfflineStore((s) => s.online);

  const [tick, setTick] = useState(0);
  const [pipOpenTimerId, setPipOpenTimerId] = useState<string | null>(null);

  const timerIdsRef = useRef<Set<string>>(new Set());
  const bgWarnedRef = useRef(false);
  const playedRecipeRef = useRef<string | null>(null);
  const prevDownloadsStatusRef = useRef<Record<string, string>>({});
  const prevOnlineRef = useRef<boolean | null>(null);

  const hasActiveCountdown = timers.some(
    (t) => t.pausedRemainingMs === null && computeRemainingMs(t, Date.now()) > 0,
  );

  // Tick every second only while at least one unpaused timer is running
  useEffect(() => {
    if (!hasActiveCountdown) return;
    const id = setInterval(() => {
      setTick((n) => n + 1);
    }, 1000);
    return () => clearInterval(id);
  }, [hasActiveCountdown]);

  // Sync cooking timers -> Island + optional Document PiP + one-time background warning
  useEffect(() => {
    const now = Date.now();
    const nextIds = new Set<string>();
    const pipSupported = isDocumentPiPSupported();

    if (timers.length > 0 && !bgWarnedRef.current) {
      let alreadyWarned = false;
      try {
        alreadyWarned = window.localStorage.getItem(BG_NOTICE_STORAGE_KEY) === "1";
      } catch {
        // ignore storage errors
      }
      if (!alreadyWarned && needsBackgroundTimerWarning()) {
        bgWarnedRef.current = true;
        try {
          window.localStorage.setItem(BG_NOTICE_STORAGE_KEY, "1");
        } catch {
          // ignore storage errors
        }
        island.show({
          id: "timer-bg-notice",
          kind: "toast",
          data: {
            title: copy.island.backgroundTimerNotice,
            tone: "info",
            autoDismissMs: 3000,
          },
        });
      }
    }

    for (const timer of timers) {
      const activityId = `timer:${timer.id}`;
      nextIds.add(activityId);
      const remainingMs = computeRemainingMs(timer, now);
      const isDone = remainingMs === 0;
      const isPaused = timer.pausedRemainingMs !== null;

      island.show({
        id: activityId,
        kind: isDone ? "alert" : "timer-running",
        data: {
          title: isDone ? `${timer.label} · ${copy.island.timerDoneLabel}` : timer.label,
          subtitle: isDone ? copy.island.timerDoneLabel : undefined,
          remainingText: formatTimerMs(remainingMs),
          paused: isPaused,
          pipActive: pipOpenTimerId === timer.id && isTimerPiPOpen(),
          onPauseToggle: isDone
            ? undefined
            : () => {
                const current = useCookingStore.getState().timers.find((t) => t.id === timer.id);
                if (!current) return;
                upsertTimer(
                  current.pausedRemainingMs !== null
                    ? resumeTimer(current, Date.now())
                    : pauseTimer(current, Date.now()),
                );
              },
          onCancel: () => {
            if (pipOpenTimerId === timer.id) {
              closeTimerPiP();
              setPipOpenTimerId(null);
            }
            removeTimer(timer.id);
          },
          onDismiss: () => {
            if (pipOpenTimerId === timer.id) {
              closeTimerPiP();
              setPipOpenTimerId(null);
            }
            removeTimer(timer.id);
          },
          onPipToggle: pipSupported
            ? () => {
                if (pipOpenTimerId === timer.id && isTimerPiPOpen()) {
                  closeTimerPiP();
                  setPipOpenTimerId(null);
                  return;
                }
                void openTimerPiP(
                  () => {
                    const live = useCookingStore
                      .getState()
                      .timers.find((t) => t.id === timer.id);
                    if (!live) return null;
                    const rem = computeRemainingMs(live, Date.now());
                    return {
                      label: live.label,
                      remainingText: formatTimerMs(rem),
                      done: rem === 0,
                    };
                  },
                  () => setPipOpenTimerId(null),
                ).then((opened) => {
                  if (opened) setPipOpenTimerId(timer.id);
                });
              }
            : undefined,
        },
      });
    }

    for (const prevId of timerIdsRef.current) {
      if (!nextIds.has(prevId)) {
        island.end(prevId);
      }
    }
    timerIdsRef.current = nextIds;
  }, [tick, timers, upsertTimer, removeTimer, pipOpenTimerId]);

  // Sync audio now-playing -> Island (stays calm until Play begins for current recipe)
  useEffect(() => {
    if (!playerRecipeId) {
      playedRecipeRef.current = null;
      island.end("activity:audio");
      return;
    }

    if (playerPlaying) {
      playedRecipeRef.current = playerRecipeId;
    }

    if (!playerPlaying && playedRecipeRef.current !== playerRecipeId) {
      island.end("activity:audio");
      return;
    }

    const total = Math.max(1, playerTotalSteps);
    const stepNum = Math.min(total, Math.max(1, playerStepIndex + 1));

    island.show({
      id: "activity:audio",
      kind: "audio-playing",
      data: {
        title: playerTitle ?? copy.brandName,
        subtitle: `Step ${stepNum} / ${total}`,
        remainingText: `Step ${stepNum}`,
        paused: !playerPlaying,
        onPlayToggle: () => setPlayerPlaying(!usePlayerStore.getState().playing),
        onPrev:
          playerStepIndex > 0 ? () => setPlayerStepIndex(playerStepIndex - 1) : undefined,
        onNext:
          playerStepIndex < total - 1
            ? () => setPlayerStepIndex(playerStepIndex + 1)
            : undefined,
        onView: () => {
          if (typeof window !== "undefined") {
            window.location.assign(`/cook/${playerRecipeId}?step=${stepNum}`);
          }
        },
        onDismiss: () => closePlayer(),
      },
    });
  }, [
    playerRecipeId,
    playerTitle,
    playerStepIndex,
    playerTotalSteps,
    playerPlaying,
    setPlayerPlaying,
    setPlayerStepIndex,
    closePlayer,
  ]);

  // Sync active upload queue -> Island progress ring
  useEffect(() => {
    const active = uploadItems.filter(
      (item) => item.status === "queued" || item.status === "uploading",
    );
    if (active.length === 0) {
      island.end("activity:upload");
      return;
    }
    const avgPct = Math.round(
      active.reduce((sum, item) => sum + item.progressPct, 0) / active.length,
    );
    const first = active[0]!;
    island.show({
      id: "activity:upload",
      kind: "progress",
      data: {
        title: active.length > 1 ? `${first.fileName} (+${active.length - 1})` : first.fileName,
        subtitle: `${avgPct}%`,
        progress: avgPct,
      },
    });
  }, [uploadItems]);

  // Sync offline downloads -> Island progress ring & completion toast
  useEffect(() => {
    const entries = Object.values(downloads);
    const active = entries.filter(
      (entry) => entry.status === "downloading" || entry.status === "queued",
    );

    if (active.length > 0) {
      const first = active[0]!;
      const avgPct = Math.round(
        active.reduce((sum, item) => sum + Math.max(0, Math.min(100, item.progress)), 0) /
          active.length,
      );
      island.show({
        id: "activity:download",
        kind: "progress",
        data: {
          title: first.title,
          subtitle: `${avgPct}%`,
          progress: avgPct,
        },
      });
    } else {
      island.end("activity:download");
    }

    const prevStatuses = prevDownloadsStatusRef.current;
    for (const entry of entries) {
      const prev = prevStatuses[entry.recipeId];
      if ((prev === "downloading" || prev === "queued") && entry.status === "ready") {
        island.show({
          id: `download-ready:${entry.recipeId}`,
          kind: "toast",
          data: {
            title: copy.island.downloadReadyTitle,
            subtitle: entry.title,
            tone: "success",
            autoDismissMs: 3000,
          },
        });
      }
    }

    const nextMap: Record<string, string> = {};
    for (const entry of entries) {
      nextMap[entry.recipeId] = entry.status;
    }
    prevDownloadsStatusRef.current = nextMap;
  }, [downloads]);

  // Sync online/offline transitions -> Island toast
  useEffect(() => {
    if (prevOnlineRef.current === null) {
      prevOnlineRef.current = online;
      return;
    }
    if (prevOnlineRef.current === online) return;
    prevOnlineRef.current = online;

    island.show({
      id: "activity:connectivity",
      kind: "toast",
      data: {
        title: online ? copy.island.backOnlineNotice : copy.common.offlineNotice,
        tone: online ? "success" : "error",
        autoDismissMs: 3000,
      },
    });
  }, [online]);

  return null;
}
