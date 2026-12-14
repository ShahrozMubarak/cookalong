"use client";

import Link from "next/link";
import { ChevronDown, Flame, Play, RefreshCw, Sparkles, UtensilsCrossed } from "lucide-react";
import { useInfiniteQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { copy, ROUTES } from "@cookalong/config";
import { Button, EmptyState, ErrorState, Skeleton } from "@cookalong/ui";
import { RecipeCard, type RecipeCardItem } from "@/components/RecipeCard";
import { ReorderList, usePersistedOrder } from "@/components/reorder";
import { OnboardingMoment } from "@/features/auth/components/OnboardingMoment";
import { feedKeys } from "@/lib/query-keys";
import { getRecipeCoverUrl } from "@/lib/recipeMedia";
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

const FEED_CATEGORY_CHIPS = [
  { id: "all", label: "All" },
  { id: "pakistani", label: "Pakistani" },
  { id: "indian", label: "Indian" },
  { id: "halal", label: "Halal" },
  { id: "quick", label: "Quick" },
  { id: "vegetarian", label: "Vegetarian" },
  { id: "breakfast", label: "Breakfast" },
  { id: "desserts", label: "Desserts" },
  { id: "bbq", label: "BBQ" },
] as const;

type FeedCategoryId = (typeof FEED_CATEGORY_CHIPS)[number]["id"];

function matchesFeedCategory(recipe: RecipeCardItem, category: FeedCategoryId): boolean {
  if (category === "all") return true;
  const cuisineSlug = recipe.cuisine?.slug?.toLowerCase() ?? "";
  const cuisineName = recipe.cuisine?.name?.toLowerCase() ?? "";
  const diets = (recipe.diets ?? []).map((d) => d.toLowerCase());
  const haystack = `${recipe.title} ${recipe.summary ?? ""} ${cuisineName}`.toLowerCase();

  switch (category) {
    case "quick":
      return recipe.total_min <= 25;
    case "halal":
      return diets.includes("halal");
    case "vegetarian":
      return diets.includes("vegetarian") || diets.includes("vegan");
    case "pakistani":
      return cuisineSlug === "pakistani" || haystack.includes("lahori") || haystack.includes("karahi");
    case "indian":
      return cuisineSlug === "indian" || haystack.includes("hyderabadi") || haystack.includes("butter chicken");
    case "breakfast":
      return cuisineSlug === "breakfast" || haystack.includes("chai") || haystack.includes("lassi");
    case "desserts":
      return cuisineSlug === "desserts" || haystack.includes("halwa") || haystack.includes("sweet");
    case "bbq":
      return cuisineSlug === "bbq" || haystack.includes("kabab") || haystack.includes("tikka") || haystack.includes("grill");
    default:
      return true;
  }
}

export function FeedClient({ emptyMode = false }: { emptyMode?: boolean }) {
  const { user } = useSession();
  const touchStartYRef = useRef<number | null>(null);
  const [pullHint, setPullHint] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [activeCategory, setActiveCategory] = useState<FeedCategoryId>("all");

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
  const allEntries = useMemo(
    () => feedQuery.data?.pages.flatMap((p) => p.data) ?? [],
    [feedQuery.data?.pages],
  );
  const filteredEntries = useMemo(
    () => allEntries.filter((e) => matchesFeedCategory(e.recipe, activeCategory)),
    [allEntries, activeCategory],
  );
  const followingEntries = useMemo(
    () => filteredEntries.filter((e) => e.reason === "followed_creator"),
    [filteredEntries],
  );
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
    if (firstCookedTitle && filteredEntries.length > 1) {
      sections.push({
        id: "because_you_cooked",
        label: `${copy.discovery.becauseYouCooked} ${firstCookedTitle}`,
      });
    }
    return sections;
  }, [
    allEntries.length,
    continueSessions.length,
    filteredEntries.length,
    firstCookedTitle,
    followingEntries.length,
  ]);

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
      className="mx-auto w-full max-w-[1600px] space-y-6 px-4 pb-12 pt-3 sm:px-6 lg:px-8"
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
      {/* Sticky Horizontal Scrollable YouTube Category Chip Bar */}
      <div
        role="region"
        aria-label="Recipe categories"
        className="sticky top-[56px] z-20 -mx-4 border-b border-[var(--border)] bg-[var(--canvas)]/92 px-4 py-2.5 backdrop-blur-md sm:-mx-6 sm:px-6 lg:top-[64px] lg:-mx-8 lg:px-8"
      >
        <div className="flex items-center gap-2 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {FEED_CATEGORY_CHIPS.map((chip) => {
            const isActive = activeCategory === chip.id;
            return (
              <button
                key={chip.id}
                type="button"
                aria-pressed={isActive}
                onClick={() => setActiveCategory(chip.id)}
                className={`shrink-0 inline-flex min-h-[36px] items-center gap-1.5 rounded-full border px-4 py-1.5 text-sm font-bold tracking-[-0.01em] transition-all duration-150 active:scale-[0.97] ${
                  isActive
                    ? "border-[var(--ink)] bg-[var(--ink)] text-[color:var(--text-inverse)] shadow-sm"
                    : "border-[var(--border)] bg-[var(--surface)] text-[color:var(--text)] hover:border-[var(--border-strong)] hover:bg-[var(--cream)]"
                }`}
              >
                {isActive && chip.id !== "all" ? (
                  <span
                    aria-hidden="true"
                    className="h-1.5 w-1.5 rounded-full bg-[var(--accent,#F2705C)]"
                  />
                ) : null}
                <span>{chip.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Editorial Header */}
      <header className="flex flex-wrap items-end justify-between gap-4 pt-1">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-[var(--cream)] px-3 py-1 text-xs font-bold text-[var(--accent-text,#C83E2B)]">
            <Sparkles className="h-3.5 w-3.5" strokeWidth={2.2} aria-hidden="true" />
            <span>{copy.discovery.feedTitle}</span>
          </div>
          <h1 className="type-h1 text-[color:var(--text)]">
            Fresh <span className="text-[var(--accent-text,#C83E2B)]">voices</span> in the kitchen
          </h1>
        </div>
        <Button
          type="button"
          variant="secondary"
          disabled={feedQuery.isFetching}
          onClick={() => void feedQuery.refetch()}
        >
          <RefreshCw
            className={`h-4 w-4 ${feedQuery.isFetching ? "animate-spin" : ""}`}
            strokeWidth={2.2}
            aria-hidden="true"
          />
          <span>{copy.discovery.refreshFeed}</span>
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
        <div className="grid grid-cols-1 gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="space-y-3">
              <Skeleton className="aspect-video w-full rounded-2xl" />
              <div className="flex gap-3">
                <Skeleton className="h-9 w-9 shrink-0 rounded-full" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-4/5" />
                  <Skeleton className="h-3 w-3/5" />
                </div>
              </div>
            </div>
          ))}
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
              className="ui-touch-target inline-flex items-center gap-2 rounded-full bg-[var(--accent,#F2705C)] px-5 py-2.5 text-sm font-bold text-[#0B0B0C] shadow-[0_6px_18px_rgba(242,112,92,0.28)]"
            >
              <UtensilsCrossed className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
              <span>{copy.nav.explore}</span>
            </Link>
          }
        />
      ) : null}

      {orderedSections.length > 0 ? (
        <ReorderList
          dataTestId="feed-sections-reorder"
          listLabel={copy.reorder.customizeOrderLabel}
          className="space-y-10"
          items={orderedSections}
          getId={(s) => s.id}
          getLabel={(s) => s.label}
          onReorder={(next) => setSectionOrder(next.map((s) => s.id))}
          renderItem={(sec, _idx, controls) => (
            <section
              aria-label={sec.label}
              data-feed-section={sec.id}
              className="space-y-4 py-1"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-3">
                  <h2 className="text-xl font-extrabold tracking-[-0.025em] text-[color:var(--text)]">
                    {sec.label}
                  </h2>
                  {sec.id === "for_you" ? (
                    <Link
                      href={ROUTES.trending}
                      className="inline-flex items-center gap-1 rounded-full bg-[var(--butter,#F6E3A1)] px-3 py-1 text-xs font-bold text-[var(--butter-text,#6B4E08)] transition-transform duration-150 hover:scale-[1.03]"
                    >
                      <Flame className="h-3.5 w-3.5" strokeWidth={2.2} aria-hidden="true" />
                      <span>{copy.discovery.trendingTitle}</span>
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
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {continueSessions.map((sess) => {
                    const pct = Math.min(
                      100,
                      Math.max(8, Math.round((sess.current_step / Math.max(1, sess.total_steps)) * 100)),
                    );
                    return (
                      <article
                        key={sess.session_id}
                        className="flex items-center gap-3.5 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3 shadow-sm transition-colors hover:border-[var(--border-strong)]"
                      >
                        <div className="relative h-20 w-28 shrink-0 overflow-hidden rounded-xl bg-[var(--cream)]">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={getRecipeCoverUrl(sess.recipe)}
                            alt={sess.recipe.title}
                            className="h-full w-full object-cover"
                          />
                          <span className="absolute bottom-1 right-1 rounded bg-black/80 px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-white">
                            {`${sess.current_step}/${sess.total_steps}`}
                          </span>
                        </div>
                        <div className="min-w-0 flex-1 space-y-2">
                          <div className="space-y-0.5">
                            <span className="inline-flex rounded-full bg-[var(--butter)] px-2 py-0.5 text-[11px] font-bold text-[var(--butter-text,#6B4E08)]">
                              {`Step ${sess.current_step} / ${sess.total_steps}`}
                            </span>
                            <h3 className="truncate text-sm font-bold text-[color:var(--text)]">
                              {sess.recipe.title}
                            </h3>
                            <div className="truncate text-xs font-medium text-[var(--ink-muted,#524E48)]">
                              {sess.recipe.creator.display_name}
                            </div>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--cream)]">
                            <div
                              className="h-full rounded-full bg-[var(--accent,#F2705C)]"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <Link
                            href={`/cook/${sess.recipe.id}?step=${sess.current_step}`}
                            className="ui-touch-target inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-[var(--ink)] px-3.5 py-1.5 text-xs font-extrabold text-[var(--ink-inverse)] shadow-sm transition-transform duration-150 hover:scale-[1.02]"
                          >
                            <Play className="h-3 w-3 fill-current" strokeWidth={2.4} aria-hidden="true" />
                            <span>{copy.discovery.resumeCook}</span>
                          </Link>
                        </div>
                      </article>
                    );
                  })}
                </div>
              ) : null}

              {sec.id === "for_you" ? (
                filteredEntries.length === 0 ? (
                  <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-5 py-6">
                    <p className="text-sm font-semibold text-[var(--ink-muted,#524E48)]">
                      No recipes matched this category yet in your loaded feed.
                    </p>
                    <Button type="button" variant="secondary" onClick={() => setActiveCategory("all")}>
                      Show all recipes
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-7">
                    <div className="grid grid-cols-1 gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
                      {filteredEntries.map((entry) => (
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
                      ))}
                    </div>

                    {feedQuery.hasNextPage ? (
                      <div className="flex justify-center pt-2">
                        <Button
                          type="button"
                          variant="secondary"
                          disabled={feedQuery.isFetchingNextPage}
                          onClick={() => void feedQuery.fetchNextPage()}
                        >
                          <ChevronDown className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
                          <span>{feedQuery.isFetchingNextPage ? copy.common.loading : "Load more"}</span>
                        </Button>
                      </div>
                    ) : null}
                  </div>
                )
              ) : null}

              {sec.id === "from_following" ? (
                <div className="grid grid-cols-1 gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
                  {followingEntries.slice(0, 4).map((entry) => (
                    <RecipeCard key={`follow-${entry.recipe.id}`} recipe={entry.recipe} />
                  ))}
                </div>
              ) : null}

              {sec.id === "because_you_cooked" ? (
                <div className="grid grid-cols-1 gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
                  {filteredEntries.slice(1, 5).map((entry) => (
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
