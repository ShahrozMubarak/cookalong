"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { copy, ROUTES } from "@cookalong/config";
import { Badge, Button, ErrorState, Skeleton } from "@cookalong/ui";
import { ReorderList, usePersistedOrder } from "@/components/reorder";
import { UnverifiedGate } from "@/features/auth/components/UnverifiedGate";
import { studioKeys } from "@/lib/query-keys";

interface StudioDashboardData {
  channel_name: string;
  days: number;
  unanswered_questions: number;
  totals: {
    views: number;
    listen_seconds: number;
    cooks_completed: number;
    followers_gained: number;
    saves: number;
    downloads: number;
  };
  top_recipes: Array<{
    recipe_id: string;
    slug: string;
    title: string;
    status: string;
    views: number;
    cook_through_rate: number;
  }>;
  insights: Array<{
    id: string;
    recipe_id: string;
    recipe_title: string;
    step_position: number;
    message: string;
  }>;
}

export function StudioOverviewClient() {
  const [days, setDays] = useState<7 | 28 | 90>(28);

  const dashboardQuery = useQuery({
    queryKey: studioKeys.dashboard(days),
    queryFn: async () => {
      const res = await fetch(`/api/v1/studio/dashboard?days=${days}`, {
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to load Studio overview.");
      return (await res.json()) as StudioDashboardData;
    },
  });

  const data = dashboardQuery.data;

  type StudioWidgetId = "metrics" | "unanswered" | "latest_recipes" | "insights";
  const widgetDescriptors = useMemo(
    () => [
      { id: "metrics" as const, label: "Channel metrics" },
      { id: "unanswered" as const, label: copy.studio.openInbox },
      { id: "latest_recipes" as const, label: copy.studio.latestRecipesHeading },
      { id: "insights" as const, label: copy.studio.insightsHeading },
    ],
    [],
  );
  const { orderedIds: orderedWidgetIds, setOrder: setWidgetOrder } = usePersistedOrder(
    "cookalong.layout.studio.v1",
    widgetDescriptors.map((w) => w.id),
  );
  const orderedWidgets = useMemo(() => {
    const byId = new Map(widgetDescriptors.map((w) => [w.id, w]));
    return orderedWidgetIds
      .map((id) => byId.get(id as StudioWidgetId))
      .filter((w): w is (typeof widgetDescriptors)[number] => w !== undefined);
  }, [orderedWidgetIds, widgetDescriptors]);

  return (
    <main className="mx-auto max-w-6xl p-6 space-y-6 text-sm">
      <UnverifiedGate actionLabel="publish recipes" />

      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] pb-4">
        <div>
          <h1 className="type-h1 text-[color:var(--text)]">{copy.studio.overviewTitle}</h1>
          {data ? <p className="text-xs font-semibold text-[color:var(--text)]">{data.channel_name}</p> : null}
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
          <Link
            href={ROUTES.studioNewRecipe}
            className="ui-touch-target inline-flex items-center rounded-[var(--radius-pill)] bg-[var(--ink)] px-5 font-bold text-[color:var(--text-inverse)]"
          >
            {copy.studio.newRecipeCta}
          </Link>
        </div>
      </header>

      {dashboardQuery.isPending ? <Skeleton className="h-48 w-full" /> : null}
      {dashboardQuery.isError ? (
        <ErrorState message={copy.errors.unknown} onRetry={() => void dashboardQuery.refetch()} />
      ) : null}

      {data ? (
        <ReorderList
          dataTestId="studio-widgets-reorder"
          listLabel={copy.reorder.customizeOrderLabel}
          className="space-y-6"
          items={orderedWidgets}
          getId={(w) => w.id}
          getLabel={(w) => w.label}
          onReorder={(next) => setWidgetOrder(next.map((w) => w.id))}
          renderItem={(widget, _idx, controls) => (
            <div
              data-studio-widget={widget.id}
              className="rounded-[var(--radius-card)] border border-[var(--ui-border)] bg-[var(--surface)] p-4 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                {widget.id === "metrics" ? (
                  <span className="font-semibold text-base text-[color:var(--text)]">
                    Channel metrics
                  </span>
                ) : widget.id === "unanswered" ? (
                  <span className="font-semibold text-[color:var(--text)]">
                    {`${data.unanswered_questions} ${copy.studio.unansweredPrefix}`}
                  </span>
                ) : widget.id === "latest_recipes" ? (
                  <div className="flex items-center gap-3">
                    <h2 className="font-semibold text-base">{copy.studio.latestRecipesHeading}</h2>
                    <Link href="/studio/recipes" className="underline text-xs">
                      All recipes
                    </Link>
                  </div>
                ) : (
                  <h2 className="font-semibold text-base">{copy.studio.insightsHeading}</h2>
                )}
                <div className="flex items-center gap-1.5">
                  {controls.moveUpButton}
                  {controls.moveDownButton}
                  {controls.dragHandle}
                </div>
              </div>

              {widget.id === "metrics" ? (
                <section aria-label="Channel metrics" className="space-y-4">
                  <div
                    data-testid="studio-hero-metric"
                    className="flex flex-wrap items-end justify-between gap-4 rounded-[var(--radius-control)] bg-[var(--surface-2)] p-4"
                  >
                    <div>
                      <div className="text-xs font-extrabold uppercase tracking-wider text-[color:var(--text)]">
                        {`Views (${days}d)`}
                      </div>
                      <div className="mt-1 text-[clamp(2.25rem,5vw,3.75rem)] font-extrabold leading-none tracking-[-0.03em] tabular-nums text-[color:var(--text)]">
                        {data.totals.views.toLocaleString()}
                      </div>
                    </div>
                    <svg
                      role="img"
                      aria-label="Channel views trend sparkline"
                      viewBox="0 0 120 36"
                      className="h-9 w-32 shrink-0"
                    >
                      <polyline
                        fill="none"
                        stroke="currentColor"
                        strokeWidth={2.5}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        points="4,28 24,22 44,25 68,14 92,16 114,6"
                      />
                      <circle cx="114" cy="6" r="4" fill="var(--accent)" />
                    </svg>
                  </div>

                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                    {[
                      { label: "Views", value: data.totals.views.toLocaleString() },
                      {
                        label: "Listening time",
                        value: `${Math.round(data.totals.listen_seconds / 60).toLocaleString()} min`,
                      },
                      { label: "Cooks completed", value: data.totals.cooks_completed.toLocaleString() },
                      { label: "Followers gained", value: `+${data.totals.followers_gained}` },
                      { label: "Saves", value: data.totals.saves.toLocaleString() },
                      { label: "Downloads", value: data.totals.downloads.toLocaleString() },
                    ].map((tile) => (
                      <div
                        key={tile.label}
                        className="rounded-[var(--radius-control)] bg-[var(--surface-2)] p-3 space-y-1"
                      >
                        <div className="text-xs font-semibold text-[color:var(--text)]">{tile.label}</div>
                        <div className="text-xl font-bold tabular-nums text-[color:var(--text)]">
                          {tile.value}
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              ) : null}

              {widget.id === "unanswered" ? (
                <div className="flex flex-wrap items-center justify-end gap-3">
                  <Link
                    href="/studio/inbox"
                    className="ui-touch-target inline-flex items-center border border-[var(--ui-border)] bg-[var(--ui-bg)] px-3 font-medium"
                  >
                    {copy.studio.openInbox}
                  </Link>
                </div>
              ) : null}

              {widget.id === "latest_recipes" ? (
                <ul className="space-y-2">
                  {data.top_recipes.map((r) => (
                    <li
                      key={r.recipe_id}
                      className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--ui-border)] pb-2 last:border-b-0"
                    >
                      <div className="space-y-0.5">
                        <Link href={`/studio/recipes/${r.recipe_id}/edit`} className="font-medium underline">
                          {r.title}
                        </Link>
                        <div className="text-xs text-[var(--ui-muted)]">
                          {`${r.views} views · ${r.cook_through_rate}% cook-through`}
                        </div>
                      </div>
                      <Badge tone={r.status === "published" ? "info" : "neutral"}>{r.status}</Badge>
                    </li>
                  ))}
                </ul>
              ) : null}

              {widget.id === "insights" ? (
                <ul className="space-y-2">
                  {data.insights.map((ins) => (
                    <li
                      key={ins.id}
                      className="border border-[var(--ui-border)] p-3 flex flex-wrap items-center justify-between gap-2"
                    >
                      <div className="space-y-1">
                        <div className="font-medium">{ins.recipe_title}</div>
                        <p className="text-xs text-[var(--ui-muted)]">{ins.message}</p>
                      </div>
                      <Link
                        href={`/studio/recipes/${ins.recipe_id}/edit?tab=steps&step=${ins.step_position}`}
                        className="ui-touch-target inline-flex items-center border border-[var(--ui-border)] px-3 text-xs font-medium"
                      >
                        {copy.studio.fixThis}
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          )}
        />
      ) : null}
    </main>
  );
}
