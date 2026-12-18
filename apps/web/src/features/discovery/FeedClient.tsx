"use client";

import Link from "next/link";
import { useInfiniteQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { copy, ROUTES } from "@cookalong/config";
import { Badge, Button, EmptyState, ErrorState, InfiniteList, Skeleton } from "@cookalong/ui";
import { RecipeCard, type RecipeCardItem } from "@/components/RecipeCard";
import { ReorderList, usePersistedOrder } from "@/components/reorder";
import { OnboardingMoment } from "@/features/auth/components/OnboardingMoment";
import { feedKeys } from "@/lib/query-keys";
import { useSession } from "@/lib/session";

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
  const { user } = useSession();
  const touchStartYRef = useRef<number | null>(null);
  const [pullHint, setPullHint] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.sessionStorage.getItem("cookalong.welcome_onboarding") === "1") {
      window.sessionStorage.removeItem("cookalong.welcome_onboarding");
      setShowOnboarding(true);
    }
  }, []);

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

  type FeedSectionId = "continue_cooking" | "for_you" | "from_following" | "because_you_cooked";
  const availableSections = useMemo(() => {
    const sections: Array<{ id: FeedSectionId; label: string }> = [];
    if (continueSessions.length > 0) {
      sections.push({ id: "continue_cooking", label: copy.discovery.continueCooking });
    }
    if (allEntries.length > 0) {
      sections.push({ id: "for_you", label: copy.discovery.forYou });
    }
    if (followingEntries.length > 0) {
      sections.push({ id: "from_following", label: copy.discovery.fromFollowing });
    }
    if (firstCookedTitle && allEntries.length > 1) {
      sections.push({
        id: "because_you_cooked",
        label: `${copy.discovery.becauseYouCooked} ${firstCookedTitle}`,
      });
    }
    return sections;
  }, [allEntries.length, continueSessions.length, firstCookedTitle, followingEntries.length]);

  const availableSectionIds = useMemo(
    () => availableSections.map((s) => s.id),
    [availableSections],
  );
  const { orderedIds: orderedSectionIds, setOrder: setSectionOrder } = usePersistedOrder(
    "cookalong.layout.feed.v1",
    availableSectionIds,
  );
  const orderedSections = useMemo(() => {
    const byId = new Map(availableSections.map((s) => [s.id, s]));
    return orderedSectionIds
      .map((id) => byId.get(id as FeedSectionId))
      .filter((s): s is { id: FeedSectionId; label: string } => s !== undefined);
  }, [availableSections, orderedSectionIds]);

  return (
    <main
      className="mx-auto max-w-6xl sm:p-6 space-y-6"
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
      <header className="flex flex-wrap items-center justify-between gap-3 pb-2">
        <h1 className="type-h1 text-[color:var(--text)]">{copy.discovery.feedTitle}</h1>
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
        <div role="status" className="flex items-center gap-2 text-xs font-bold text-[color:var(--text)]">
          <span aria-hidden="true" className="inline-flex items-end gap-[2px]">
            {[8, 14, 10, 14, 8].map((h, idx) => (
              <span
                key={idx}
                style={{ height: `${h}px` }}
                className={`w-[2px] rounded-full ${idx === 2 ? "bg-[var(--accent)]" : "bg-[var(--ink)]"}`}
              />
            ))}
          </span>
          <span>Release to refresh feed...</span>
        </div>
      ) : null}

      {showOnboarding ? (
        <OnboardingMoment
          handle={user?.handle ?? "cook"}
          onSkip={() => setShowOnboarding(false)}
          onComplete={async (result) => {
            await fetch("/api/v1/me", {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              credentials: "include",
              body: JSON.stringify({
                prefs: {
                  diets: result.diets.map((d) => d.toLowerCase()),
                  spice_level: result.spiceLevel.toLowerCase(),
                },
              }),
            }).catch(() => undefined);
          }}
        />
      ) : null}

      {feedQuery.isPending ? (
        <div className="cook-grid grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          <Skeleton className="h-56 w-full" />
          <Skeleton className="h-56 w-full" />
          <Skeleton className="h-56 w-full" />
        </div>
      ) : null}

      {feedQuery.isError ? (
        <ErrorState message={copy.errors.unknown} onRetry={() => void feedQuery.refetch()} />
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

      {orderedSections.length > 0 ? (
        <ReorderList
          dataTestId="feed-sections-reorder"
          listLabel={copy.reorder.customizeOrderLabel}
          className="space-y-8"
          items={orderedSections}
          getId={(s) => s.id}
          getLabel={(s) => s.label}
          onReorder={(next) => setSectionOrder(next.map((s) => s.id))}
          renderItem={(sec, _idx, controls) => (
            <section
              aria-label={sec.label}
              data-feed-section={sec.id}
              className="space-y-4 py-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <h2 className="text-lg font-semibold text-[color:var(--text)]">{sec.label}</h2>
                  {sec.id === "for_you" ? (
                    <Link href={ROUTES.trending} className="text-sm underline text-[color:var(--text)]">
                      {copy.discovery.trendingTitle}
                    </Link>
                  ) : null}
                </div>
                <div className="flex items-center gap-1.5">
                  {controls.moveUpButton}
                  {controls.moveDownButton}
                  {controls.dragHandle}
                </div>
              </div>

              {sec.id === "continue_cooking" ? (
                <div className="flex gap-4 overflow-x-auto pb-2 md:grid md:grid-cols-3">
                  {continueSessions.map((sess) => (
                    <article
                      key={sess.session_id}
                      className="min-w-[260px] border border-[var(--ui-border)] bg-[var(--surface)] p-4 flex flex-col justify-between gap-3 rounded-[var(--radius-control)]"
                    >
                      <div className="space-y-1">
                        <Badge tone="info">{`Step ${sess.current_step} / ${sess.total_steps}`}</Badge>
                        <h3 className="font-semibold">{sess.recipe.title}</h3>
                        <div className="text-xs text-[var(--ui-muted)]">
                          {sess.recipe.creator.display_name}
                        </div>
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
              ) : null}

              {sec.id === "for_you" ? (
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
              ) : null}

              {sec.id === "from_following" ? (
                <div className="cook-grid grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                  {followingEntries.slice(0, 3).map((entry) => (
                    <RecipeCard key={`follow-${entry.recipe.id}`} recipe={entry.recipe} />
                  ))}
                </div>
              ) : null}

              {sec.id === "because_you_cooked" ? (
                <div className="cook-grid grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                  {allEntries.slice(1, 4).map((entry) => (
                    <RecipeCard key={`because-${entry.recipe.id}`} recipe={entry.recipe} />
                  ))}
                </div>
              ) : null}
            </section>
          )}
        />
      ) : null}
    </main>
  );
}
