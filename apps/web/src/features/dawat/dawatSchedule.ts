import type { paths } from "@cookalong/client";

export type DawatPlanPreview =
  paths["/v1/dawat/plan"]["post"]["responses"]["200"]["content"]["application/json"];

export type DawatPlanRecord =
  paths["/v1/dawat/plans/{id}"]["get"]["responses"]["200"]["content"]["application/json"];

export type DawatTimelineItem = DawatPlanPreview["timeline"][number];

export interface RunPartitionedItem {
  key: string;
  item: DawatTimelineItem;
  effectiveAtMs: number;
  effectiveFinishMs: number;
  snoozedMin: number;
}

export interface PartitionedTimeline {
  now: RunPartitionedItem[];
  next: RunPartitionedItem[];
  later: RunPartitionedItem[];
  done: RunPartitionedItem[];
}

export function getDawatItemKey(item: DawatTimelineItem, index: number): string {
  return `${item.recipe_id}:${item.step_id}:${item.at_offset_min}:${index}`;
}

export function formatTMinus(offsetMin: number): string {
  if (offsetMin === 0) return "T-0 min";
  if (offsetMin < 0) return `T-${Math.abs(offsetMin)} min`;
  return `T+${offsetMin} min`;
}

export function formatClockTime(isoOrMs: string | number): string {
  const ms = typeof isoOrMs === "number" ? isoOrMs : Date.parse(isoOrMs);
  if (!Number.isFinite(ms)) return "--:--";
  return new Date(ms).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

export function formatLocalDateTimeValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function partitionRunTimeline(
  timeline: DawatTimelineItem[],
  nowMs: number,
  doneKeys: ReadonlySet<string>,
  snoozeMinByKey: ReadonlyMap<string, number>,
): PartitionedTimeline {
  const now: RunPartitionedItem[] = [];
  const next: RunPartitionedItem[] = [];
  const later: RunPartitionedItem[] = [];
  const done: RunPartitionedItem[] = [];

  timeline.forEach((item, index) => {
    const key = getDawatItemKey(item, index);
    const snoozedMin = snoozeMinByKey.get(key) ?? 0;
    const baseAt = Date.parse(item.at_iso);
    const baseFinish = Date.parse(item.finish_iso);
    const effectiveAtMs = (Number.isFinite(baseAt) ? baseAt : nowMs) + snoozedMin * 60_000;
    const effectiveFinishMs = (Number.isFinite(baseFinish) ? baseFinish : effectiveAtMs + item.duration_sec * 1000) + snoozedMin * 60_000;

    const wrapped: RunPartitionedItem = {
      key,
      item,
      effectiveAtMs,
      effectiveFinishMs,
      snoozedMin,
    };

    if (doneKeys.has(key)) {
      done.push(wrapped);
    } else if (effectiveAtMs <= nowMs + 2 * 60_000) {
      now.push(wrapped);
    } else if (effectiveAtMs <= nowMs + 15 * 60_000) {
      next.push(wrapped);
    } else {
      later.push(wrapped);
    }
  });

  now.sort((a, b) => a.effectiveAtMs - b.effectiveAtMs);
  next.sort((a, b) => a.effectiveAtMs - b.effectiveAtMs);
  later.sort((a, b) => a.effectiveAtMs - b.effectiveAtMs);

  return { now, next, later, done };
}
