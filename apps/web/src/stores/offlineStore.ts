"use client";

import { create } from "zustand";

export interface DownloadEntry {
  recipeId: string;
  title: string;
  tier: "lite" | "standard";
  bytes: number;
  progress: number;
  status: "queued" | "downloading" | "ready" | "update_available" | "failed";
  versionNo?: number;
  error?: string;
}

export interface OfflineState {
  online: boolean;
  swUpdateWaiting: boolean;
  installPromptAvailable: boolean;
  downloads: Record<string, DownloadEntry>;
  storageUsedBytes: number;
  storageQuotaBytes: number;
  storagePersisted: boolean;
  setOnline: (online: boolean) => void;
  setSwUpdateWaiting: (waiting: boolean) => void;
  setInstallPromptAvailable: (available: boolean) => void;
  upsertDownload: (entry: DownloadEntry) => void;
  removeDownload: (recipeId: string) => void;
  setStorageEstimate: (used: number, quota: number) => void;
  setStorageStats: (used: number, quota: number, persisted: boolean) => void;
}

export const useOfflineStore = create<OfflineState>()((set) => ({
  online: true,
  swUpdateWaiting: false,
  installPromptAvailable: false,
  downloads: {},
  storageUsedBytes: 0,
  storageQuotaBytes: 0,
  storagePersisted: false,
  setOnline: (online) => set({ online }),
  setSwUpdateWaiting: (swUpdateWaiting) => set({ swUpdateWaiting }),
  setInstallPromptAvailable: (installPromptAvailable) => set({ installPromptAvailable }),
  upsertDownload: (entry) =>
    set((state) => ({
      downloads: { ...state.downloads, [entry.recipeId]: entry },
    })),
  removeDownload: (recipeId) =>
    set((state) => {
      const next = { ...state.downloads };
      delete next[recipeId];
      return { downloads: next };
    }),
  setStorageEstimate: (storageUsedBytes, storageQuotaBytes) =>
    set({ storageUsedBytes, storageQuotaBytes }),
  setStorageStats: (storageUsedBytes, storageQuotaBytes, storagePersisted) =>
    set({ storageUsedBytes, storageQuotaBytes, storagePersisted }),
}));
