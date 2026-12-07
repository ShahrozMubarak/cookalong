"use client";

import { create } from "zustand";

export type UploadItemStatus = "queued" | "uploading" | "paused" | "failed" | "done" | "cancelled";

export interface UploadQueueItem {
  id: string;
  fileName: string;
  kind: "audio" | "image";
  progressPct: number;
  status: UploadItemStatus;
  error: string | null;
  mediaId: string | null;
  stepId: string | null;
}

interface UploadStoreState {
  items: UploadQueueItem[];
  drawerOpen: boolean;
  retryHandlers: Record<string, () => void>;
  abortHandlers: Record<string, () => void>;
  setDrawerOpen: (open: boolean) => void;
  enqueue: (
    item: Omit<UploadQueueItem, "progressPct" | "status" | "error" | "mediaId">,
    handlers?: { onRetry?: () => void; onAbort?: () => void },
  ) => void;
  setAbortHandler: (id: string, onAbort: () => void) => void;
  updateProgress: (id: string, progressPct: number) => void;
  setStatus: (
    id: string,
    status: UploadItemStatus,
    extra?: { error?: string | null; mediaId?: string | null; progressPct?: number },
  ) => void;
  pause: (id: string) => void;
  resume: (id: string) => void;
  cancel: (id: string) => void;
  retry: (id: string) => void;
  clearCompleted: () => void;
  reset: () => void;
}

export const useUploadStore = create<UploadStoreState>((set, get) => ({
  items: [],
  drawerOpen: false,
  retryHandlers: {},
  abortHandlers: {},
  setDrawerOpen: (drawerOpen) => set({ drawerOpen }),
  enqueue: (item, handlers) =>
    set((state) => ({
      drawerOpen: state.drawerOpen,
      items: [
        {
          ...item,
          progressPct: 0,
          status: "queued",
          error: null,
          mediaId: null,
        },
        ...state.items.filter((x) => x.id !== item.id),
      ],
      retryHandlers: handlers?.onRetry
        ? { ...state.retryHandlers, [item.id]: handlers.onRetry }
        : state.retryHandlers,
      abortHandlers: handlers?.onAbort
        ? { ...state.abortHandlers, [item.id]: handlers.onAbort }
        : state.abortHandlers,
    })),
  setAbortHandler: (id, onAbort) =>
    set((state) => ({
      abortHandlers: { ...state.abortHandlers, [id]: onAbort },
    })),
  updateProgress: (id, progressPct) =>
    set((state) => ({
      items: state.items.map((x) =>
        x.id === id ? { ...x, progressPct: Math.max(0, Math.min(100, progressPct)) } : x,
      ),
    })),
  setStatus: (id, status, extra) =>
    set((state) => ({
      items: state.items.map((x) =>
        x.id === id
          ? {
              ...x,
              status,
              error: extra?.error !== undefined ? extra.error : x.error,
              mediaId: extra?.mediaId !== undefined ? extra.mediaId : x.mediaId,
              progressPct: extra?.progressPct !== undefined ? extra.progressPct : x.progressPct,
            }
          : x,
      ),
    })),
  pause: (id) => {
    get().abortHandlers[id]?.();
    set((state) => ({
      items: state.items.map((x) => (x.id === id ? { ...x, status: "paused" } : x)),
    }));
  },
  resume: (id) => {
    set((state) => ({
      items: state.items.map((x) => (x.id === id ? { ...x, status: "queued", error: null } : x)),
    }));
    get().retryHandlers[id]?.();
  },
  cancel: (id) => {
    get().abortHandlers[id]?.();
    set((state) => ({
      items: state.items.map((x) => (x.id === id ? { ...x, status: "cancelled" } : x)),
    }));
  },
  retry: (id) => {
    set((state) => ({
      items: state.items.map((x) =>
        x.id === id ? { ...x, status: "queued", error: null, progressPct: 0 } : x,
      ),
    }));
    get().retryHandlers[id]?.();
  },
  clearCompleted: () =>
    set((state) => ({
      items: state.items.filter((x) => x.status !== "done" && x.status !== "cancelled"),
    })),
  reset: () => set({ items: [], drawerOpen: false, retryHandlers: {}, abortHandlers: {} }),
}));
