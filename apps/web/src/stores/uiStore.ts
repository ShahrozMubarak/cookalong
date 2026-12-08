"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

export type ThemePreference = "system" | "light" | "dark";
export type ResolvedTheme = "light" | "dark";

export const THEME_STORAGE_KEY = "cookalong.theme.v1";

export function resolveEffectiveTheme(
  preference: ThemePreference,
  systemPrefersDark = false,
): ResolvedTheme {
  if (preference === "dark") return "dark";
  if (preference === "light") return "light";
  return systemPrefersDark ? "dark" : "light";
}

export interface UiState {
  activeSheet: string | null;
  creditsModalOpen: boolean;
  installSheetOpen: boolean;
  textSize: "normal" | "large" | "xl";
  reducedMotionOverride: boolean | null;
  alwaysShowTranscript: boolean;
  hapticsEnabled: boolean;
  chimeVolume: number;
  themePreference: ThemePreference;
  cordSoundEnabled: boolean;
  kitchenMode: boolean;
  openSheet: (sheet: string | null) => void;
  setCreditsModalOpen: (open: boolean) => void;
  setInstallSheetOpen: (open: boolean) => void;
  setTextSize: (size: "normal" | "large" | "xl") => void;
  setReducedMotionOverride: (val: boolean | null) => void;
  setAlwaysShowTranscript: (val: boolean) => void;
  setHapticsEnabled: (val: boolean) => void;
  setChimeVolume: (vol: number) => void;
  setThemePreference: (theme: ThemePreference) => void;
  setCordSoundEnabled: (enabled: boolean) => void;
  setKitchenMode: (enabled: boolean) => void;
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
      themePreference: "system",
      cordSoundEnabled: false,
      kitchenMode: false,
      openSheet: (activeSheet) => set({ activeSheet }),
      setCreditsModalOpen: (creditsModalOpen) => set({ creditsModalOpen }),
      setInstallSheetOpen: (installSheetOpen) => set({ installSheetOpen }),
      setTextSize: (textSize) => set({ textSize }),
      setReducedMotionOverride: (reducedMotionOverride) => set({ reducedMotionOverride }),
      setAlwaysShowTranscript: (alwaysShowTranscript) => set({ alwaysShowTranscript }),
      setHapticsEnabled: (hapticsEnabled) => set({ hapticsEnabled }),
      setChimeVolume: (chimeVolume) => set({ chimeVolume }),
      setThemePreference: (themePreference) => set({ themePreference }),
      setCordSoundEnabled: (cordSoundEnabled) => set({ cordSoundEnabled }),
      setKitchenMode: (kitchenMode) => set({ kitchenMode }),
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
        themePreference: state.themePreference,
        cordSoundEnabled: state.cordSoundEnabled,
      }),
    },
  ),
);
