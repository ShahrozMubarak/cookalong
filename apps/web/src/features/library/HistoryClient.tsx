"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { copy } from "@cookalong/config";
import { Badge, EmptyState, ErrorState, Skeleton } from "@cookalong/ui";

interface HistorySession {
  id: string;
  recipe_id: string;
  status: "open" | "completed" | "abandoned";
  current_step: number;
  servings: number;
  updated_at: string;
  recipe_snapshot?: {
    id: string;
    slug: string;
    title: string;
    total_min: number;
    difficulty: string;
  } | null;
}

export function HistoryClient() {
  const historyQuery = useQuery({
    queryKey: ["cooking-sessions", "history"],
    queryFn: async () => {
      const res = await fetch("/api/v1/cooking-sessions?include_history=1", {
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to load cooking history.");
      return (await res.json()) as { data: HistorySession[] };
    },
  });

  const sessions = historyQuery.data?.data ?? [];
  const completedCount = sessions.filter((s) => s.status === "completed").length;
  const openOrAbandoned = sessions.filter((s) => s.status !== "completed").length;

  return (
    <main className="mx-auto max-w-5xl p-6 space-y-6">
      <header className="border-b border-[var(--border)] pb-4 space-y-3">
        <h1 className="type-h1 text-[color:var(--text)]">{copy.library.historyTitle}</h1>
        <div className="flex flex-wrap gap-4 text-sm">
          <div className="border border-[var(--ui-border)] px-4 py-2">
            <span className="text-xs text-[var(--ui-muted)] block">{copy.library.statsCompleted}</span>
            <span className="text-lg font-semibold">{completedCount}</span>
          </div>
          <div className="border border-[var(--ui-border)] px-4 py-2">
            <span className="text-xs text-[var(--ui-muted)] block">{copy.library.statsAbandoned}</span>
            <span className="text-lg font-semibold">{openOrAbandoned}</span>
          </div>
        </div>
      </header>

      {historyQuery.isPending ? <Skeleton className="h-36 w-full" /> : null}
      {historyQuery.isError ? (
        <ErrorState message={copy.errors.unknown} onRetry={() => void historyQuery.refetch()} />
      ) : null}

      {!historyQuery.isPending && !historyQuery.isError && sessions.length === 0 ? (
        <EmptyState title={copy.library.historyEmptyTitle} description={copy.library.historyEmptyBody} />
      ) : null}

      {sessions.length > 0 ? (
        <ul className="space-y-3">
          {sessions.map((s) => {
            const title = s.recipe_snapshot?.title ?? "Recipe session";
            const slug = s.recipe_snapshot?.slug;
            const isResumable = s.status === "open" || s.status === "abandoned";
            return (
              <li
                key={s.id}
                className="border border-[var(--ui-border)] p-4 flex flex-wrap items-center justify-between gap-3 text-sm"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    {slug ? (
                      <Link href={`/r/${slug}`} className="font-semibold underline">
                        {title}
                      </Link>
                    ) : (
                      <span className="font-semibold">{title}</span>
                    )}
                    <Badge tone={s.status === "completed" ? "info" : "neutral"}>{s.status}</Badge>
                  </div>
                  <div className="text-xs text-[var(--ui-muted)]">
                    {`Step ${s.current_step} · ${s.servings} servings`}
                  </div>
                </div>
                <Link
                  href={`/cook/${s.recipe_id}${isResumable ? `?step=${s.current_step}` : ""}`}
                  className="ui-touch-target inline-flex items-center border border-[var(--ui-border)] px-3 font-medium"
                >
                  {isResumable ? copy.library.resumeCook : copy.library.cookAgain}
                </Link>
              </li>
            );
          })}
        </ul>
      ) : null}
    </main>
  );
}
