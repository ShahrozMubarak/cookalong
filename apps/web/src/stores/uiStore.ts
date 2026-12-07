"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

export interface UiState {
  activeSheet: string | null;
  creditsModalOpen: boolean;
  installSheetOpen: boolean;
  textSize: "normal" | "large" | "xl";
  reducedMotionOverride: boolean | null;
  alwaysShowTranscript: boolean;
  hapticsEnabled: boolean;
  chimeVolume: number;
  openSheet: (sheet: string | null) => void;
  setCreditsModalOpen: (open: boolean) => void;
  setInstallSheetOpen: (open: boolean) => void;
  setTextSize: (size: "normal" | "large" | "xl") => void;
  setReducedMotionOverride: (val: boolean | null) => void;
  setAlwaysShowTranscript: (val: boolean) => void;
  setHapticsEnabled: (val: boolean) => void;
  setChimeVolume: (vol: number) => void;
}

export const useUiStore = create<UiState>()(
  persist(
    (set) => ({
      activeSheet: null,
      creditsModalOpen: false,
      installSheetOpen: false,
      textSize: "normal",
      reducedMotionOverride: null,
      alwaysShowTranscript: true,
      hapticsEnabled: true,
      chimeVolume: 0.8,
      openSheet: (activeSheet) => set({ activeSheet }),
      setCreditsModalOpen: (creditsModalOpen) => set({ creditsModalOpen }),
      setInstallSheetOpen: (installSheetOpen) => set({ installSheetOpen }),
      setTextSize: (textSize) => set({ textSize }),
      setReducedMotionOverride: (reducedMotionOverride) => set({ reducedMotionOverride }),
      setAlwaysShowTranscript: (alwaysShowTranscript) => set({ alwaysShowTranscript }),
      setHapticsEnabled: (hapticsEnabled) => set({ hapticsEnabled }),
      setChimeVolume: (chimeVolume) => set({ chimeVolume }),
    }),
    {
      name: "cookalong.ui.v1",
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        textSize: state.textSize,
        reducedMotionOverride: state.reducedMotionOverride,
        alwaysShowTranscript: state.alwaysShowTranscript,
        hapticsEnabled: state.hapticsEnabled,
        chimeVolume: state.chimeVolume,
      }),
    },
  ),
);
