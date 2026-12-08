"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { copy } from "@cookalong/config";
import { Badge, Button, EmptyState, ErrorState, Skeleton, Tabs, useToast } from "@cookalong/ui";
import { studioKeys } from "@/lib/query-keys";

interface OverviewAnalytics {
  recipe_id: string;
  days: number;
  totals: {
    views: number;
    unique_viewers: number;
    audio_plays: number;
    listen_seconds: number;
    cooks_started: number;
    cooks_completed: number;
    cook_through_rate: number;
  };
  traffic_sources: Record<string, number>;
  daily: Array<{
    day: string;
    version_no: number;
    views: number;
    cooks_completed: number;
    avg_completion_pct: number;
  }>;
}

interface RetentionAnalytics {
  avg_retention_pct: number;
  total_listeners: number;
  buckets: Array<{
    index: number;
    pct_of_total: number;
    listeners: number;
    retention_pct: number;
    step_position: number | null;
    step_title: string | null;
  }>;
  drop_off_points: Array<{
    bucket_index: number;
    at_ms: number;
    pct_of_total: number;
    drop_pct: number;
    step_position: number | null;
    step_title: string | null;
  }>;
}

interface StepsAnalytics {
  steps: Array<{
    step_id: string;
    position: number;
    title: string;
    views: number;
    completions: number;
    drop_off_count: number;
    drop_off_pct: number;
    completion_rate: number;
    seeks_and_replays: number;
    rescue_opens: number;
    question_count: number;
    unanswered_questions: number;
    heat_score: number;
    insight: {
      step_id: string;
      step_position: number;
      step_title: string;
      code: string;
      severity: "high" | "medium" | "low";
      message: string;
      recommendation: string;
    } | null;
  }>;
  insights: Array<{
    step_id: string;
    step_position: number;
    step_title: string;
    code: string;
    severity: "high" | "medium" | "low";
    message: string;
    recommendation: string;
  }>;
}

interface AudienceAnalytics {
  total_events: number;
  unique_sessions: number;
  logged_in_share: number;
  device_breakdown: Array<{ device_type: string; count: number; pct: number }>;
  time_of_day: Array<{ hour_utc: number; events_count: number }>;
  viewer_diets: Array<{ diet: string; count: number }>;
}

interface VersionsAnalytics {
  versions: Array<{
    version_id: string;
    version_no: number;
    published_at: string;
    changelog: string;
    views: number;
    cook_through_rate: number;
    avg_retention_pct: number;
    rescue_opens: number;
    avg_rating: number;
  }>;
  comparison: {
    from_version_no: number;
    to_version_no: number;
    deltas: {
      views_delta: number;
      cook_through_rate_delta: number;
      avg_retention_pct_delta: number;
      rescue_opens_delta: number;
      avg_rating_delta: number;
    };
    verdict: string;
    summary: string;
  } | null;
}

