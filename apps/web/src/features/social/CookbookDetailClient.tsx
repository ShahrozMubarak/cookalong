"use client";

import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { copy, ROUTES } from "@cookalong/config";
import {
  Badge,
  Button,
  Dialog,
  EmptyState,
  ErrorState,
  Skeleton,
  useToast,
} from "@cookalong/ui";
import type { RecipeCardItem } from "@/components/RecipeCard";
import { cookbookKeys } from "@/lib/query-keys";

interface CookbookDetail {
  id: string;
  owner_id: string;
  title: string;
  slug: string;
  description: string;
  visibility: "private" | "public" | "family";
  recipes_count: number;
  items: Array<{
    recipe: RecipeCardItem;
    note: string;
    position: number;
  }>;
}

export function CookbookDetailClient({ id }: { id: string }) {
  const queryClient = useQueryClient();
  const { notify } = useToast();

  const [addOpen, setAddOpen] = useState(false);
  const [dragIndex, setDragIndex] = useState<number | null>(null);

  const detailQuery = useQuery({
    queryKey: cookbookKeys.detail(id),
    queryFn: async () => {
      const res = await fetch(`/api/v1/cookbooks/${encodeURIComponent(id)}`, {
        credentials: "include",
      });
      if (!res.ok) throw new Error("Could not load cookbook.");
      return (await res.json()) as CookbookDetail;
    },
  });

  const catalogQuery = useQuery({
    queryKey: ["cookbook-add-catalog"],
    enabled: addOpen,
    queryFn: async () => {
      const res = await fetch("/api/v1/search?limit=8", { credentials: "include" });
      if (!res.ok) return { data: [] as Array<{ recipe: RecipeCardItem }> };
      return (await res.json()) as { data: Array<{ recipe: RecipeCardItem }> };
    },
  });

  const visibilityMutation = useMutation({
    mutationFn: async (visibility: "private" | "public" | "family") => {
      const res = await fetch(`/api/v1/cookbooks/${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ visibility }),
      });
      if (!res.ok) throw new Error("Failed to update visibility.");
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: cookbookKeys.detail(id) });
      void queryClient.invalidateQueries({ queryKey: cookbookKeys.list() });
    },
  });

  const addRecipeMutation = useMutation({
    mutationFn: async (recipeId: string) => {
      const res = await fetch(`/api/v1/cookbooks/${encodeURIComponent(id)}/recipes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ recipe_id: recipeId }),
      });
      if (!res.ok) throw new Error("Failed to add recipe.");
    },
    onSuccess: () => {
      setAddOpen(false);
      void queryClient.invalidateQueries({ queryKey: cookbookKeys.detail(id) });
      void queryClient.invalidateQueries({ queryKey: cookbookKeys.list() });
    },
  });

  const removeRecipeMutation = useMutation({
    mutationFn: async (recipeId: string) => {
      const res = await fetch(
        `/api/v1/cookbooks/${encodeURIComponent(id)}/recipes/${encodeURIComponent(recipeId)}`,
        {
          method: "DELETE",
          credentials: "include",
        },
      );
      if (!res.ok) throw new Error("Failed to remove recipe.");
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: cookbookKeys.detail(id) });
      void queryClient.invalidateQueries({ queryKey: cookbookKeys.list() });
    },
  });

  const reorderMutation = useMutation({
    mutationFn: async (recipeIds: string[]) => {
      const res = await fetch(`/api/v1/cookbooks/${encodeURIComponent(id)}/reorder`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ recipe_ids: recipeIds }),
      });
      if (!res.ok) throw new Error("Failed to reorder recipes.");
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: cookbookKeys.detail(id) });
    },
  });

  const handleMove = (fromIdx: number, toIdx: number) => {
    const items = detailQuery.data?.items ?? [];
    if (toIdx < 0 || toIdx >= items.length || fromIdx === toIdx) return;
    const nextIds = items.map((i) => i.recipe.id);
    const [moved] = nextIds.splice(fromIdx, 1);
    if (!moved) return;
    nextIds.splice(toIdx, 0, moved);
    reorderMutation.mutate(nextIds);
  };

  const handleShare = async () => {
    const sharePath = `/c/${id}`;
    const url = typeof window !== "undefined" ? `${window.location.origin}${sharePath}` : sharePath;
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(url).catch(() => undefined);
    }
    notify({ title: copy.cookbooks.linkCopied, tone: "success" });
  };

  if (detailQuery.isPending) {
    return (
      <main className="mx-auto max-w-5xl p-6">
        <Skeleton className="h-40 w-full" />
      </main>
    );
  }

  if (detailQuery.isError || !detailQuery.data) {
    return (
      <main className="mx-auto max-w-5xl p-6 space-y-3">
        <ErrorState message={copy.cookbooks.notFoundTitle} onRetry={() => void detailQuery.refetch()} />
        <Link href={ROUTES.cookbooks} className="underline text-sm">
          {copy.cookbooks.title}
        </Link>
      </main>
    );
  }

  const cookbook = detailQuery.data;

  return (
    <main className="mx-auto max-w-5xl p-6 space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--ui-border)] pb-4">
        <div className="space-y-1">
          <Link href={ROUTES.cookbooks} className="text-xs underline text-[var(--ui-muted)]">
            {`← ${copy.cookbooks.title}`}
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold">{cookbook.title}</h1>
            <Badge>{copy.cookbooks.visibilityOptions[cookbook.visibility] ?? cookbook.visibility}</Badge>
          </div>
          {cookbook.description ? <p className="text-sm text-[var(--ui-muted)]">{cookbook.description}</p> : null}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="text-xs flex items-center gap-2">
            <span>{copy.cookbooks.visibilityLabel}</span>
            <select
              aria-label={copy.cookbooks.visibilityLabel}
              value={cookbook.visibility}
              onChange={(e) =>
                visibilityMutation.mutate(e.target.value as "private" | "public" | "family")
              }
              className="ui-touch-target border border-[var(--ui-border)] bg-[var(--ui-bg)] px-2 text-sm"
            >
              <option value="private">{copy.cookbooks.visibilityOptions.private}</option>
              <option value="public">{copy.cookbooks.visibilityOptions.public}</option>
              <option value="family">{copy.cookbooks.visibilityOptions.family}</option>
            </select>
          </label>
          <Button type="button" variant="secondary" onClick={() => setAddOpen(true)}>
            {copy.cookbooks.addRecipes}
          </Button>
          <Button type="button" variant="secondary" onClick={() => void handleShare()}>
            {copy.cookbooks.shareLink}
          </Button>
          {cookbook.visibility === "public" ? (
            <Link
              href={`/c/${cookbook.id}`}
              className="ui-touch-target inline-flex items-center border border-[var(--ui-border)] px-3 text-sm underline"
            >
              Public link
            </Link>
          ) : null}
        </div>
      </header>

      {cookbook.items.length === 0 ? (
        <EmptyState
          title={copy.cookbooks.emptyRecipes}
          action={
            <Button type="button" onClick={() => setAddOpen(true)}>
              {copy.cookbooks.addRecipes}
            </Button>
          }
        />
      ) : (
        <ol className="space-y-3">
          {cookbook.items.map((item, idx) => (
            <li
              key={item.recipe.id}
              draggable
              onDragStart={() => setDragIndex(idx)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => {
                if (dragIndex !== null) handleMove(dragIndex, idx);
                setDragIndex(null);
              }}
              className="border border-[var(--ui-border)] p-4 flex flex-wrap items-center justify-between gap-3"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono text-[var(--ui-muted)]">{`#${idx + 1}`}</span>
                  <Link href={`/r/${item.recipe.slug}`} className="font-semibold underline">
                    {item.recipe.title}
                  </Link>
                </div>
                <div className="text-xs text-[var(--ui-muted)]">
                  {`${item.recipe.total_min} min · ${item.recipe.difficulty}`}
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  aria-label={`${copy.cookbooks.moveUp} ${item.recipe.title}`}
                  disabled={idx === 0 || reorderMutation.isPending}
                  onClick={() => handleMove(idx, idx - 1)}
                >
                  {copy.cookbooks.moveUp}
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  aria-label={`${copy.cookbooks.moveDown} ${item.recipe.title}`}
                  disabled={idx === cookbook.items.length - 1 || reorderMutation.isPending}
                  onClick={() => handleMove(idx, idx + 1)}
                >
                  {copy.cookbooks.moveDown}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => removeRecipeMutation.mutate(item.recipe.id)}
                >
                  {copy.cookbooks.removeRecipe}
                </Button>
              </div>
            </li>
          ))}
        </ol>
      )}

      <Dialog open={addOpen} onOpenChange={setAddOpen} title={copy.cookbooks.addRecipes}>
        <ul className="space-y-2">
          {(catalogQuery.data?.data ?? []).map(({ recipe }) => {
            const already = cookbook.items.some((i) => i.recipe.id === recipe.id);
            return (
              <li
                key={recipe.id}
                className="flex items-center justify-between gap-2 border border-[var(--ui-border)] p-2 text-sm"
              >
                <span>{recipe.title}</span>
                <Button
                  type="button"
                  variant="secondary"
                  disabled={already || addRecipeMutation.isPending}
                  onClick={() => addRecipeMutation.mutate(recipe.id)}
                >
                  {already ? "Added" : "Add"}
                </Button>
              </li>
            );
          })}
        </ul>
      </Dialog>
    </main>
  );
}
