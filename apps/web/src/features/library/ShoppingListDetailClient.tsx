"use client";

import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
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
import { listKeys } from "@/lib/query-keys";

interface ShoppingItem {
  id: string;
  list_id: string;
  name: string;
  category?: string;
  quantity: number | null;
  unit_code: string | null;
  checked: boolean;
}

interface ShoppingListDetail {
  id: string;
  title: string;
  items: ShoppingItem[];
}

export function ShoppingListDetailClient({ id }: { id: string }) {
  const queryClient = useQueryClient();
  const { notify } = useToast();

  const [addOpen, setAddOpen] = useState(false);
  const [mergeSummary, setMergeSummary] = useState<string[] | null>(null);

  const detailQuery = useQuery({
    queryKey: listKeys.detail(id),
    queryFn: async () => {
      const res = await fetch(`/api/v1/shopping-lists/${encodeURIComponent(id)}`, {
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to load shopping list.");
      return (await res.json()) as ShoppingListDetail;
    },
  });

  const recipesQuery = useQuery({
    queryKey: ["shopping-add-recipe-catalog"],
    enabled: addOpen,
    queryFn: async () => {
      const res = await fetch("/api/v1/search?limit=8", { credentials: "include" });
      if (!res.ok) return { data: [] as Array<{ recipe: { id: string; title: string } }> };
      return (await res.json()) as { data: Array<{ recipe: { id: string; title: string } }> };
    },
  });

  const updateItemMutation = useMutation({
    mutationFn: async ({
      itemId,
      patch,
    }: {
      itemId: string;
      patch: Partial<Pick<ShoppingItem, "checked" | "quantity" | "unit_code">>;
    }) => {
      const res = await fetch(
        `/api/v1/shopping-lists/${encodeURIComponent(id)}/items/${encodeURIComponent(itemId)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify(patch),
        },
      );
      if (!res.ok) throw new Error("Update failed.");
      return (await res.json()) as ShoppingListDetail;
    },
    onSuccess: (updated) => queryClient.setQueryData(listKeys.detail(id), updated),
  });

  const addRecipeMutation = useMutation({
    mutationFn: async (recipeId: string) => {
      const res = await fetch(`/api/v1/shopping-lists/${encodeURIComponent(id)}/add-recipe`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ recipe_id: recipeId }),
      });
      if (!res.ok) throw new Error("Failed to add recipe.");
      return (await res.json()) as ShoppingListDetail;
    },
    onSuccess: (updated) => {
      queryClient.setQueryData(listKeys.detail(id), updated);
      setAddOpen(false);
    },
  });

  const mergeMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch(`/api/v1/shopping-lists/${encodeURIComponent(id)}/merge`, {
        method: "POST",
        credentials: "include",
      });
      if (!res.ok) throw new Error("Merge failed.");
      return (await res.json()) as {
        list: ShoppingListDetail;
        merged_count: number;
        merged_items: string[];
      };
    },
    onSuccess: (data) => {
      queryClient.setQueryData(listKeys.detail(id), data.list);
      setMergeSummary(data.merged_items);
      notify({ title: `${copy.library.mergedToast} (${data.merged_count})`, tone: "success" });
    },
  });

  const clearCheckedMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch(`/api/v1/shopping-lists/${encodeURIComponent(id)}/clear-checked`, {
        method: "POST",
        credentials: "include",
      });
      if (!res.ok) throw new Error("Clear failed.");
      return (await res.json()) as ShoppingListDetail;
    },
    onSuccess: (updated) => queryClient.setQueryData(listKeys.detail(id), updated),
  });

  const groupedByCategory = useMemo(() => {
    const items = detailQuery.data?.items ?? [];
    const groups = new Map<string, ShoppingItem[]>();
    for (const item of items) {
      const cat = item.category || "General";
      const cur = groups.get(cat) ?? [];
      cur.push(item);
      groups.set(cat, cur);
    }
    return Array.from(groups.entries());
  }, [detailQuery.data]);

  const handleShareText = async () => {
    const items = detailQuery.data?.items ?? [];
    const text = [
      detailQuery.data?.title ?? "Shopping list",
      ...items.map(
        (i) =>
          `${i.checked ? "[x]" : "[ ]"} ${i.quantity ?? ""} ${i.unit_code ?? ""} ${i.name}`.trim(),
      ),
    ].join("\n");
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text).catch(() => undefined);
    }
    notify({ title: copy.library.listCopied, tone: "success" });
  };

  if (detailQuery.isPending) {
    return (
      <main className="mx-auto max-w-4xl p-6">
        <Skeleton className="h-40 w-full" />
      </main>
    );
  }

  if (detailQuery.isError || !detailQuery.data) {
    return (
      <main className="mx-auto max-w-4xl p-6">
        <ErrorState message={copy.errors.unknown} onRetry={() => void detailQuery.refetch()} />
      </main>
    );
  }

  const list = detailQuery.data;

  return (
    <main className="mx-auto max-w-4xl p-6 space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--ui-border)] pb-4">
        <div className="space-y-1">
          <Link href={ROUTES.lists} className="text-xs underline text-[var(--ui-muted)]">
            {`← ${copy.library.listsTitle}`}
          </Link>
          <h1 className="text-2xl font-semibold">{list.title}</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="secondary" onClick={() => setAddOpen(true)}>
            {copy.library.addRecipeToList}
          </Button>
          <Button type="button" variant="secondary" onClick={() => mergeMutation.mutate()}>
            {copy.library.mergeDuplicates}
          </Button>
          <Button type="button" variant="secondary" onClick={() => clearCheckedMutation.mutate()}>
            {copy.library.clearChecked}
          </Button>
          <Button type="button" variant="ghost" onClick={() => void handleShareText()}>
            {copy.library.shareList}
          </Button>
        </div>
      </header>

      {mergeSummary && mergeSummary.length > 0 ? (
        <div className="border border-[var(--ui-border)] bg-[var(--ui-surface)] p-3 text-sm space-y-1">
          <div className="font-medium">{copy.library.mergedToast}:</div>
          <ul className="list-disc pl-5 text-xs">
            {mergeSummary.map((line, i) => (
              <li key={i}>{line}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {list.items.length === 0 ? (
        <EmptyState title={copy.library.itemsEmpty} />
      ) : (
        <div className="space-y-6">
          {groupedByCategory.map(([category, items]) => (
            <section key={category} aria-label={category} className="space-y-2">
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-semibold">{category}</h2>
                <Badge>{String(items.length)}</Badge>
              </div>
              <ul className="space-y-2">
                {items.map((item) => (
                  <li
                    key={item.id}
                    className="border border-[var(--ui-border)] p-3 flex flex-wrap items-center justify-between gap-3 text-sm"
                  >
                    <label className="inline-flex items-center gap-2 flex-1 min-w-[160px]">
                      <input
                        type="checkbox"
                        checked={item.checked}
                        onChange={(e) =>
                          updateItemMutation.mutate({
                            itemId: item.id,
                            patch: { checked: e.target.checked },
                          })
                        }
                      />
                      <span className={item.checked ? "line-through text-[var(--ui-muted)]" : ""}>
                        {item.name}
                      </span>
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        aria-label={`Quantity for ${item.name}`}
                        value={item.quantity ?? ""}
                        onChange={(e) =>
                          updateItemMutation.mutate({
                            itemId: item.id,
                            patch: {
                              quantity: e.target.value ? Number(e.target.value) : null,
                            },
                          })
                        }
                        className="ui-touch-target w-20 border border-[var(--ui-border)] bg-[var(--ui-bg)] px-2"
                      />
                      <input
                        type="text"
                        aria-label={`Unit for ${item.name}`}
                        value={item.unit_code ?? ""}
                        onChange={(e) =>
                          updateItemMutation.mutate({
                            itemId: item.id,
                            patch: { unit_code: e.target.value || null },
                          })
                        }
                        className="ui-touch-target w-20 border border-[var(--ui-border)] bg-[var(--ui-bg)] px-2"
                      />
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}

      <Dialog open={addOpen} onOpenChange={setAddOpen} title={copy.library.addRecipeToList}>
        <ul className="space-y-2 text-sm">
          {(recipesQuery.data?.data ?? []).map(({ recipe }) => (
            <li key={recipe.id} className="flex items-center justify-between gap-2 border border-[var(--ui-border)] p-2">
              <span>{recipe.title}</span>
              <Button
                type="button"
                variant="secondary"
                onClick={() => addRecipeMutation.mutate(recipe.id)}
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
