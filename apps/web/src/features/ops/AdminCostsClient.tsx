"use client";

import { useQuery } from "@tanstack/react-query";
import { copy } from "@cookalong/config";
import { ErrorState, Skeleton } from "@cookalong/ui";
import { getApiClient } from "@/lib/api";
import { mapApiError, type ApiProblem } from "@/lib/errors";
import { opsKeys } from "@/lib/query-keys";

export function AdminCostsClient() {
  const costsQuery = useQuery({
    queryKey: opsKeys.adminCosts(),
    queryFn: async () => {
      const api = getApiClient();
      const res = await api.GET("/v1/admin/costs");
      if (!res.response.ok || !res.data) {
        const errObj = (res as { error?: ApiProblem }).error ?? null;
        throw new Error(mapApiError({ status: res.response.status, problem: errObj }).message);
      }
      return res.data;
    },
  });

  if (costsQuery.isLoading) {
    return (
      <div className="mx-auto max-w-5xl space-y-4 px-4 py-6">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  if (costsQuery.isError || !costsQuery.data) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-6">
        <ErrorState
          message={costsQuery.error?.message ?? copy.errors.unknown}
          onRetry={() => void costsQuery.refetch()}
        />
      </div>
    );
  }

  const data = costsQuery.data;
  const maxDayCost = Math.max(1, ...data.by_day.map((d) => d.cost_usd));

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-6 text-[color:var(--text)] tabular-nums">
      <header className="space-y-1 border-b border-[var(--border)] pb-4">
        <h1 className="type-h1 text-[color:var(--text)]">{copy.admin.costsTitle}</h1>
        <p className="text-sm font-medium text-[color:var(--text)]">{copy.admin.costsSubtitle}</p>
      </header>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface)] p-4">
          <div className="text-xs font-bold uppercase text-[color:var(--text)]">
            {copy.admin.dailyBudgetLabel}
          </div>
          <div className="mt-1 text-2xl font-extrabold text-[color:var(--text)]">
            ${data.daily_budget_usd.toFixed(2)}
          </div>
        </div>
        <div className="rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface)] p-4">
          <div className="text-xs font-bold uppercase text-[color:var(--text)]">
            {copy.admin.totalSpentLabel}
          </div>
          <div className="mt-1 text-2xl font-extrabold text-[color:var(--text)]">
            ${data.total_spent_usd.toFixed(2)}
          </div>
        </div>
      </div>

      <section className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 space-y-3">
        <h2 className="text-base font-semibold text-[var(--color-text)]">Spend by day</h2>
        <div className="space-y-2">
          {data.by_day.map((row) => (
            <div key={row.day} className="space-y-1 text-xs">
              <div className="flex justify-between text-[var(--color-text)]">
                <span>{row.day}</span>
                <span>
                  ${row.cost_usd.toFixed(2)} ({row.credits_spent} credits · {row.events} events)
                </span>
              </div>
              <div className="h-2 w-full rounded bg-[var(--color-surface-elevated)]">
                <div
                  className="h-2 rounded bg-[var(--color-text)]"
                  style={{ width: `${Math.round((row.cost_usd / maxDayCost) * 100)}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </section>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <section className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 space-y-2">
          <h2 className="text-base font-semibold text-[var(--color-text)]">By job kind</h2>
          <table className="w-full text-left text-sm" data-testid="costs-by-job">
            <thead className="border-b border-[var(--color-border)] text-xs text-[var(--color-muted)]">
              <tr>
                <th className="py-2">Kind</th>
                <th className="py-2">Jobs</th>
                <th className="py-2">Cost</th>
              </tr>
            </thead>
            <tbody>
              {data.by_job_kind.map((j) => (
                <tr key={j.kind} className="border-b border-[var(--color-border)] last:border-b-0">
                  <td className="py-2 font-mono text-xs">{j.kind}</td>
                  <td className="py-2">{j.jobs}</td>
                  <td className="py-2">${j.cost_usd.toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 space-y-2">
          <h2 className="text-base font-semibold text-[var(--color-text)]">By creator</h2>
          <table className="w-full text-left text-sm" data-testid="costs-by-creator">
            <thead className="border-b border-[var(--color-border)] text-xs text-[var(--color-muted)]">
              <tr>
                <th className="py-2">User ID</th>
                <th className="py-2">Credits</th>
                <th className="py-2">Cost</th>
              </tr>
            </thead>
            <tbody>
              {data.by_creator.map((c) => (
                <tr key={c.user_id} className="border-b border-[var(--color-border)] last:border-b-0">
                  <td className="py-2 font-mono text-xs">{c.user_id.slice(0, 8)}…</td>
                  <td className="py-2">{c.credits_spent}</td>
                  <td className="py-2">${c.cost_usd.toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>
    </div>
  );
}