export function RecipeAnalyticsClient({ recipeId }: { recipeId: string }) {
  const searchParams = useSearchParams();
  const { notify } = useToast();
  const [days, setDays] = useState<7 | 28 | 90>(28);
  const [versionNo, setVersionNo] = useState<string>("");
  const [tab, setTab] = useState("summary");
  const isEmptyMode = searchParams?.get("empty") === "1";

  const qsSuffix = `${isEmptyMode ? "&empty=1" : ""}${versionNo ? `&version_no=${versionNo}` : ""}`;

  const overviewQuery = useQuery({
    queryKey: [...studioKeys.analytics(recipeId, days), versionNo, isEmptyMode],
    queryFn: async () => {
      const res = await fetch(
        `/api/v1/recipes/${encodeURIComponent(recipeId)}/analytics?days=${days}${qsSuffix}`,
        { credentials: "include" },
      );
      if (!res.ok) throw new Error("Failed to load recipe analytics.");
      return (await res.json()) as OverviewAnalytics;
    },
  });

  const retentionQuery = useQuery({
    queryKey: ["studio", "analytics-retention", recipeId, versionNo, isEmptyMode],
    queryFn: async () => {
      const res = await fetch(
        `/api/v1/recipes/${encodeURIComponent(recipeId)}/analytics/retention?buckets=8${qsSuffix}`,
        { credentials: "include" },
      );
      if (!res.ok) throw new Error("Failed to load retention.");
      return (await res.json()) as RetentionAnalytics;
    },
  });

  const stepsQuery = useQuery({
    queryKey: ["studio", "analytics-steps", recipeId, versionNo, isEmptyMode],
    queryFn: async () => {
      const res = await fetch(
        `/api/v1/recipes/${encodeURIComponent(recipeId)}/analytics/steps?${qsSuffix.replace(/^&/, "")}`,
        { credentials: "include" },
      );
      if (!res.ok) throw new Error("Failed to load step breakdown.");
      return (await res.json()) as StepsAnalytics;
    },
  });

  const audienceQuery = useQuery({
    queryKey: ["studio", "analytics-audience", recipeId, days, isEmptyMode],
    queryFn: async () => {
      const res = await fetch(
        `/api/v1/recipes/${encodeURIComponent(recipeId)}/analytics/audience?days=${days}${isEmptyMode ? "&empty=1" : ""}`,
        { credentials: "include" },
      );
      if (!res.ok) throw new Error("Failed to load audience analytics.");
      return (await res.json()) as AudienceAnalytics;
    },
  });

  const versionsQuery = useQuery({
    queryKey: ["studio", "analytics-versions", recipeId, isEmptyMode],
    queryFn: async () => {
      const res = await fetch(
        `/api/v1/recipes/${encodeURIComponent(recipeId)}/analytics/versions?from_version=1&to_version=2${isEmptyMode ? "&empty=1" : ""}`,
        { credentials: "include" },
      );
      if (!res.ok) throw new Error("Failed to load version comparison.");
      return (await res.json()) as VersionsAnalytics;
    },
  });

  async function handleExportCsv() {
    const res = await fetch(`/api/v1/studio/export.csv?days=${days}`, {
      credentials: "include",
    });
    if (!res.ok) {
      notify({ title: copy.errors.unknown, tone: "error" });
      return;
    }
    const text = await res.text();
    if (typeof URL.createObjectURL === "function") {
      const blob = new Blob([text], { type: "text/csv;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `cookalong-recipe-${recipeId.slice(0, 8)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    }
    notify({ title: "Analytics CSV exported", tone: "success" });
  }

  const overview = overviewQuery.data;
  const retention = retentionQuery.data;
  const steps = stepsQuery.data;
  const audience = audienceQuery.data;
  const versions = versionsQuery.data;

  const dailyMaxViews = Math.max(1, ...(overview?.daily.map((d) => d.views) ?? [1]));
  const retentionPoints = (retention?.buckets ?? [])
    .map((b, i, arr) => {
      const x = arr.length > 1 ? Math.round((i / (arr.length - 1)) * 280) + 10 : 150;
      const y = Math.round(110 - (b.retention_pct / 100) * 90);
      return `${x},${y}`;
    })
    .join(" ");

  const maxHourEvents = Math.max(1, ...(audience?.time_of_day.map((t) => t.events_count) ?? [1]));

  return (
    <main className="mx-auto max-w-6xl p-6 space-y-6 text-sm">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--ui-border)] pb-4">
        <div className="space-y-1">
          <div className="text-xs text-[var(--ui-muted)]">
            <Link href={`/studio/recipes/${recipeId}/edit`} className="underline">
              Back to builder
            </Link>
          </div>
          <h1 className="text-2xl font-semibold">{copy.studioAnalytics.title}</h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div role="group" aria-label="Analytics range" className="flex gap-1">
            {([7, 28, 90] as const).map((d) => (
              <Button
                key={d}
                type="button"
                variant={days === d ? "primary" : "secondary"}
                aria-pressed={days === d}
                onClick={() => setDays(d)}
              >
                {`${d}d`}
              </Button>
            ))}
          </div>
          <select
            aria-label="Filter version"
            value={versionNo}
            onChange={(e) => setVersionNo(e.target.value)}
            className="ui-touch-target border border-[var(--ui-border)] bg-[var(--ui-bg)] px-2"
          >
            <option value="">All versions</option>
            <option value="1">v1</option>
            <option value="2">v2</option>
          </select>
          <Button type="button" variant="secondary" onClick={() => void handleExportCsv()}>
            {copy.studioAnalytics.exportCsvCta}
          </Button>
        </div>
      </header>

      {overviewQuery.isPending ? <Skeleton className="h-48 w-full" /> : null}
      {overviewQuery.isError ? (
        <ErrorState message={copy.errors.unknown} onRetry={() => void overviewQuery.refetch()} />
      ) : null}

      {overview && overview.totals.views === 0 ? (
        <EmptyState
          title={copy.studioAnalytics.emptyTitle}
          description={copy.studioAnalytics.emptyBody}
        />
      ) : null}

      {overview && overview.totals.views > 0 ? (
        <Tabs
          value={tab}
          onValueChange={setTab}
          items={[
            {
              value: "summary",
              label: copy.studioAnalytics.tabs.summary,
              content: (
                <div className="space-y-5">
                  <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                    {[
                      { label: "Views", value: overview.totals.views.toLocaleString() },
                      { label: "Unique viewers", value: overview.totals.unique_viewers.toLocaleString() },
                      { label: "Audio plays", value: overview.totals.audio_plays.toLocaleString() },
                      { label: "Listen min", value: `${Math.round(overview.totals.listen_seconds / 60)}` },
                      { label: "Cooks completed", value: overview.totals.cooks_completed.toLocaleString() },
                      { label: "Cook-through", value: `${overview.totals.cook_through_rate}%` },
                    ].map((tile) => (
                      <div key={tile.label} className="border border-[var(--ui-border)] p-3 space-y-1">
                        <div className="text-xs text-[var(--ui-muted)]">{tile.label}</div>
                        <div className="text-xl font-semibold">{tile.value}</div>
                      </div>
                    ))}
                  </section>

                  <section className="border border-[var(--ui-border)] p-4 space-y-3">
                    <h2 className="font-semibold">Daily views</h2>
                    <svg role="img" aria-label="Daily views chart" viewBox="0 0 320 90" className="h-24 w-full border border-[var(--ui-border)] p-2">
                      <title>Daily views trend</title>
                      {overview.daily.map((d, i) => {
                        const h = Math.max(6, Math.round((d.views / dailyMaxViews) * 65));
                        return (
                          <rect
                            key={d.day}
                            x={i * 44 + 8}
                            y={78 - h}
                            width={28}
                            height={h}
                            fill="currentColor"
                          />
                        );
                      })}
                    </svg>
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="border-b border-[var(--ui-border)]">
                          <th className="py-1">Day</th>
                          <th className="py-1">Views</th>
                          <th className="py-1">Cooks</th>
                          <th className="py-1">Avg completion</th>
                        </tr>
                      </thead>
                      <tbody>
                        {overview.daily.map((d) => (
                          <tr key={d.day} className="border-b border-[var(--ui-border)]">
                            <td className="py-1">{d.day}</td>
                            <td className="py-1">{d.views}</td>
                            <td className="py-1">{d.cooks_completed}</td>
                            <td className="py-1">{`${d.avg_completion_pct}%`}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </section>
                </div>
              ),
            },
            {
              value: "retention",
              label: copy.studioAnalytics.tabs.retention,
              content: (
                <div className="space-y-4">
                  <div className="flex flex-wrap gap-3">
                    <Badge tone="info">{`Avg retention: ${retention?.avg_retention_pct ?? 0}%`}</Badge>
                    <Badge>{`Listeners: ${retention?.total_listeners ?? 0}`}</Badge>
                  </div>
                  <svg role="img" aria-label="Audience retention curve" viewBox="0 0 300 120" className="h-36 w-full border border-[var(--ui-border)]">
                    <title>Audience retention curve across audio duration</title>
                    {retentionPoints ? (
                      <polyline
                        fill="none"
                        stroke="currentColor"
                        strokeWidth={2}
                        points={retentionPoints}
                      />
                    ) : null}
                  </svg>
                  <div className="space-y-2">
                    <h3 className="font-semibold">Biggest drop-off moments</h3>
                    {(retention?.drop_off_points ?? []).map((pt) => (
                      <div
                        key={pt.bucket_index}
                        className="border border-[var(--ui-border)] p-3 flex flex-wrap items-center justify-between gap-2"
                      >
                        <span>
                          {`-${pt.drop_pct}% at ${pt.pct_of_total}% (${pt.step_title ?? `Step ${pt.step_position ?? 1}`})`}
                        </span>
                        <Link
                          href={`/studio/recipes/${recipeId}/edit?tab=steps&step=${pt.step_position ?? 1}`}
                          className="underline text-xs font-medium"
                        >
                          {copy.studioAnalytics.editThisStep}
                        </Link>
                      </div>
                    ))}
                  </div>
                </div>
              ),
            },
            {
              value: "steps",
              label: copy.studioAnalytics.tabs.steps,
              content: (
                <div className="space-y-4">
                  {(steps?.steps ?? []).length > 0 ? (
                    <section
                      data-testid="analytics-step-heatmap"
                      aria-label="Step drop-off bar summary"
                      className="rounded-[var(--radius-card)] bg-[var(--surface-2)] p-4 space-y-3"
                    >
                      <div className="text-xs font-extrabold uppercase tracking-wider text-[color:var(--text)]">
                        Step completion heatmap
                      </div>
                      <div className="flex h-20 items-end gap-2">
                        {(steps?.steps ?? []).map((s) => {
                          const flagged = Boolean(s.insight) || s.drop_off_pct >= 20;
                          return (
                            <div
                              key={`heat-${s.step_id}`}
                              className="flex flex-1 flex-col items-center gap-1"
                            >
                              <div className="flex h-14 w-full items-end rounded-[6px] bg-[var(--surface)] p-0.5">
                                <span
                                  data-flagged-heat={flagged ? "true" : "false"}
                                  style={{ height: `${Math.max(12, s.completion_rate)}%` }}
                                  className={`block w-full rounded-[4px] ${
                                    flagged ? "bg-[var(--accent)]" : "bg-[var(--ink)]"
                                  }`}
                                />
                              </div>
                              <span className="text-[11px] font-bold tabular-nums text-[color:var(--text)]">
                                {`S${s.position}`}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </section>
                  ) : null}

                  {(steps?.steps ?? []).map((s) => (
                    <div key={s.step_id} className="rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface)] p-4 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-bold text-[color:var(--text)]">{`Step ${s.position}: ${s.title}`}</span>
                        <Link
                          href={`/studio/recipes/${recipeId}/edit?tab=steps&step=${s.position}`}
                          className="underline text-xs font-bold text-[color:var(--text)]"
                        >
                          {copy.studioAnalytics.editThisStep}
                        </Link>
                      </div>
                      <div className="h-2.5 w-full overflow-hidden rounded-[var(--radius-pill)] bg-[var(--surface-2)]">
                        <div
                          className={`h-full rounded-[var(--radius-pill)] ${
                            s.insight || s.drop_off_pct >= 20 ? "bg-[var(--accent)]" : "bg-[var(--ink)]"
                          }`}
                          style={{ width: `${s.completion_rate}%` }}
                        />
                      </div>
                      <div className="flex flex-wrap gap-3 text-xs font-semibold tabular-nums text-[color:var(--text)]">
                        <span>{`Completion: ${s.completion_rate}%`}</span>
                        <span>{`Drop-off: ${s.drop_off_pct}%`}</span>
                        <span>{`Replays: ${s.seeks_and_replays}`}</span>
                        <span>{`Rescue opens: ${s.rescue_opens}`}</span>
                        <span>{`Heat score: ${s.heat_score}`}</span>
                      </div>
                    </div>
                  ))}
                </div>
              ),
            },
            {
              value: "audience",
              label: copy.studioAnalytics.tabs.audience,
              content: (
                <div className="space-y-4">
                  <div className="flex flex-wrap gap-3">
                    <Badge>{`Unique sessions: ${audience?.unique_sessions ?? 0}`}</Badge>
                    <Badge>{`Logged in: ${Math.round((audience?.logged_in_share ?? 0) * 100)}%`}</Badge>
                  </div>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <section className="border border-[var(--ui-border)] p-3 space-y-2">
                      <h3 className="font-semibold">Devices</h3>
                      {(audience?.device_breakdown ?? []).map((d) => (
                        <div key={d.device_type} className="flex justify-between text-xs">
                          <span>{d.device_type}</span>
                          <span>{`${d.count} (${d.pct}%)`}</span>
                        </div>
                      ))}
                    </section>
                    <section className="border border-[var(--ui-border)] p-3 space-y-2">
                      <h3 className="font-semibold">Viewer diets</h3>
                      {(audience?.viewer_diets ?? []).map((d) => (
                        <div key={d.diet} className="flex justify-between text-xs">
                          <span>{d.diet}</span>
                          <span>{d.count}</span>
                        </div>
                      ))}
                    </section>
                  </div>
                  <section className="border border-[var(--ui-border)] p-3 space-y-2">
                    <h3 className="font-semibold">Time-of-day cooking heatmap (UTC)</h3>
                    <div className="grid grid-cols-6 gap-1 sm:grid-cols-12 text-xs">
                      {(audience?.time_of_day ?? []).map((slot) => (
                        <div
                          key={slot.hour_utc}
                          className="border border-[var(--ui-border)] p-1 text-center"
                          style={{ opacity: 0.35 + 0.65 * (slot.events_count / maxHourEvents) }}
                        >
                          <div>{`${slot.hour_utc}h`}</div>
                          <div className="font-semibold">{slot.events_count}</div>
                        </div>
                      ))}
                    </div>
                  </section>
                </div>
              ),
            },
            {
              value: "traffic",
              label: copy.studioAnalytics.tabs.traffic,
              content: (
                <section className="border border-[var(--ui-border)] p-4 space-y-3">
                  <h2 className="font-semibold">Traffic sources</h2>
                  {Object.entries(overview.traffic_sources).map(([src, count]) => (
                    <div key={src} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="capitalize">{src}</span>
                        <span>{count}</span>
                      </div>
                      <div className="h-2 w-full border border-[var(--ui-border)] bg-[var(--ui-surface)]">
                        <div
                          className="h-full bg-[var(--ui-fg)]"
                          style={{
                            width: `${Math.min(100, Math.round((count / Math.max(1, overview.totals.views)) * 100))}%`,
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </section>
              ),
            },
            {
              value: "comments",
              label: copy.studioAnalytics.tabs.comments,
              content: (
                <section className="border border-[var(--ui-border)] p-4 space-y-3">
                  <h2 className="font-semibold">Step questions breakdown</h2>
                  <ul className="space-y-2">
                    {(steps?.steps ?? []).map((s) => (
                      <li key={s.step_id} className="flex justify-between border-b border-[var(--ui-border)] pb-2 text-xs">
                        <span>{`Step ${s.position}: ${s.title}`}</span>
                        <span>{`${s.question_count} questions (${s.unanswered_questions} unanswered)`}</span>
                      </li>
                    ))}
                  </ul>
                  <Link href="/studio/inbox" className="underline text-xs">
                    Answer in Creator Inbox
                  </Link>
                </section>
              ),
            },
            {
              value: "versions",
              label: copy.studioAnalytics.tabs.versions,
              content: (
                <div className="space-y-4">
                  {versions?.comparison ? (
                    <section className="border border-[var(--ui-border)] bg-[var(--ui-surface)] p-4 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <h2 className="font-semibold">
                          {`v${versions.comparison.from_version_no} → v${versions.comparison.to_version_no}`}
                        </h2>
                        <Badge tone="info">{versions.comparison.verdict}</Badge>
                      </div>
                      <p className="text-xs">{versions.comparison.summary}</p>
                    </section>
                  ) : null}

                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-[var(--ui-border)]">
                        <th className="py-1">Version</th>
                        <th className="py-1">Views</th>
                        <th className="py-1">Cook-through</th>
                        <th className="py-1">Retention</th>
                        <th className="py-1">Rating</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(versions?.versions ?? []).map((v) => (
                        <tr key={v.version_id} className="border-b border-[var(--ui-border)]">
                          <td className="py-1 font-semibold">{`v${v.version_no}`}</td>
                          <td className="py-1">{v.views}</td>
                          <td className="py-1">{`${v.cook_through_rate}%`}</td>
                          <td className="py-1">{`${v.avg_retention_pct}%`}</td>
                          <td className="py-1">{v.avg_rating}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ),
            },
            {
              value: "insights",
              label: copy.studioAnalytics.tabs.insights,
              content: (
                <ul className="space-y-3">
                  {(steps?.insights ?? []).map((ins) => (
                    <li
                      key={`${ins.step_id}-${ins.code}`}
                      className="border border-[var(--ui-border)] p-4 flex flex-wrap items-center justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <Badge tone={ins.severity === "high" ? "warn" : "neutral"}>{ins.severity}</Badge>
                          <span className="font-semibold">{ins.message}</span>
                        </div>
                        <p className="text-xs text-[var(--ui-muted)]">{ins.recommendation}</p>
                      </div>
                      <Link
                        href={`/studio/recipes/${recipeId}/edit?tab=steps&step=${ins.step_position}`}
                        className="underline text-xs font-medium"
                      >
                        {copy.studioAnalytics.editThisStep}
                      </Link>
                    </li>
                  ))}
                </ul>
              ),
            },
          ]}
        />
      ) : null}
    </main>
  );
}
