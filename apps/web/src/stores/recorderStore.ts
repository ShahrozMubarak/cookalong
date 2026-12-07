"use client";

import { create } from "zustand";

export type RecorderStatus = "idle" | "recording" | "paused" | "review";

export interface RecorderState {
  status: RecorderStatus;
  deviceId: string | null;
  level: number;
  chunksCount: number;
  elapsedMs: number;
  setStatus: (status: RecorderStatus) => void;
  setDeviceId: (deviceId: string | null) => void;
  setMeter: (level: number, elapsedMs: number, chunksCount: number) => void;
  reset: () => void;
}

export const useRecorderStore = create<RecorderState>()((set) => ({
  status: "idle",
  deviceId: null,
  level: 0,
  chunksCount: 0,
  elapsedMs: 0,
  setStatus: (status) => set({ status }),
  setDeviceId: (deviceId) => set({ deviceId }),
  setMeter: (level, elapsedMs, chunksCount) => set({ level, elapsedMs, chunksCount }),
  reset: () => set({ status: "idle", level: 0, chunksCount: 0, elapsedMs: 0 }),
}));
