"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { copy } from "@cookalong/config";
import { Badge, Button, ErrorState, Skeleton } from "@cookalong/ui";
import { TicketTear } from "@/components/delight";
import { getApiClient } from "@/lib/api";
import { mapApiError, type ApiProblem } from "@/lib/errors";
import { dawatKeys } from "@/lib/query-keys";
import { DawatTimelineView } from "./DawatTimelineView";

interface DawatPlanDetailClientProps {
  planId: string;
}

export function DawatPlanDetailClient({ planId }: DawatPlanDetailClientProps) {
  const router = useRouter();
  const planQuery = useQuery({
    queryKey: dawatKeys.detail(planId),
    queryFn: async () => {
      const api = getApiClient();
      const res = await api.GET("/v1/dawat/plans/{id}", {
        params: { path: { id: planId } },
      });
      if (!res.response.ok || !res.data) {
        const errObj = (res as { error?: ApiProblem }).error ?? null;
        throw new Error(mapApiError({ status: res.response.status, problem: errObj }).message);
      }
      return res.data;
    },
  });

  if (planQuery.isLoading) {
    return (
      <div className="mx-auto max-w-4xl space-y-4 px-4 py-6">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-28 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (planQuery.isError || !planQuery.data) {
    return (
      <div className="mx-auto max-w-4xl space-y-4 px-4 py-6">
        <ErrorState
          message={planQuery.error?.message ?? copy.dawat.planNotFoundBody}
          onRetry={() => void planQuery.refetch()}
        />
        <Link href="/dawat">
          <Button type="button" variant="secondary">
            {copy.dawat.backToPlannerCta}
          </Button>
        </Link>
      </div>
    );
  }

  const plan = planQuery.data;

  return (
    <div className="mx-auto max-w-4xl space-y-8 px-4 py-6 text-[color:var(--text)]">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-[var(--border)] pb-4">
        <div className="space-y-2">
          <Link
            href="/dawat"
            className="text-xs font-bold text-[color:var(--text)] hover:underline"
          >
            ← {copy.dawat.backToPlannerCta}
          </Link>
          <h1 className="type-h1 text-[color:var(--text)]">{plan.title}</h1>
          <div className="flex flex-wrap gap-2 text-xs font-semibold tabular-nums">
            <Badge tone="neutral">{plan.dishes.length} dishes</Badge>
            <Badge tone="neutral">{plan.cooks} cook(s)</Badge>
            <Badge tone="neutral">{plan.burners} burner(s)</Badge>
            <Badge tone="neutral">{plan.ovens} oven(s)</Badge>
          </div>
        </div>
        <Link href={`/dawat/${plan.id}/run`}>
          <Button type="button">{copy.dawat.startRunModeCta}</Button>
        </Link>
      </header>

      <TicketTear
        title={plan.title}
        subtitle={`${plan.dishes.length} dishes · ${plan.cooks} cook(s)`}
        ctaLabel={copy.delight.ticketTearButton}
        onTear={() => router.push(`/dawat/${plan.id}/run`)}
      />

      <DawatTimelineView plan={plan} />
    </div>
  );
}
