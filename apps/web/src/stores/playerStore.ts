"use client";

import { create } from "zustand";

export interface PlayerState {
  recipeId: string | null;
  recipeSlug: string | null;
  recipeTitle: string | null;
  stepIndex: number;
  totalSteps: number;
  positionMs: number;
  durationMs: number;
  playing: boolean;
  speed: number;
  loadRecipe: (input: {
    recipeId: string;
    recipeSlug: string;
    recipeTitle: string;
    stepIndex?: number;
    totalSteps: number;
  }) => void;
  setPlaying: (playing: boolean) => void;
  setPositionMs: (ms: number, durationMs?: number) => void;
  setStepIndex: (stepIndex: number) => void;
  setSpeed: (speed: number) => void;
  closePlayer: () => void;
}

export const usePlayerStore = create<PlayerState>()((set) => ({
  recipeId: null,
  recipeSlug: null,
  recipeTitle: null,
  stepIndex: 0,
  totalSteps: 0,
  positionMs: 0,
  durationMs: 0,
  playing: false,
  speed: 1,
  loadRecipe: (input) =>
    set({
      recipeId: input.recipeId,
      recipeSlug: input.recipeSlug,
      recipeTitle: input.recipeTitle,
      stepIndex: input.stepIndex ?? 0,
      totalSteps: input.totalSteps,
      positionMs: 0,
      playing: false,
    }),
  setPlaying: (playing) => set({ playing }),
  setPositionMs: (positionMs, durationMs) =>
    set((state) => ({
      positionMs,
      durationMs: durationMs ?? state.durationMs,
    })),
  setStepIndex: (stepIndex) => set({ stepIndex, positionMs: 0 }),
  setSpeed: (speed) => set({ speed }),
  closePlayer: () =>
    set({
      recipeId: null,
      recipeSlug: null,
      recipeTitle: null,
      stepIndex: 0,
      totalSteps: 0,
      positionMs: 0,
      durationMs: 0,
      playing: false,
    }),
}));
