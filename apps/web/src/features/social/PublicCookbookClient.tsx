"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { copy, ROUTES } from "@cookalong/config";
import { Badge, Button, EmptyState, ErrorState, Skeleton, useToast } from "@cookalong/ui";
import { RecipeCard, type RecipeCardItem } from "@/components/RecipeCard";
import { cookbookKeys } from "@/lib/query-keys";

interface PublicCookbookDetail {
  id: string;
  title: string;
  description: string;
  visibility: string;
  items: Array<{ recipe: RecipeCardItem; position: number }>;
}

export function PublicCookbookClient({ cookbookId }: { cookbookId: string }) {
  const { notify } = useToast();

  const cookbookQuery = useQuery({
    queryKey: [...cookbookKeys.detail(cookbookId), "public"],
    queryFn: async () => {
      const res = await fetch(`/api/v1/cookbooks/${encodeURIComponent(cookbookId)}`, {
        credentials: "include",
      });
      if (res.status === 403 || res.status === 404) {
        return null;
      }
      if (!res.ok) throw new Error("Could not load public cookbook.");
      return (await res.json()) as PublicCookbookDetail;
    },
  });

  const handleShare = async () => {
    const url = typeof window !== "undefined" ? window.location.href : `/c/${cookbookId}`;
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(url).catch(() => undefined);
    }
    notify({ title: copy.cookbooks.linkCopied, tone: "success" });
  };

  if (cookbookQuery.isPending) {
    return (
      <main className="mx-auto max-w-5xl p-6">
        <Skeleton className="h-40 w-full" />
      </main>
    );
  }

  if (cookbookQuery.isError) {
    return (
      <main className="mx-auto max-w-5xl p-6">
        <ErrorState message={copy.errors.unknown} onRetry={() => void cookbookQuery.refetch()} />
      </main>
    );
  }

  if (!cookbookQuery.data) {
    return (
      <main className="mx-auto max-w-4xl p-6">
        <EmptyState
          title={copy.cookbooks.notFoundTitle}
          description={copy.cookbooks.notFoundBody}
          action={
            <Link href={ROUTES.explore} className="underline text-sm">
              {copy.discovery.exploreTitle}
            </Link>
          }
        />
      </main>
    );
  }

  const cb = cookbookQuery.data;

  return (
    <main className="mx-auto max-w-6xl p-6 space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--ui-border)] pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-semibold">{cb.title}</h1>
            <Badge tone="info">{cb.visibility}</Badge>
          </div>
          {cb.description ? <p className="text-sm text-[var(--ui-muted)]">{cb.description}</p> : null}
        </div>
        <Button type="button" variant="secondary" onClick={() => void handleShare()}>
          {copy.cookbooks.shareLink}
        </Button>
      </header>

      {cb.items.length === 0 ? (
        <EmptyState title={copy.cookbooks.emptyRecipes} />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {cb.items.map((item) => (
            <RecipeCard key={item.recipe.id} recipe={item.recipe} />
          ))}
        </div>
      )}
    </main>
  );
}
