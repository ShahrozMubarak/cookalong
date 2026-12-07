"use client";

import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { copy } from "@cookalong/config";
import { Button, EmptyState, ErrorState, Input, Skeleton, useToast } from "@cookalong/ui";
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

  const lists = listsQuery.data?.data ?? [];

  return (
    <main className="mx-auto max-w-4xl p-6 space-y-6">
      <header className="border-b border-[var(--ui-border)] pb-4 space-y-4">
        <h1 className="text-2xl font-semibold">{copy.library.listsTitle}</h1>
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
          <Button type="submit" disabled={!title.trim() || createMutation.isPending}>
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
        <ul className="space-y-3">
          {lists.map((list) => {
            const unchecked = list.items.filter((i) => !i.checked).length;
            return (
              <li
                key={list.id}
                className="border border-[var(--ui-border)] p-4 flex flex-wrap items-center justify-between gap-2 text-sm"
              >
                <div>
                  <Link href={`/lists/${list.id}`} className="font-semibold underline">
                    {list.title}
                  </Link>
                  <div className="text-xs text-[var(--ui-muted)]">
                    {`${list.items.length} items · ${unchecked} remaining`}
                  </div>
                </div>
                <Link
                  href={`/lists/${list.id}`}
                  className="ui-touch-target inline-flex items-center border border-[var(--ui-border)] px-3"
                >
                  Open
                </Link>
              </li>
            );
          })}
        </ul>
      ) : null}
    </main>
  );
}
