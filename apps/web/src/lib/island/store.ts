"use client";

import { create } from "zustand";
import type { ToastItem } from "@cookalong/ui";
import {
  ISLAND_PRIORITY,
  type IslandActivity,
  type IslandActivityData,
  type IslandKind,
  type IslandPresentation,
  type IslandShowInput,
} from "./types";

const MAX_QUEUE = 3;
const DEFAULT_EPHEMERAL_MS = 3000;

interface QueuedEntry {
  activity: IslandActivity;
  remainingMs: number;
  startedAt: number | null;
}

export interface IslandStoreState {
  activities: Record<string, IslandActivity>;
  queue: QueuedEntry[];
  expanded: "none" | "medium" | "large";
  hoverPaused: boolean;
  focusNonce: number;
}

let activeQueueTimer: ReturnType<typeof setTimeout> | null = null;
let sequenceCounter = 0;

function nextTimestamp(): number {
  sequenceCounter += 1;
  return Date.now() * 1000 + (sequenceCounter % 1000);
}

function isEphemeralKind(kind: IslandKind): boolean {
  return kind === "toast" || kind === "notification";
}

function clearQueueTimer(): void {
  if (activeQueueTimer !== null) {
    clearTimeout(activeQueueTimer);
    activeQueueTimer = null;
  }
}

export const useIslandStore = create<IslandStoreState>(() => ({
  activities: {},
  queue: [],
  expanded: "none",
  hoverPaused: false,
  focusNonce: 0,
}));

function syncQueueTimer(): void {
  clearQueueTimer();
  const state = useIslandStore.getState();
  const head = state.queue[0];
  if (!head || state.hoverPaused || head.remainingMs <= 0) return;

  const headId = head.activity.id;
  const startedAt = Date.now();
  useIslandStore.setState((prev) => ({
    queue: prev.queue.map((entry, idx) =>
      idx === 0 ? { ...entry, startedAt } : entry,
    ),
  }));

  activeQueueTimer = setTimeout(() => {
    activeQueueTimer = null;
    island.end(headId);
  }, head.remainingMs);
}

export function computeIslandPresentation(state: IslandStoreState): IslandPresentation {
  const activeList = Object.values(state.activities);
  const headActivity = state.queue[0]?.activity ?? null;
  const combined = headActivity ? [...activeList, headActivity] : [...activeList];

  if (combined.length === 0) {
    return {
      size: "hidden",
      primary: null,
      secondary: null,
      items: [],
      overflowCount: 0,
    };
  }

  combined.sort((a, b) => {
    if (b.priority !== a.priority) return b.priority - a.priority;
    return b.createdAt - a.createdAt;
  });

  const primary = combined[0]!;
  const secondary = combined[1] ?? null;

  if (state.expanded === "large" || primary.data.preferredSize === "large") {
    return {
      size: "large",
      primary,
      secondary,
      items: combined,
      overflowCount: Math.max(0, combined.length - 1),
    };
  }

  if (primary.kind === "alert") {
    return {
      size: "alert",
      primary,
      secondary,
      items: combined,
      overflowCount: Math.max(0, combined.length - 1),
    };
  }

  if (
    state.expanded === "medium" ||
    primary.kind === "notification" ||
    primary.kind === "toast" ||
    primary.data.preferredSize === "medium"
  ) {
    return {
      size: "medium",
      primary,
      secondary,
      items: combined,
      overflowCount: Math.max(0, combined.length - 1),
    };
  }

  if (combined.length === 1 && primary.kind === "idle") {
    return {
      size: "idle",
      primary,
      secondary: null,
      items: combined,
      overflowCount: 0,
    };
  }

  if (combined.length === 2 && secondary) {
    return {
      size: "split",
      primary,
      secondary,
      items: combined,
      overflowCount: 0,
    };
  }

  if (combined.length > 2) {
    return {
      size: "compact",
      primary,
      secondary,
      items: combined,
      overflowCount: combined.length - 1,
    };
  }

  return {
    size: "compact",
    primary,
    secondary: null,
    items: combined,
    overflowCount: 0,
  };
}

