"use client";

import { useQuery } from "@tanstack/react-query";
import { copy } from "@cookalong/config";
import { Badge, ErrorState, Skeleton } from "@cookalong/ui";

interface AiUsageResponse {
  creator_id: string;
  tier: string;
  credits_balance: number;
  credits_spent_total: number;
  total_cost_usd: number;
  ledger: Array<{
    id: string;
    job_id: string | null;
    credits: number;
    cost_usd: number;
    reason: string;
    created_at: string;
  }>;
}

export function StudioAiUsageClient() {
  const usageQuery = useQuery({
    queryKey: ["studio", "ai-usage-ledger"],
    queryFn: async () => {
      const res = await fetch("/api/v1/studio/ai-usage", { credentials: "include" });
      if (!res.ok) throw new Error("Failed to load AI usage.");
      return (await res.json()) as AiUsageResponse;
    },
  });

  const data = usageQuery.data;

  return (
    <main className="mx-auto max-w-5xl p-6 space-y-6 text-sm">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--ui-border)] pb-4">
        <h1 className="text-2xl font-semibold">{copy.studioAnalytics.aiUsageTitle}</h1>
        {data ? <Badge tone="info">{`Tier: ${data.tier}`}</Badge> : null}
      </header>

      {usageQuery.isPending ? <Skeleton className="h-48 w-full" /> : null}
      {usageQuery.isError ? (
        <ErrorState message={copy.errors.unknown} onRetry={() => void usageQuery.refetch()} />
      ) : null}

      {data ? (
        <>
          <section className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="border border-[var(--ui-border)] p-4">
              <div className="text-xs text-[var(--ui-muted)]">Credits remaining</div>
              <div className="text-2xl font-semibold">{data.credits_balance}</div>
            </div>
            <div className="border border-[var(--ui-border)] p-4">
              <div className="text-xs text-[var(--ui-muted)]">Credits spent</div>
              <div className="text-2xl font-semibold">{data.credits_spent_total}</div>
            </div>
            <div className="border border-[var(--ui-border)] p-4">
              <div className="text-xs text-[var(--ui-muted)]">Estimated spend</div>
              <div className="text-2xl font-semibold">{`$${data.total_cost_usd.toFixed(4)}`}</div>
            </div>
          </section>

          <section className="border border-[var(--ui-border)] p-4 space-y-3">
            <h2 className="font-semibold">Credits ledger</h2>
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[var(--ui-border)]">
                  <th className="py-1">Reason</th>
                  <th className="py-1">Credits</th>
                  <th className="py-1">Cost</th>
                  <th className="py-1">Date</th>
                </tr>
              </thead>
              <tbody>
                {data.ledger.map((row) => (
                  <tr key={row.id} className="border-b border-[var(--ui-border)]">
                    <td className="py-1.5">{row.reason}</td>
                    <td className="py-1.5 font-mono">
                      {row.credits > 0 ? `+${row.credits}` : row.credits}
                    </td>
                    <td className="py-1.5">{`$${row.cost_usd.toFixed(4)}`}</td>
                    <td className="py-1.5">{row.created_at.slice(0, 10)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </>
      ) : null}
    </main>
  );
}
