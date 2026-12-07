"use client";

import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { copy } from "@cookalong/config";
import { Badge, Button, EmptyState, ErrorState, Skeleton } from "@cookalong/ui";
import { studioKeys } from "@/lib/query-keys";

interface InboxItem {
  id: string;
  kind: "unanswered_question" | "step_friction" | "cooked_feedback" | "cook_milestone";
  priority: "high" | "medium" | "low";
  score: number;
  recipe_id: string;
  recipe_slug: string;
  recipe_title: string;
  step_id: string | null;
  step_position: number | null;
  title: string;
  summary: string;
  action_hint: string;
  status: "unread" | "read" | "dismissed";
  created_at: string;
}

export function StudioInboxClient() {
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState<"all" | "unread" | "read" | "dismissed">("all");
  const [kindFilter, setKindFilter] = useState("");

  const inboxQuery = useQuery({
    queryKey: [...studioKeys.inbox(statusFilter), kindFilter],
    queryFn: async () => {
      const qs = new URLSearchParams({ status: statusFilter });
      if (kindFilter) qs.set("kind", kindFilter);
      const res = await fetch(`/api/v1/studio/inbox?${qs.toString()}`, {
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to load Studio inbox.");
      return (await res.json()) as { unread_count: number; items: InboxItem[] };
    },
  });

  const updateStatusMutation = useMutation({
    mutationFn: async ({
      itemId,
      status,
    }: {
      itemId: string;
      status: "unread" | "read" | "dismissed";
    }) => {
      const res = await fetch(`/api/v1/studio/inbox/${encodeURIComponent(itemId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ status }),
      });
      if (!res.ok) throw new Error("Failed to update inbox item.");
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: studioKeys.all });
    },
  });

  const items = inboxQuery.data?.items ?? [];

  return (
    <main className="mx-auto max-w-5xl p-6 space-y-6 text-sm">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--ui-border)] pb-4">
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-semibold">{copy.studioAnalytics.inboxTitle}</h1>
          {inboxQuery.data ? (
            <Badge tone="info">{`${inboxQuery.data.unread_count} unread`}</Badge>
          ) : null}
        </div>
      </header>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1" role="group" aria-label="Inbox status">
          {(["all", "unread", "read", "dismissed"] as const).map((st) => (
            <Button
              key={st}
              type="button"
              variant={statusFilter === st ? "primary" : "secondary"}
              aria-pressed={statusFilter === st}
              onClick={() => setStatusFilter(st)}
            >
              {st}
            </Button>
          ))}
        </div>

        <select
          aria-label="Filter inbox kind"
          value={kindFilter}
          onChange={(e) => setKindFilter(e.target.value)}
          className="ui-touch-target border border-[var(--ui-border)] bg-[var(--ui-bg)] px-2"
        >
          <option value="">All kinds</option>
          <option value="unanswered_question">unanswered_question</option>
          <option value="step_friction">step_friction</option>
          <option value="cooked_feedback">cooked_feedback</option>
          <option value="cook_milestone">cook_milestone</option>
        </select>
      </div>

      {inboxQuery.isPending ? <Skeleton className="h-48 w-full" /> : null}
      {inboxQuery.isError ? (
        <ErrorState message={copy.errors.unknown} onRetry={() => void inboxQuery.refetch()} />
      ) : null}

      {!inboxQuery.isPending && !inboxQuery.isError && items.length === 0 ? (
        <EmptyState title="Inbox clear" description="No creator action items match this filter." />
      ) : null}

      <ul className="space-y-3">
        {items.map((item) => (
          <li key={item.id} className="border border-[var(--ui-border)] p-4 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone={item.priority === "high" ? "warn" : "neutral"}>{item.priority}</Badge>
                <Badge tone={item.status === "unread" ? "info" : "neutral"}>{item.status}</Badge>
                <span className="font-semibold">{item.title}</span>
              </div>
              <span className="text-xs text-[var(--ui-muted)]">{item.recipe_title}</span>
            </div>

            <p className="text-xs">{item.summary}</p>
            <p className="text-xs text-[var(--ui-muted)]">{item.action_hint}</p>

            <div className="flex flex-wrap gap-2 pt-1">
              <Link
                href={
                  item.step_position
                    ? `/studio/recipes/${item.recipe_id}/edit?tab=steps&step=${item.step_position}`
                    : `/r/${item.recipe_slug}`
                }
                className="ui-touch-target inline-flex items-center border border-[var(--ui-border)] px-3 text-xs font-medium"
              >
                {item.step_position ? "Open step in builder" : "Open recipe"}
              </Link>
              {item.status === "unread" ? (
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => updateStatusMutation.mutate({ itemId: item.id, status: "read" })}
                >
                  {copy.studioAnalytics.inboxMarkRead}
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => updateStatusMutation.mutate({ itemId: item.id, status: "unread" })}
                >
                  {copy.studioAnalytics.inboxMarkUnread}
                </Button>
              )}
              {item.status !== "dismissed" ? (
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => updateStatusMutation.mutate({ itemId: item.id, status: "dismissed" })}
                >
                  {copy.studioAnalytics.inboxDismiss}
                </Button>
              ) : null}
            </div>
          </li>
        ))}
      </ul>
    </main>
  );
}
