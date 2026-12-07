"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

export interface ActiveTimer {
  id: string;
  label: string;
  endsAt: number;
  pausedRemainingMs: number | null;
}

export type UnitPreference = "metric" | "us" | "desi";

export interface CookingState {
  sessionId: string | null;
  recipeId: string | null;
  servings: number;
  currentStep: number;
  checkedIngredients: string[];
  timers: ActiveTimer[];
  autoAdvance: boolean;
  voiceEnabled: boolean;
  unitSystem: UnitPreference;
  startSession: (input: { sessionId: string; recipeId: string; servings: number; step?: number }) => void;
  setServings: (servings: number) => void;
  setStep: (step: number) => void;
  toggleIngredient: (ingredientId: string) => void;
  upsertTimer: (timer: ActiveTimer) => void;
  removeTimer: (id: string) => void;
  setAutoAdvance: (enabled: boolean) => void;
  setVoiceEnabled: (enabled: boolean) => void;
  setUnitSystem: (unit: UnitPreference) => void;
  clearCookingSession: () => void;
}

export const useCookingStore = create<CookingState>()(
  persist(
    (set) => ({
      sessionId: null,
      recipeId: null,
      servings: 4,
      currentStep: 1,
      checkedIngredients: [],
      timers: [],
      autoAdvance: true,
      voiceEnabled: false,
      unitSystem: "metric",
      startSession: (input) =>
        set({
          sessionId: input.sessionId,
          recipeId: input.recipeId,
          servings: input.servings,
          currentStep: input.step ?? 1,
          checkedIngredients: [],
          timers: [],
        }),
      setServings: (servings) => set({ servings: Math.max(1, servings) }),
      setStep: (currentStep) => set({ currentStep: Math.max(1, currentStep) }),
      toggleIngredient: (ingredientId) =>
        set((state) => {
          const exists = state.checkedIngredients.includes(ingredientId);
          return {
            checkedIngredients: exists
              ? state.checkedIngredients.filter((id) => id !== ingredientId)
              : [...state.checkedIngredients, ingredientId],
          };
        }),
      upsertTimer: (timer) =>
        set((state) => ({
          timers: [...state.timers.filter((t) => t.id !== timer.id), timer],
        })),
      removeTimer: (id) =>
        set((state) => ({
          timers: state.timers.filter((t) => t.id !== id),
        })),
      setAutoAdvance: (autoAdvance) => set({ autoAdvance }),
      setVoiceEnabled: (voiceEnabled) => set({ voiceEnabled }),
      setUnitSystem: (unitSystem) => set({ unitSystem }),
      clearCookingSession: () =>
        set({
          sessionId: null,
          recipeId: null,
          currentStep: 1,
          checkedIngredients: [],
          timers: [],
        }),
    }),
    {
      name: "cookalong.cooking.v1",
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        sessionId: state.sessionId,
        recipeId: state.recipeId,
        servings: state.servings,
        currentStep: state.currentStep,
        checkedIngredients: state.checkedIngredients,
        timers: state.timers,
        autoAdvance: state.autoAdvance,
        unitSystem: state.unitSystem,
      }),
    },
  ),
);
