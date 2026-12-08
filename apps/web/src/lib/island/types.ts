import type { ReactNode } from "react";

export type IslandKind =
  | "voice-listening"
  | "alert"
  | "audio-playing"
  | "timer-running"
  | "progress"
  | "notification"
  | "toast"
  | "idle";

export const ISLAND_PRIORITY: Record<IslandKind, number> = {
  "voice-listening": 80,
  alert: 70,
  "audio-playing": 60,
  "timer-running": 50,
  progress: 40,
  notification: 30,
  toast: 20,
  idle: 10,
};

export type IslandSize =
  | "hidden"
  | "idle"
  | "compact"
  | "split"
  | "medium"
  | "large"
  | "alert";

export interface IslandDimensions {
  width: number;
  height: number;
  borderRadius: number;
}

export const ISLAND_DIMENSIONS: Record<Exclude<IslandSize, "hidden">, IslandDimensions> = {
  idle: { width: 92, height: 32, borderRadius: 16 },
  compact: { width: 180, height: 36, borderRadius: 18 },
  split: { width: 264, height: 36, borderRadius: 18 },
  medium: { width: 340, height: 72, borderRadius: 36 },
  large: { width: 340, height: 168, borderRadius: 32 },
  alert: { width: 340, height: 72, borderRadius: 36 },
};

export interface IslandActivityData {
  title: string;
  subtitle?: string;
  badge?: string;
  timerLabel?: string;
  remainingText?: string;
  paused?: boolean;
  progress?: number;
  tone?: "info" | "success" | "error";
  avatarText?: string;
  undoLabel?: string;
  viewLabel?: string;
  preferredSize?: "compact" | "medium" | "large";
  autoDismissMs?: number;
  customContent?: ReactNode;
  onPauseToggle?: () => void;
  onCancel?: () => void;
  onPrev?: () => void;
  onPlayToggle?: () => void;
  onNext?: () => void;
  onView?: () => void;
  onUndo?: () => void;
  onDismiss?: () => void;
  onPipToggle?: () => void;
  pipActive?: boolean;
}

export interface IslandActivity {
  id: string;
  kind: IslandKind;
  priority: number;
  createdAt: number;
  data: IslandActivityData;
}

export interface IslandShowInput {
  id: string;
  kind: IslandKind;
  priority?: number;
  data: IslandActivityData;
}

export interface IslandPresentation {
  size: IslandSize;
  primary: IslandActivity | null;
  secondary: IslandActivity | null;
  items: IslandActivity[];
  overflowCount: number;
}
