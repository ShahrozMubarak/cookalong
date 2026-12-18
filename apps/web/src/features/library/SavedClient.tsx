"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { copy } from "@cookalong/config";
import {
  Button,
  Dialog,
  EmptyState,
  ErrorState,
  Skeleton,
  useToast,
} from "@cookalong/ui";
import { RecipeCard, type RecipeCardItem } from "@/components/RecipeCard";
import { cookbookKeys } from "@/lib/query-keys";
import { useOfflineStore } from "@/stores/offlineStore";

interface SavedEntry {
  recipe: RecipeCardItem;
  saved_at: string;
}

export function SavedClient() {
  const queryClient = useQueryClient();
  const { notify } = useToast();
  const downloads = useOfflineStore((s) => s.downloads);

  const [sortBy, setSortBy] = useState<"recent" | "time" | "title">("recent");
  const [downloadedOnly, setDownloadedOnly] = useState(false);
  const [moveTargetId, setMoveTargetId] = useState<string | null>(null);

  const savedQuery = useQuery({
    queryKey: ["me", "saved"],
    queryFn: async () => {
      const res = await fetch("/api/v1/me/saved?limit=50", { credentials: "include" });
      if (!res.ok) throw new Error("Failed to load saved recipes.");
      return (await res.json()) as { data: SavedEntry[] };
    },
  });

  const cookbooksQuery = useQuery({
    queryKey: cookbookKeys.list(),
    enabled: Boolean(moveTargetId),
    queryFn: async () => {
      const res = await fetch("/api/v1/me/cookbooks", { credentials: "include" });
      if (!res.ok) return { data: [] as Array<{ id: string; title: string }> };
      return (await res.json()) as { data: Array<{ id: string; title: string }> };
    },
  });

  const removeMutation = useMutation({
    mutationFn: async (recipeId: string) => {
      const res = await fetch(`/api/v1/recipes/${encodeURIComponent(recipeId)}/save`, {
        method: "DELETE",
        credentials: "include",
      });
      if (!res.ok) throw new Error("Could not remove saved recipe.");
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["me", "saved"] }),
    onError: () => notify({ title: copy.errors.unknown, tone: "error" }),
  });

  const moveMutation = useMutation({
    mutationFn: async ({ cookbookId, recipeId }: { cookbookId: string; recipeId: string }) => {
      const res = await fetch(`/api/v1/cookbooks/${encodeURIComponent(cookbookId)}/recipes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ recipe_id: recipeId }),
      });
      if (!res.ok) throw new Error("Could not add to cookbook.");
    },
    onSuccess: () => {
      setMoveTargetId(null);
      notify({ title: "Added to cookbook", tone: "success" });
    },
    onError: () => notify({ title: copy.errors.unknown, tone: "error" }),
  });

  const visibleEntries = useMemo(() => {
    let list = [...(savedQuery.data?.data ?? [])];
    if (downloadedOnly) {
      list = list.filter((e) => downloads[e.recipe.id]?.status === "ready");
    }
    if (sortBy === "time") {
      list.sort((a, b) => a.recipe.total_min - b.recipe.total_min);
    } else if (sortBy === "title") {
      list.sort((a, b) => a.recipe.title.localeCompare(b.recipe.title));
    }
    return list;
  }, [savedQuery.data, downloadedOnly, downloads, sortBy]);

  return (
    <main className="mx-auto max-w-6xl p-6 space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] pb-4">
        <h1 className="type-h1 text-[color:var(--text)]">
          Saved <span className="rv-hl-tomato">recipes</span>
        </h1>
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <label className="flex items-center gap-2">
            <span>{copy.library.sortLabel}</span>
            <select
              aria-label={copy.library.sortLabel}
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as "recent" | "time" | "title")}
              className="ui-touch-target border border-[var(--ui-border)] bg-[var(--ui-bg)] px-2"
            >
              <option value="recent">{copy.library.sortRecent}</option>
              <option value="time">{copy.library.sortTime}</option>
              <option value="title">{copy.library.sortTitle}</option>
            </select>
          </label>
          <label className="inline-flex items-center gap-1.5 border border-[var(--ui-border)] px-3 py-1.5">
            <input
              type="checkbox"
              checked={downloadedOnly}
              onChange={(e) => setDownloadedOnly(e.target.checked)}
            />
            <span>{copy.library.downloadedOnly}</span>
          </label>
        </div>
      </header>

      {savedQuery.isPending ? <Skeleton className="h-40 w-full" /> : null}
      {savedQuery.isError ? (
        <ErrorState message={copy.errors.unknown} onRetry={() => void savedQuery.refetch()} />
      ) : null}

      {!savedQuery.isPending && !savedQuery.isError && visibleEntries.length === 0 ? (
        <EmptyState title={copy.library.savedEmptyTitle} description={copy.library.savedEmptyBody} />
      ) : null}

      {visibleEntries.length > 0 ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visibleEntries.map((entry) => (
            <RecipeCard
              key={entry.recipe.id}
              recipe={entry.recipe}
              extraFooter={
                <div className="flex flex-wrap gap-2 border-t border-[var(--ui-border)] pt-2">
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => setMoveTargetId(entry.recipe.id)}
                  >
                    {copy.library.moveToCookbook}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => removeMutation.mutate(entry.recipe.id)}
                  >
                    {copy.library.removeSaved}
                  </Button>
                </div>
              }
            />
          ))}
        </div>
      ) : null}

      <Dialog
        open={Boolean(moveTargetId)}
        onOpenChange={(open) => {
          if (!open) setMoveTargetId(null);
        }}
        title={copy.library.moveToCookbook}
      >
        <ul className="space-y-2 text-sm">
          {(cookbooksQuery.data?.data ?? []).map((cb) => (
            <li key={cb.id} className="flex items-center justify-between gap-2 border border-[var(--ui-border)] p-2">
              <span>{cb.title}</span>
              <Button
                type="button"
                variant="secondary"
                onClick={() =>
                  moveTargetId && moveMutation.mutate({ cookbookId: cb.id, recipeId: moveTargetId })
                }
              >
                Add
              </Button>
            </li>
          ))}
        </ul>
      </Dialog>
    </main>
  );
}
