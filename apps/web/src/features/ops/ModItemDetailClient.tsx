"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { copy } from "@cookalong/config";
import { Badge, Button, EmptyState, ErrorState, Skeleton, useToast } from "@cookalong/ui";
import { getApiClient } from "@/lib/api";
import { mapApiError, type ApiProblem } from "@/lib/errors";
import { opsKeys } from "@/lib/query-keys";
import { MOCK_USERS } from "@/mocks/fixtures/users";

interface ModItemDetailClientProps {
  itemId: string;
}

export function ModItemDetailClient({ itemId }: ModItemDetailClientProps) {
  const queryClient = useQueryClient();
  const { notify } = useToast();
  const [notes, setNotes] = useState("");

  const queueQuery = useQuery({
    queryKey: opsKeys.modQueue(),
    queryFn: async () => {
      const api = getApiClient();
      const res = await api.GET("/v1/moderation/queue", {
        params: { query: { limit: 100 } },
      });
      if (!res.response.ok || !res.data) {
        const errObj = (res as { error?: ApiProblem }).error ?? null;
        throw new Error(mapApiError({ status: res.response.status, problem: errObj }).message);
      }
      return res.data.data;
    },
  });

  const item = queueQuery.data?.find((r) => r.id === itemId) ?? null;

  const copyMatchesQuery = useQuery({
    queryKey: ["ops", "copy-matches", item?.target_id ?? ""],
    enabled: Boolean(item && item.target_kind === "recipe"),
    queryFn: async () => {
      const api = getApiClient();
      const res = await api.GET("/v1/moderation/copy-matches", {
        params: { query: { recipe_id: item!.target_id } },
      });
      if (!res.response.ok || !res.data) {
        const errObj = (res as { error?: ApiProblem }).error ?? null;
        throw new Error(mapApiError({ status: res.response.status, problem: errObj }).message);
      }
      return res.data.data;
    },
  });

  const targetUserId = item?.reporter_id ?? MOCK_USERS.creator.id;
  const strikesQuery = useQuery({
    queryKey: ["ops", "strikes", targetUserId],
    enabled: Boolean(item),
    queryFn: async () => {
      const api = getApiClient();
      const res = await api.GET("/v1/moderation/users/{id}/strikes", {
        params: { path: { id: targetUserId } },
      });
      if (!res.response.ok || !res.data) {
        const errObj = (res as { error?: ApiProblem }).error ?? null;
        throw new Error(mapApiError({ status: res.response.status, problem: errObj }).message);
      }
      return res.data;
    },
  });

  const resolveMutation = useMutation({
    mutationFn: async (args: {
      action: "approve" | "dismiss" | "remove" | "warn_and_remove";
      strike?: { user_id: string; points: number; severity: number; reason: string };
    }) => {
      const api = getApiClient();
      const res = await api.POST("/v1/moderation/reports/{reportId}/resolve", {
        params: { path: { reportId: itemId } },
        body: {
          action: args.action,
          note: notes.trim(),
          ...(args.strike ? { strike: args.strike } : {}),
        },
      });
      if (!res.response.ok || !res.data) {
        const errObj = (res as { error?: ApiProblem }).error ?? null;
        throw new Error(mapApiError({ status: res.response.status, problem: errObj }).message);
      }
      return res.data;
    },
    onSuccess: async (data) => {
      await queryClient.invalidateQueries({ queryKey: opsKeys.modQueue() });
      await queryClient.invalidateQueries({ queryKey: ["ops", "strikes", targetUserId] });
      notify({
        title: `${copy.moderation.resolvedToastPrefix} ${data.report.verdict}`,
        tone: "success",
      });
    },
  });

  const triggerAction = useCallback(
    (action: "approve" | "dismiss" | "remove") => {
      if (!item || resolveMutation.isPending) return;
      resolveMutation.mutate({ action });
    },
    [item, resolveMutation],
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName ?? "";
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target?.isContentEditable) {
        return;
      }
      const key = e.key.toLowerCase();
      if (key === "a") triggerAction("approve");
      if (key === "r") triggerAction("remove");
      if (key === "d") triggerAction("dismiss");
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [triggerAction]);

  if (queueQuery.isLoading) {
    return (
      <div className="mx-auto max-w-4xl space-y-4 px-4 py-6">
        <Skeleton className="h-12 w-64" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  if (queueQuery.isError) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-6">
        <ErrorState
          message={queueQuery.error.message}
          onRetry={() => void queueQuery.refetch()}
        />
      </div>
    );
  }

  if (!item) {
    return (
      <div className="mx-auto max-w-4xl space-y-4 px-4 py-6">
        <EmptyState title="Report not found" description="This moderation report does not exist." />
        <Link href="/mod">
          <Button type="button" variant="secondary">
            {copy.moderation.backToQueueCta}
          </Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-6">
      <header className="space-y-1">
        <Link href="/mod" className="text-xs font-medium text-[var(--color-muted)] hover:underline">
          ← {copy.moderation.backToQueueCta}
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-bold text-[var(--color-text)]">
            {copy.moderation.itemTitle}
          </h1>
          <Badge tone={item.verdict === "pending" || item.verdict === "held" ? "warn" : "info"}>
            {item.verdict}
          </Badge>
          <Badge tone="neutral">{item.target_kind}</Badge>
          <Badge tone="neutral">{item.source}</Badge>
        </div>
        <p className="text-sm text-[var(--color-text)]">{item.reason}</p>
        <p className="text-xs text-[var(--color-muted)]">{copy.moderation.shortcutsHint}</p>
      </header>

      <section
        aria-label={copy.moderation.evidenceTitle}
        data-testid="mod-copy-evidence"
        className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 space-y-3"
      >
        <h2 className="text-lg font-semibold text-[var(--color-text)]">
          {copy.moderation.evidenceTitle}
        </h2>
        {copyMatchesQuery.data && copyMatchesQuery.data.length > 0 ? (
          <div className="space-y-4">
            {copyMatchesQuery.data.map((match) => {
              const details = match.details as Record<string, unknown>;
              return (
                <div key={match.id} className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--color-muted)]">
                    <Badge tone="warn">
                      {Math.round(match.similarity_score * 100)}% similarity
                    </Badge>
                    <span>Kind: {match.match_kind}</span>
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="rounded border border-[var(--color-border)] p-3 text-sm">
                      <div className="text-xs font-semibold uppercase text-[var(--color-muted)] mb-1">
                        Submitted content
                      </div>
                      <p className="text-[var(--color-text)]">
                        {String(details.submitted_excerpt ?? match.recipe_id)}
                      </p>
                    </div>
                    <div className="rounded border border-[var(--color-border)] p-3 text-sm">
                      <div className="text-xs font-semibold uppercase text-[var(--color-muted)] mb-1">
                        Matched source
                      </div>
                      <p className="text-[var(--color-text)]">
                        {String(details.matched_excerpt ?? match.matched_recipe_id)}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="text-sm text-[var(--color-muted)]">{copy.moderation.noEvidenceText}</p>
        )}
      </section>

      <section className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 space-y-3">
        <h2 className="text-lg font-semibold text-[var(--color-text)]">
          {copy.moderation.strikesTitle}
        </h2>
        {strikesQuery.data ? (
          <div className="space-y-2 text-sm">
            <div className="text-xs text-[var(--color-muted)]">
              Active points: {strikesQuery.data.active_points} / {strikesQuery.data.suspend_threshold}
            </div>
            {strikesQuery.data.data.length === 0 ? (
              <p className="text-[var(--color-muted)]">{copy.moderation.noStrikesText}</p>
            ) : (
              <ul className="space-y-1">
                {strikesQuery.data.data.map((s) => (
                  <li key={s.id} className="text-[var(--color-text)]">
                    Severity {s.severity} ({s.points} pt): {s.reason}
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : null}
      </section>

      <section className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 space-y-4">
        <label className="block space-y-1 text-sm">
          <span className="font-medium text-[var(--color-text)]">
            {copy.moderation.notesLabel}
          </span>
          <textarea
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full rounded border border-[var(--color-border)] bg-[var(--color-bg)] p-2 text-sm text-[var(--color-text)]"
          />
        </label>

        {resolveMutation.isError ? (
          <p role="alert" className="text-sm text-[var(--color-danger)]">
            {resolveMutation.error.message}
          </p>
        ) : null}

        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            disabled={resolveMutation.isPending}
            onClick={() => resolveMutation.mutate({ action: "approve" })}
          >
            {copy.moderation.allowCta}
          </Button>
          <Button
            type="button"
            variant="danger"
            disabled={resolveMutation.isPending}
            onClick={() => resolveMutation.mutate({ action: "remove" })}
          >
            {copy.moderation.removeCta}
          </Button>
          <Button
            type="button"
            variant="secondary"
            disabled={resolveMutation.isPending}
            onClick={() => resolveMutation.mutate({ action: "warn_and_remove" })}
          >
            {copy.moderation.warnCta}
          </Button>
          <Button
            type="button"
            variant="secondary"
            disabled={resolveMutation.isPending}
            onClick={() =>
              resolveMutation.mutate({
                action: "warn_and_remove",
                strike: {
                  user_id: targetUserId,
                  points: 1,
                  severity: 1,
                  reason: notes.trim() || item.reason,
                },
              })
            }
          >
            {copy.moderation.strikeCta}
          </Button>
          <Button
            type="button"
            variant="danger"
            disabled={resolveMutation.isPending}
            onClick={() =>
              resolveMutation.mutate({
                action: "warn_and_remove",
                strike: {
                  user_id: targetUserId,
                  points: 5,
                  severity: 3,
                  reason: notes.trim() || item.reason,
                },
              })
            }
          >
            {copy.moderation.suspendCta}
          </Button>
          <Button
            type="button"
            variant="ghost"
            disabled={resolveMutation.isPending}
            onClick={() => resolveMutation.mutate({ action: "dismiss" })}
          >
            {copy.moderation.dismissCta}
          </Button>
        </div>
      </section>
    </div>
  );
}
