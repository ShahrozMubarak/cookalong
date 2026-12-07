"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { copy } from "@cookalong/config";
import { EmptyState, ErrorState, Skeleton } from "@cookalong/ui";
import { studioKeys } from "@/lib/query-keys";

interface StudioDashboardData {
  insights: Array<{
    id: string;
    recipe_id: string;
    recipe_title: string;
    step_position: number;
    message: string;
  }>;
  top_recipes: Array<{
    recipe_id: string;
    title: string;
    views: number;
    cook_through_rate: number;
  }>;
}

export function StudioInsightsClient() {
  const query = useQuery({
    queryKey: studioKeys.dashboard(28),
    queryFn: async () => {
      const res = await fetch("/api/v1/studio/dashboard?days=28", { credentials: "include" });
      if (!res.ok) throw new Error("Failed to load insights.");
      return (await res.json()) as StudioDashboardData;
    },
  });

  const insights = query.data?.insights ?? [];

  return (
    <main className="mx-auto max-w-5xl p-6 space-y-6 text-sm">
      <header className="border-b border-[var(--ui-border)] pb-4">
        <h1 className="text-2xl font-semibold">{copy.studioAnalytics.insightsTitle}</h1>
      </header>

      {query.isPending ? <Skeleton className="h-48 w-full" /> : null}
      {query.isError ? (
        <ErrorState message={copy.errors.unknown} onRetry={() => void query.refetch()} />
      ) : null}

      {!query.isPending && !query.isError && insights.length === 0 ? (
        <EmptyState title="No friction detected yet" />
      ) : null}

      <ul className="space-y-3">
        {insights.map((ins) => (
          <li
            key={ins.id}
            className="border border-[var(--ui-border)] p-4 flex flex-wrap items-center justify-between gap-3"
          >
            <div className="space-y-1">
              <div className="font-semibold">{ins.recipe_title}</div>
              <p className="text-xs text-[var(--ui-muted)]">{ins.message}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link
                href={`/studio/recipes/${ins.recipe_id}/analytics`}
                className="ui-touch-target inline-flex items-center border border-[var(--ui-border)] px-3 text-xs"
              >
                Recipe analytics
              </Link>
              <Link
                href={`/studio/recipes/${ins.recipe_id}/edit?tab=steps&step=${ins.step_position}`}
                className="ui-touch-target inline-flex items-center border border-[var(--ui-fg)] bg-[var(--ui-fg)] px-3 text-xs font-medium text-[var(--ui-bg)]"
              >
                {copy.studio.fixThis}
              </Link>
            </div>
          </li>
        ))}
      </ul>
    </main>
  );
}