export const island = {
  show(input: IslandShowInput): string {
    const priority = input.priority ?? ISLAND_PRIORITY[input.kind];
    const activity: IslandActivity = {
      id: input.id,
      kind: input.kind,
      priority,
      createdAt: nextTimestamp(),
      data: input.data,
    };

    if (isEphemeralKind(input.kind)) {
      const durationMs = input.data.autoDismissMs ?? DEFAULT_EPHEMERAL_MS;
      useIslandStore.setState((state) => {
        const existingIndex = state.queue.findIndex((entry) => entry.activity.id === input.id);
        const working = [...state.queue];
        if (existingIndex >= 0) {
          working[existingIndex] = { activity, remainingMs: durationMs, startedAt: null };
        } else {
          if (working.length >= MAX_QUEUE) {
            // Evict the oldest item among the lowest priority entries
            let evictIdx = 0;
            for (let i = 1; i < working.length; i += 1) {
              const curr = working[i]!.activity;
              const best = working[evictIdx]!.activity;
              if (
                curr.priority < best.priority ||
                (curr.priority === best.priority && curr.createdAt < best.createdAt)
              ) {
                evictIdx = i;
              }
            }
            working.splice(evictIdx, 1);
          }
          working.push({ activity, remainingMs: durationMs, startedAt: null });
        }
        working.sort((a, b) => {
          if (b.activity.priority !== a.activity.priority) {
            return b.activity.priority - a.activity.priority;
          }
          return a.activity.createdAt - b.activity.createdAt;
        });
        return { queue: working };
      });
      syncQueueTimer();
      return input.id;
    }

    useIslandStore.setState((state) => ({
      activities: {
        ...state.activities,
        [input.id]: activity,
      },
    }));
    return input.id;
  },

  update(id: string, patch: Partial<IslandActivityData> & { kind?: IslandKind; priority?: number }): void {
    const { kind, priority, ...dataPatch } = patch;
    let touchedQueue = false;
    useIslandStore.setState((state) => {
      const existing = state.activities[id];
      if (existing) {
        const nextKind = kind ?? existing.kind;
        const nextPriority = priority ?? (kind ? ISLAND_PRIORITY[kind] : existing.priority);
        return {
          activities: {
            ...state.activities,
            [id]: {
              ...existing,
              kind: nextKind,
              priority: nextPriority,
              data: { ...existing.data, ...dataPatch },
            },
          },
        };
      }

      const idx = state.queue.findIndex((entry) => entry.activity.id === id);
      if (idx < 0) return state;
      touchedQueue = true;
      const current = state.queue[idx]!;
      const nextKind = kind ?? current.activity.kind;
      const nextPriority = priority ?? (kind ? ISLAND_PRIORITY[kind] : current.activity.priority);
      const nextQueue = state.queue.map((entry, i) =>
        i === idx
          ? {
              ...entry,
              remainingMs: dataPatch.autoDismissMs ?? entry.remainingMs,
              activity: {
                ...entry.activity,
                kind: nextKind,
                priority: nextPriority,
                data: { ...entry.activity.data, ...dataPatch },
              },
            }
          : entry,
      );
      return { queue: nextQueue };
    });
    if (touchedQueue) {
      syncQueueTimer();
    }
  },

  end(id: string): void {
    let headChanged = false;
    useIslandStore.setState((state) => {
      const hadActivity = Boolean(state.activities[id]);
      const headId = state.queue[0]?.activity.id;
      const nextQueue = state.queue.filter((entry) => entry.activity.id !== id);
      if (headId === id) {
        headChanged = true;
      }
      if (!hadActivity && nextQueue.length === state.queue.length) {
        return state;
      }
      const nextActivities = { ...state.activities };
      delete nextActivities[id];
      const nextRemaining = Object.keys(nextActivities).length + nextQueue.length;
      return {
        activities: nextActivities,
        queue: nextQueue,
        expanded: nextRemaining === 0 ? "none" : state.expanded,
      };
    });
    if (headChanged) {
      syncQueueTimer();
    }
  },

  showToast(toast: ToastItem): string {
    return island.show({
      id: toast.id,
      kind: "toast",
      data: {
        title: toast.title,
        subtitle: toast.description,
        tone: toast.tone,
        undoLabel: toast.undoLabel,
        onUndo: toast.onUndo,
      },
    });
  },

  expand(size: "medium" | "large" = "medium"): void {
    useIslandStore.setState({ expanded: size });
  },

  collapse(): void {
    useIslandStore.setState({ expanded: "none" });
  },

  dismissCurrent(): void {
    const state = useIslandStore.getState();
    const pres = computeIslandPresentation(state);
    if (!pres.primary) return;

    if (pres.primary.data.onDismiss) {
      pres.primary.data.onDismiss();
    }

    if (isEphemeralKind(pres.primary.kind) || pres.primary.kind === "alert") {
      island.end(pres.primary.id);
      return;
    }

    if (state.expanded !== "none") {
      useIslandStore.setState({ expanded: "none" });
    }
  },

  setHoverPaused(paused: boolean): void {
    const state = useIslandStore.getState();
    if (state.hoverPaused === paused) return;

    if (paused) {
      clearQueueTimer();
      const head = state.queue[0];
      if (head && head.startedAt !== null) {
        const elapsed = Math.max(0, Date.now() - head.startedAt);
        const remaining = Math.max(0, head.remainingMs - elapsed);
        useIslandStore.setState({
          hoverPaused: true,
          queue: state.queue.map((entry, idx) =>
            idx === 0 ? { ...entry, remainingMs: remaining, startedAt: null } : entry,
          ),
        });
        return;
      }
      useIslandStore.setState({ hoverPaused: true });
      return;
    }

    useIslandStore.setState({ hoverPaused: false });
    syncQueueTimer();
  },

  requestFocus(): void {
    useIslandStore.setState((state) => ({ focusNonce: state.focusNonce + 1 }));
  },

  clearAll(): void {
    clearQueueTimer();
    useIslandStore.setState({
      activities: {},
      queue: [],
      expanded: "none",
      hoverPaused: false,
    });
  },
};

export function useIsland() {
  const activities = useIslandStore((s) => s.activities);
  const queue = useIslandStore((s) => s.queue);
  const expanded = useIslandStore((s) => s.expanded);
  const hoverPaused = useIslandStore((s) => s.hoverPaused);
  const focusNonce = useIslandStore((s) => s.focusNonce);

  const presentation = computeIslandPresentation({
    activities,
    queue,
    expanded,
    hoverPaused,
    focusNonce,
  });

  return {
    presentation,
    expanded,
    hoverPaused,
    queuedCount: queue.length,
    show: island.show,
    update: island.update,
    end: island.end,
    expand: island.expand,
    collapse: island.collapse,
    dismissCurrent: island.dismissCurrent,
    clearAll: island.clearAll,
  };
}
