"use client";

import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { copy, ROUTES } from "@cookalong/config";
import { Badge, Button, EmptyState, ErrorState, Input, Skeleton, useToast } from "@cookalong/ui";
import { UnverifiedGate } from "@/features/auth/components/UnverifiedGate";
import { studioKeys } from "@/lib/query-keys";

interface StudioRecipeRow {
  id: string;
  slug: string;
  title: string;
  status: "draft" | "processing" | "review" | "published" | "removed";
  visibility: string;
  version_no: number;
  views: number;
  cook_through_rate: number;
  updated_at: string;
}

export function StudioRecipesClient() {
  const queryClient = useQueryClient();
  const { notify } = useToast();

  const [statusFilter, setStatusFilter] = useState("");
  const [search, setSearch] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const recipesQuery = useQuery({
    queryKey: studioKeys.recipes({ status: statusFilter, q: search }),
    queryFn: async () => {
      const qs = new URLSearchParams();
      if (statusFilter) qs.set("status", statusFilter);
      if (search.trim()) qs.set("q", search.trim());
      const res = await fetch(`/api/v1/studio/recipes?${qs.toString()}`, {
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to load studio recipes.");
      return (await res.json()) as { data: StudioRecipeRow[] };
    },
  });

  const duplicateMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/v1/recipes/${encodeURIComponent(id)}/duplicate`, {
        method: "POST",
        credentials: "include",
      });
      if (!res.ok) throw new Error("Duplicate failed.");
    },
    onSuccess: () => {
      notify({ title: "Draft copy created", tone: "success" });
      void queryClient.invalidateQueries({ queryKey: studioKeys.all });
    },
  });

  const unpublishMutation = useMutation({
    mutationFn: async (ids: string[]) => {
      await Promise.all(
        ids.map((id) =>
          fetch(`/api/v1/recipes/${encodeURIComponent(id)}/unpublish`, {
            method: "POST",
            credentials: "include",
          }),
        ),
      );
    },
    onSuccess: () => {
      setSelectedIds([]);
      void queryClient.invalidateQueries({ queryKey: studioKeys.all });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (ids: string[]) => {
      await Promise.all(
        ids.map((id) =>
          fetch(`/api/v1/recipes/${encodeURIComponent(id)}`, {
            method: "DELETE",
            credentials: "include",
          }),
        ),
      );
    },
    onSuccess: () => {
      setSelectedIds([]);
      void queryClient.invalidateQueries({ queryKey: studioKeys.all });
    },
  });

  const rows = recipesQuery.data?.data ?? [];

  const toggleSelect = (id: string) => {
    setSelectedIds((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]));
  };

  return (
    <main className="mx-auto max-w-6xl p-6 space-y-6 text-sm">
      <UnverifiedGate actionLabel="publish recipes" />

      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--ui-border)] pb-4">
        <h1 className="text-2xl font-semibold">{copy.studio.recipesTitle}</h1>
        <Link
          href={ROUTES.studioNewRecipe}
          className="ui-touch-target inline-flex items-center border border-[var(--ui-fg)] bg-[var(--ui-fg)] px-4 font-medium text-[var(--ui-bg)]"
        >
          {copy.studio.newRecipeCta}
        </Link>
      </header>

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-wrap items-end gap-2">
          <div className="min-w-[220px]">
            <Input
              label="Filter recipes"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={copy.studio.searchPlaceholder}
            />
          </div>
          <div className="flex flex-wrap gap-1" role="group" aria-label="Status filter">
            {(["", "draft", "review", "published"] as const).map((st) => (
              <Button
                key={st || "all"}
                type="button"
                variant={statusFilter === st ? "primary" : "secondary"}
                aria-pressed={statusFilter === st}
                onClick={() => setStatusFilter(st)}
              >
                {st ? st : copy.studio.statusAll}
              </Button>
            ))}
          </div>
        </div>

        {selectedIds.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => unpublishMutation.mutate(selectedIds)}
            >
              {copy.studio.bulkUnpublish}
            </Button>
            <Button type="button" variant="ghost" onClick={() => deleteMutation.mutate(selectedIds)}>
              {copy.studio.bulkDelete}
            </Button>
          </div>
        ) : null}
      </div>

      {recipesQuery.isPending ? <Skeleton className="h-48 w-full" /> : null}
      {recipesQuery.isError ? (
        <ErrorState message={copy.errors.unknown} onRetry={() => void recipesQuery.refetch()} />
      ) : null}

      {!recipesQuery.isPending && !recipesQuery.isError && rows.length === 0 ? (
        <EmptyState title={copy.common.empty} />
      ) : null}

      {rows.length > 0 ? (
        <ul className="space-y-3">
          {rows.map((row) => (
            <li
              key={row.id}
              className="border border-[var(--ui-border)] p-4 flex flex-wrap items-center justify-between gap-4"
            >
              <div className="flex items-start gap-3">
                <input
                  type="checkbox"
                  aria-label={`Select ${row.title}`}
                  checked={selectedIds.includes(row.id)}
                  onChange={() => toggleSelect(row.id)}
                  className="mt-1"
                />
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/studio/recipes/${row.id}/edit`}
                      className="font-semibold text-base underline"
                    >
                      {row.title}
                    </Link>
                    <Badge tone={row.status === "published" ? "info" : "neutral"}>{row.status}</Badge>
                    <Badge>{row.visibility}</Badge>
                    <span className="text-xs text-[var(--ui-muted)]">{`v${row.version_no}`}</span>
                  </div>
                  <div className="text-xs text-[var(--ui-muted)]">
                    {`${row.views} views · ${row.cook_through_rate}% cook-through · Updated ${row.updated_at.slice(0, 10)}`}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <Link
                  href={`/studio/recipes/${row.id}/edit`}
                  className="ui-touch-target inline-flex items-center border border-[var(--ui-border)] px-3"
                >
                  {copy.studio.editAction}
                </Link>
                <Link
                  href={`/studio/recipes/${row.id}/analytics`}
                  className="ui-touch-target inline-flex items-center border border-[var(--ui-border)] px-3"
                >
                  {copy.studio.analyticsAction}
                </Link>
                {row.status === "published" ? (
                  <Link
                    href={`/r/${row.slug}`}
                    className="ui-touch-target inline-flex items-center border border-[var(--ui-border)] px-3"
                  >
                    {copy.studio.viewLiveAction}
                  </Link>
                ) : null}
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => duplicateMutation.mutate(row.id)}
                >
                  {copy.studio.duplicateAction}
                </Button>
                {row.status === "published" ? (
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => unpublishMutation.mutate([row.id])}
                  >
                    {copy.studio.unpublishAction}
                  </Button>
                ) : null}
                <Button type="button" variant="ghost" onClick={() => deleteMutation.mutate([row.id])}>
                  {copy.studio.deleteAction}
                </Button>
              </div>
            </li>
          ))}
        </ul>
      ) : null}
    </main>
  );
}
