"use client";

import Link from "next/link";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { copy } from "@cookalong/config";
import { Badge, Button, EmptyState, ErrorState, Skeleton } from "@cookalong/ui";
import { getApiClient } from "@/lib/api";
import { mapApiError, type ApiProblem } from "@/lib/errors";
import { opsKeys } from "@/lib/query-keys";

type VerdictFilter = "" | "pending" | "approved" | "held" | "removed" | "dismissed";
type KindFilter = "" | "recipe" | "comment" | "cooked_post" | "media" | "user";
type SourceFilter = "" | "auto" | "user_report" | "copy_detection";

export function ModQueueClient() {
  const [verdict, setVerdict] = useState<VerdictFilter>("");
  const [targetKind, setTargetKind] = useState<KindFilter>("");
  const [source, setSource] = useState<SourceFilter>("");

  const queueQuery = useQuery({
    queryKey: [...opsKeys.modQueue(), verdict, targetKind, source],
    queryFn: async () => {
      const api = getApiClient();
      const res = await api.GET("/v1/moderation/queue", {
        params: {
          query: {
            limit: 50,
            ...(verdict ? { verdict } : {}),
            ...(targetKind ? { target_kind: targetKind } : {}),
            ...(source ? { source } : {}),
          },
        },
      });
      if (!res.response.ok || !res.data) {
        const errObj = (res as { error?: ApiProblem }).error ?? null;
        throw new Error(mapApiError({ status: res.response.status, problem: errObj }).message);
      }
      return res.data.data;
    },
  });

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-6 text-[color:var(--text)]">
      <header className="space-y-1 border-b border-[var(--border)] pb-4">
        <h1 className="type-h1 text-[color:var(--text)]">{copy.moderation.title}</h1>
        <p className="text-sm font-medium text-[color:var(--text)]">{copy.moderation.subtitle}</p>
      </header>

      <section
        aria-label="Queue filters"
        className="grid grid-cols-1 gap-3 rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface)] p-4 sm:grid-cols-3"
      >
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium text-[var(--color-text)]">
            {copy.moderation.filterVerdictLabel}
          </span>
          <select
            value={verdict}
            onChange={(e) => setVerdict(e.target.value as VerdictFilter)}
            className="ui-touch-target rounded border border-[var(--color-border)] bg-[var(--color-bg)] px-2 text-sm text-[var(--color-text)]"
          >
            <option value="">All verdicts</option>
            <option value="pending">pending</option>
            <option value="held">held</option>
            <option value="approved">approved</option>
            <option value="removed">removed</option>
            <option value="dismissed">dismissed</option>
          </select>
        </label>

        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium text-[var(--color-text)]">
            {copy.moderation.filterKindLabel}
          </span>
          <select
            value={targetKind}
            onChange={(e) => setTargetKind(e.target.value as KindFilter)}
            className="ui-touch-target rounded border border-[var(--color-border)] bg-[var(--color-bg)] px-2 text-sm text-[var(--color-text)]"
          >
            <option value="">All types</option>
            <option value="recipe">recipe</option>
            <option value="comment">comment</option>
            <option value="cooked_post">cooked_post</option>
            <option value="media">media</option>
            <option value="user">user</option>
          </select>
        </label>

        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium text-[var(--color-text)]">
            {copy.moderation.filterSourceLabel}
          </span>
          <select
            value={source}
            onChange={(e) => setSource(e.target.value as SourceFilter)}
            className="ui-touch-target rounded border border-[var(--color-border)] bg-[var(--color-bg)] px-2 text-sm text-[var(--color-text)]"
          >
            <option value="">All sources</option>
            <option value="copy_detection">copy_detection</option>
            <option value="user_report">user_report</option>
            <option value="auto">auto</option>
          </select>
        </label>
      </section>

      {queueQuery.isLoading ? (
        <Skeleton className="h-56 w-full" />
      ) : queueQuery.isError ? (
        <ErrorState
          message={queueQuery.error.message}
          onRetry={() => void queueQuery.refetch()}
        />
      ) : !queueQuery.data || queueQuery.data.length === 0 ? (
        <EmptyState title={copy.moderation.emptyTitle} description={copy.moderation.emptyBody} />
      ) : (
        <div className="overflow-x-auto rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)]">
          <table className="w-full text-left text-sm" data-testid="mod-queue-table">
            <thead className="border-b border-[var(--color-border)] text-xs uppercase text-[var(--color-muted)]">
              <tr>
                <th className="p-3">Confidence</th>
                <th className="p-3">Type</th>
                <th className="p-3">Source</th>
                <th className="p-3">Reason</th>
                <th className="p-3">Verdict</th>
                <th className="p-3">Action</th>
              </tr>
            </thead>
            <tbody>
              {queueQuery.data.map((item) => (
                <tr key={item.id} className="border-b border-[var(--color-border)] last:border-b-0">
                  <td className="p-3 font-mono">{Math.round(item.confidence_score * 100)}%</td>
                  <td className="p-3">{item.target_kind}</td>
                  <td className="p-3">{item.source}</td>
                  <td className="p-3">{item.reason}</td>
                  <td className="p-3">
                    <Badge tone={item.verdict === "pending" || item.verdict === "held" ? "warn" : "info"}>
                      {item.verdict}
                    </Badge>
                  </td>
                  <td className="p-3">
                    <Link href={`/mod/items/${item.id}`}>
                      <Button type="button" variant="secondary">
                        {copy.moderation.openItemCta}
                      </Button>
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
