"use client";

import Link from "next/link";
import { useInfiniteQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { copy, ROUTES } from "@cookalong/config";
import { Badge, Button, EmptyState, ErrorState, InfiniteList, Skeleton } from "@cookalong/ui";
import { RecipeCard, type RecipeCardItem } from "@/components/RecipeCard";
import { feedKeys } from "@/lib/query-keys";

interface FeedContinueSession {
  session_id: string;
  recipe: RecipeCardItem;
  current_step: number;
  total_steps: number;
}

interface FeedEntry {
  recipe: RecipeCardItem;
  reason: string;
}

interface FeedPageResponse {
  continue_cooking: FeedContinueSession[];
  data: FeedEntry[];
  next_cursor: string | null;
}

const SCROLL_STORAGE_KEY = "cookalong.scroll./feed";

export function FeedClient({ emptyMode = false }: { emptyMode?: boolean }) {
  const touchStartYRef = useRef<number | null>(null);
  const [pullHint, setPullHint] = useState(false);

  const feedQuery = useInfiniteQuery({
    queryKey: [...feedKeys.personal(), emptyMode ? "empty" : "default"],
    initialPageParam: undefined as string | undefined,
    refetchOnMount: "always",
    queryFn: async ({ pageParam }) => {
      const qs = new URLSearchParams({ limit: "4" });
      if (pageParam) qs.set("cursor", pageParam);
      if (emptyMode) qs.set("empty", "1");
      const res = await fetch(`/api/v1/feed?${qs.toString()}`, { credentials: "include" });
      if (!res.ok) throw new Error("Could not load personal feed.");
      return (await res.json()) as FeedPageResponse;
    },
    getNextPageParam: (last) => last.next_cursor ?? undefined,
  });

  // Restore scroll position on mount and persist on scroll
  useEffect(() => {
    if (typeof window === "undefined") return;
    const saved = window.sessionStorage.getItem(SCROLL_STORAGE_KEY);
    if (saved) {
      const y = Number.parseInt(saved, 10);
      if (Number.isFinite(y) && y > 0) {
        requestAnimationFrame(() => window.scrollTo(0, y));
      }
    }
    const onScroll = () => {
      window.sessionStorage.setItem(SCROLL_STORAGE_KEY, String(window.scrollY));
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const firstPage = feedQuery.data?.pages[0];
  const continueSessions = firstPage?.continue_cooking ?? [];
  const allEntries = feedQuery.data?.pages.flatMap((p) => p.data) ?? [];
  const followingEntries = allEntries.filter((e) => e.reason === "followed_creator");
  const firstCookedTitle = allEntries[0]?.recipe.title;

  return (
    <main
      className="mx-auto max-w-6xl p-6 space-y-8"
      onTouchStart={(e) => {
        touchStartYRef.current = e.touches[0]?.clientY ?? null;
      }}
      onTouchMove={(e) => {
        if (touchStartYRef.current === null || window.scrollY > 0) return;
        const dy = (e.touches[0]?.clientY ?? 0) - touchStartYRef.current;
        if (dy > 60) setPullHint(true);
      }}
      onTouchEnd={() => {
        if (pullHint) {
          setPullHint(false);
          void feedQuery.refetch();
        }
        touchStartYRef.current = null;
      }}
    >
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--ui-border)] pb-4">
        <h1 className="text-2xl font-semibold">{copy.discovery.feedTitle}</h1>
        <Button
          type="button"
          variant="secondary"
          disabled={feedQuery.isFetching}
          onClick={() => void feedQuery.refetch()}
        >
          {copy.discovery.refreshFeed}
        </Button>
      </header>

      {pullHint ? (
        <div role="status" className="text-xs text-[var(--ui-muted)]">
          Release to refresh feed...
        </div>
      ) : null}

      {feedQuery.isPending ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3">
          <Skeleton className="h-56 w-full" />
          <Skeleton className="h-56 w-full" />
          <Skeleton className="h-56 w-full" />
        </div>
      ) : null}

      {feedQuery.isError ? (
        <ErrorState message={copy.errors.unknown} onRetry={() => void feedQuery.refetch()} />
      ) : null}

      {continueSessions.length > 0 ? (
        <section aria-label={copy.discovery.continueCooking} className="space-y-3">
          <h2 className="text-lg font-semibold">{copy.discovery.continueCooking}</h2>
          <div className="flex gap-4 overflow-x-auto pb-2 md:grid md:grid-cols-3">
            {continueSessions.map((sess) => (
              <article
                key={sess.session_id}
                className="min-w-[260px] border border-[var(--ui-border)] p-4 flex flex-col justify-between gap-3"
              >
                <div className="space-y-1">
                  <Badge tone="info">{`Step ${sess.current_step} / ${sess.total_steps}`}</Badge>
                  <h3 className="font-semibold">{sess.recipe.title}</h3>
                  <div className="text-xs text-[var(--ui-muted)]">{sess.recipe.creator.display_name}</div>
                </div>
                <Link
                  href={`/cook/${sess.recipe.id}?step=${sess.current_step}`}
                  className="ui-touch-target inline-flex items-center justify-center border border-[var(--ui-border)] px-3 text-sm font-medium"
                >
                  {copy.discovery.resumeCook}
                </Link>
              </article>
            ))}
          </div>
        </section>
      ) : null}

      {!feedQuery.isPending && !feedQuery.isError && allEntries.length === 0 ? (
        <EmptyState
          title={copy.discovery.emptyFeedTitle}
          description={copy.discovery.emptyFeedBody}
          action={
            <Link
              href={ROUTES.explore}
              className="ui-touch-target inline-flex items-center border border-[var(--ui-border)] px-4 text-sm font-medium"
            >
              {copy.nav.explore}
            </Link>
          }
        />
      ) : null}

      {allEntries.length > 0 ? (
        <section aria-label={copy.discovery.forYou} className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">{copy.discovery.forYou}</h2>
            <Link href={ROUTES.trending} className="text-sm underline">
              {copy.discovery.trendingTitle}
            </Link>
          </div>
          <InfiniteList
            items={allEntries}
            hasNextPage={feedQuery.hasNextPage}
            isFetchingNextPage={feedQuery.isFetchingNextPage}
            fetchNextPage={() => void feedQuery.fetchNextPage()}
            renderItem={(entry) => (
              <RecipeCard
                key={entry.recipe.id}
                recipe={entry.recipe}
                reasonLabel={
                  entry.reason === "followed_creator"
                    ? copy.discovery.fromFollowing
                    : entry.reason === "trending_discovery"
                      ? copy.discovery.trendingDiet
                      : undefined
                }
              />
            )}
          />
        </section>
      ) : null}

      {followingEntries.length > 0 ? (
        <section aria-label={copy.discovery.fromFollowing} className="space-y-3">
          <h2 className="text-lg font-semibold">{copy.discovery.fromFollowing}</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3">
            {followingEntries.slice(0, 3).map((entry) => (
              <RecipeCard key={`follow-${entry.recipe.id}`} recipe={entry.recipe} />
            ))}
          </div>
        </section>
      ) : null}

      {firstCookedTitle && allEntries.length > 1 ? (
        <section aria-label={copy.discovery.becauseYouCooked} className="space-y-3">
          <h2 className="text-lg font-semibold">{`${copy.discovery.becauseYouCooked} ${firstCookedTitle}`}</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3">
            {allEntries.slice(1, 4).map((entry) => (
              <RecipeCard key={`because-${entry.recipe.id}`} recipe={entry.recipe} />
            ))}
          </div>
        </section>
      ) : null}
    </main>
  );
}
