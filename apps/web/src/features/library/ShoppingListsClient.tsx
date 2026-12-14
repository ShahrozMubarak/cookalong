"use client";

import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { copy } from "@cookalong/config";
import { Button, EmptyState, ErrorState, Input, Skeleton, useToast } from "@cookalong/ui";
import { ReorderList, usePersistedOrder } from "@/components/reorder";
import { listKeys } from "@/lib/query-keys";

interface ShoppingListSummary {
  id: string;
  title: string;
  items: Array<{ id: string; checked: boolean }>;
  updated_at: string;
}

export function ShoppingListsClient() {
  const queryClient = useQueryClient();
  const { notify } = useToast();
  const [title, setTitle] = useState("");

  const listsQuery = useQuery({
    queryKey: listKeys.list(),
    queryFn: async () => {
      const res = await fetch("/api/v1/shopping-lists", { credentials: "include" });
      if (!res.ok) throw new Error("Failed to load shopping lists.");
      return (await res.json()) as { data: ShoppingListSummary[] };
    },
  });

  const createMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/v1/shopping-lists", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ title: title.trim() || "Shopping list" }),
      });
      if (!res.ok) throw new Error("Failed to create shopping list.");
      return (await res.json()) as ShoppingListSummary;
    },
    onSuccess: () => {
      setTitle("");
      void queryClient.invalidateQueries({ queryKey: listKeys.list() });
    },
    onError: () => notify({ title: copy.errors.unknown, tone: "error" }),
  });

  const listsRaw = useMemo(() => listsQuery.data?.data ?? [], [listsQuery.data]);
  const listIds = useMemo(() => listsRaw.map((l) => l.id), [listsRaw]);
  const { orderedIds: orderedListIds, setOrder: setListsOrder } = usePersistedOrder(
    "cookalong.layout.lists.v1",
    listIds,
  );
  const lists = useMemo(() => {
    const byId = new Map(listsRaw.map((l) => [l.id, l]));
    return orderedListIds
      .map((id) => byId.get(id))
      .filter((l): l is ShoppingListSummary => l !== undefined);
  }, [listsRaw, orderedListIds]);

  return (
    <main className="mx-auto max-w-4xl p-6 space-y-6">
      <header className="border-b border-[var(--border)] pb-4 space-y-4">
        <h1 className="type-h1 text-[color:var(--text)]">
          Shopping <span className="rv-hl-tomato">lists</span>
        </h1>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!title.trim()) return;
            createMutation.mutate();
          }}
          className="flex flex-wrap gap-2 items-end"
        >
          <div className="flex-1 min-w-[220px]">
            <Input
              label={copy.library.newListTitle}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Weekend dinner prep"
            />
          </div>
          <Button type="submit" disabled={!title.trim() || createMutation.isPending} className="!bg-[var(--accent)] !text-[#0B0B0C]">
            {copy.library.createList}
          </Button>
        </form>
      </header>

      {listsQuery.isPending ? <Skeleton className="h-32 w-full" /> : null}
      {listsQuery.isError ? (
        <ErrorState message={copy.errors.unknown} onRetry={() => void listsQuery.refetch()} />
      ) : null}

      {!listsQuery.isPending && !listsQuery.isError && lists.length === 0 ? (
        <EmptyState title={copy.library.listsEmptyTitle} />
      ) : null}

      {lists.length > 0 ? (
        <ReorderList
          dataTestId="shopping-lists-reorder"
          listLabel={copy.library.listsTitle}
          items={lists}
          getId={(list) => list.id}
          getLabel={(list) => list.title}
          onReorder={(next) => setListsOrder(next.map((l) => l.id))}
          itemClassName="border border-[var(--ui-border)] bg-[var(--surface)] p-4 flex flex-wrap items-center justify-between gap-2 text-sm rounded-[var(--radius-control)]"
          renderItem={(list, _idx, controls) => {
            const unchecked = list.items.filter((i) => !i.checked).length;
            return (
              <>
                <div>
                  <Link href={`/lists/${list.id}`} className="font-semibold underline">
                    {list.title}
                  </Link>
                  <div className="text-xs text-[var(--ui-muted)]">
                    {`${list.items.length} items · ${unchecked} remaining`}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {controls.dragHandle}
                  {controls.moveUpButton}
                  {controls.moveDownButton}
                  <Link
                    href={`/lists/${list.id}`}
                    className="ui-touch-target inline-flex items-center border border-[var(--ui-border)] px-3"
                  >
                    Open
                  </Link>
                </div>
              </>
            );
          }}
        />
      ) : null}
    </main>
  );
}
