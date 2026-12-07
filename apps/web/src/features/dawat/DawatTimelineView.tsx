"use client";

import { copy } from "@cookalong/config";
import { Badge } from "@cookalong/ui";
import {
  formatClockTime,
  formatTMinus,
  getDawatItemKey,
  type DawatPlanPreview,
} from "./dawatSchedule";

interface DawatTimelineViewProps {
  plan: DawatPlanPreview;
}

export function DawatTimelineView({ plan }: DawatTimelineViewProps) {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
          <div className="text-xs font-medium uppercase tracking-wide text-[var(--color-muted)]">
            {copy.dawat.startByLabel}
          </div>
          <div className="mt-1 text-xl font-semibold text-[var(--color-text)]" data-testid="dawat-start-by">
            {formatClockTime(plan.start_at)}
          </div>
        </div>
        <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
          <div className="text-xs font-medium uppercase tracking-wide text-[var(--color-muted)]">
            {copy.dawat.totalDurationLabel}
          </div>
          <div className="mt-1 text-xl font-semibold text-[var(--color-text)]">
            {plan.total_duration_min} min
          </div>
        </div>
        <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 flex items-center justify-between">
          <div>
            <div className="text-xs font-medium uppercase tracking-wide text-[var(--color-muted)]">
              {copy.dawat.serveAtLabel}
            </div>
            <div className="mt-1 text-xl font-semibold text-[var(--color-text)]">
              {formatClockTime(plan.serve_at)}
            </div>
          </div>
          <Badge tone={plan.feasible ? "info" : "warn"}>
            {plan.feasible ? copy.dawat.feasibleLabel : copy.dawat.infeasibleLabel}
          </Badge>
        </div>
      </div>

      {plan.warnings.length > 0 && (
        <div
          role="alert"
          data-testid="dawat-warnings-banner"
          className="rounded-[var(--radius-md)] border border-[var(--color-warning,#b45309)] bg-[var(--color-surface-elevated)] p-4"
        >
          <h3 className="text-sm font-semibold text-[var(--color-text)]">
            {copy.dawat.warningsTitle}
          </h3>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-[var(--color-text)]">
            {plan.warnings.map((w, idx) => (
              <li key={`${w.code}-${idx}`}>
                <span className="font-mono text-xs mr-2">[{w.code}]</span>
                <span>{w.message}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div>
        <h3 className="text-base font-semibold text-[var(--color-text)] mb-3">
          {copy.dawat.timelineTitle}
        </h3>
        <ol className="space-y-3" data-testid="dawat-timeline-list">
          {plan.timeline.map((item, idx) => (
            <li
              key={getDawatItemKey(item, idx)}
              className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone="neutral">{formatTMinus(item.at_offset_min)}</Badge>
                  <span className="text-xs text-[var(--color-muted)]">
                    {formatClockTime(item.at_iso)}
                  </span>
                  <Badge tone={item.action === "wait" ? "warn" : "info"}>
                    {item.action}
                  </Badge>
                </div>
                <div className="text-sm font-semibold text-[var(--color-text)]">
                  {item.recipe_title} · Step {item.step_position}: {item.step_title}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--color-muted)]">
                <span>{Math.max(1, Math.round(item.duration_sec / 60))} min</span>
                <span>· {item.resources.cooks} cook</span>
                <span>· {item.resources.burners} burner</span>
                {item.resources.ovens > 0 && <span>· {item.resources.ovens} oven</span>}
              </div>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
