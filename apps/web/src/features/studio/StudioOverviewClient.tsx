"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { copy, ROUTES } from "@cookalong/config";
import { Badge, Button, ErrorState, Skeleton } from "@cookalong/ui";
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

  return (
    <main className="mx-auto max-w-6xl p-6 space-y-6 text-sm">
      <UnverifiedGate actionLabel="publish recipes" />

      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--ui-border)] pb-4">
        <div>
          <h1 className="text-2xl font-semibold">{copy.studio.overviewTitle}</h1>
          {data ? <p className="text-xs text-[var(--ui-muted)]">{data.channel_name}</p> : null}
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
            className="ui-touch-target inline-flex items-center border border-[var(--ui-fg)] bg-[var(--ui-fg)] px-4 font-medium text-[var(--ui-bg)]"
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
        <>
          <section aria-label="Channel metrics" className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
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
              <div key={tile.label} className="border border-[var(--ui-border)] p-3 space-y-1">
                <div className="text-xs text-[var(--ui-muted)]">{tile.label}</div>
                <div className="text-xl font-semibold">{tile.value}</div>
              </div>
            ))}
          </section>

          <section className="border border-[var(--ui-border)] bg-[var(--ui-surface)] p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="font-semibold">{`${data.unanswered_questions} ${copy.studio.unansweredPrefix}`}</span>
            </div>
            <Link
              href="/studio/inbox"
              className="ui-touch-target inline-flex items-center border border-[var(--ui-border)] bg-[var(--ui-bg)] px-3 font-medium"
            >
              {copy.studio.openInbox}
            </Link>
          </section>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <section className="border border-[var(--ui-border)] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-semibold text-base">{copy.studio.latestRecipesHeading}</h2>
                <Link href="/studio/recipes" className="underline text-xs">
                  All recipes
                </Link>
              </div>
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
            </section>

            <section className="border border-[var(--ui-border)] p-4 space-y-3">
              <h2 className="font-semibold text-base">{copy.studio.insightsHeading}</h2>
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
            </section>
          </div>
        </>
      ) : null}
    </main>
  );
}
