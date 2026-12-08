"use client";

import { useQuery } from "@tanstack/react-query";
import { copy } from "@cookalong/config";
import { Badge, ErrorState, Skeleton } from "@cookalong/ui";
import { getApiClient } from "@/lib/api";
import { mapApiError, type ApiProblem } from "@/lib/errors";
import { opsKeys } from "@/lib/query-keys";

export function AdminMetricsClient() {
  const metricsQuery = useQuery({
    queryKey: opsKeys.adminMetrics(),
    queryFn: async () => {
      const api = getApiClient();
      const res = await api.GET("/v1/admin/metrics");
      if (!res.response.ok || !res.data) {
        const errObj = (res as { error?: ApiProblem }).error ?? null;
        throw new Error(mapApiError({ status: res.response.status, problem: errObj }).message);
      }
      return res.data;
    },
  });

  if (metricsQuery.isLoading) {
    return (
      <div className="mx-auto max-w-5xl space-y-4 px-4 py-6">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  if (metricsQuery.isError || !metricsQuery.data) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-6">
        <ErrorState
          message={metricsQuery.error?.message ?? copy.errors.unknown}
          onRetry={() => void metricsQuery.refetch()}
        />
      </div>
    );
  }

  const m = metricsQuery.data;

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-6">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-4">
        <div>
          <h1 className="type-h1 text-[color:var(--text)]">{copy.admin.metricsTitle}</h1>
          <p className="text-sm font-medium text-[color:var(--text)]">{copy.admin.metricsSubtitle}</p>
        </div>
        <div className="flex items-center gap-2">
          <Badge tone={m.status === "healthy" ? "info" : "warn"}>{m.status}</Badge>
          <Badge tone="neutral">AI: {m.ai_mode}</Badge>
        </div>
      </header>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
          <div className="text-xs uppercase text-[var(--color-muted)]">Active users</div>
          <div className="mt-1 text-2xl font-bold text-[var(--color-text)]">
            {m.users.active_users}
          </div>
        </div>
        <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
          <div className="text-xs uppercase text-[var(--color-muted)]">Moderation backlog</div>
          <div className="mt-1 text-2xl font-bold text-[var(--color-text)]">
            {m.moderation.pending_reports} pending · {m.moderation.held_reports} held
          </div>
        </div>
        <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
          <div className="text-xs uppercase text-[var(--color-muted)]">AI daily headroom</div>
          <div className="mt-1 text-2xl font-bold text-[var(--color-text)]">
            ${m.ai.remaining_budget_usd.toFixed(2)} / ${m.ai.daily_budget_usd.toFixed(2)}
          </div>
        </div>
      </div>

      <section className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 space-y-3">
        <h2 className="text-base font-semibold text-[var(--color-text)]">System probes</h2>
        <div className="flex flex-wrap gap-3">
          {Object.entries(m.probes).map(([probe, ok]) => (
            <Badge key={probe} tone={ok ? "info" : "warn"}>
              {probe}: {ok ? "ok" : "down"}
            </Badge>
          ))}
        </div>
      </section>

      <section className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 space-y-3">
        <h2 className="text-base font-semibold text-[var(--color-text)]">Queue & job health</h2>
        <table className="w-full text-left text-sm" data-testid="metrics-jobs-table">
          <thead className="border-b border-[var(--color-border)] text-xs text-[var(--color-muted)]">
            <tr>
              <th className="py-2">Job status</th>
              <th className="py-2">Count</th>
            </tr>
          </thead>
          <tbody>
            {Object.entries(m.ai.jobs_by_status).map(([status, count]) => (
              <tr key={status} className="border-b border-[var(--color-border)] last:border-b-0">
                <td className="py-2 font-mono text-xs">{status}</td>
                <td className="py-2">{count}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
