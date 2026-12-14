"use client";

import { ChevronDown, Clock, Flame } from "lucide-react";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { copy } from "@cookalong/config";
import { Button, ErrorState, Skeleton } from "@cookalong/ui";
import { RecipeCard, type RecipeCardItem } from "@/components/RecipeCard";
import { feedKeys } from "@/lib/query-keys";

type TrendingWindow = "24h" | "7d" | "30d" | "all";

interface TrendingResponse {
  data: Array<{
    recipe: RecipeCardItem;
    score: number;
    stats: { ratings_avg: number };
  }>;
  next_cursor: string | null;
}

export function TrendingClient() {
  const [windowRange, setWindowRange] = useState<TrendingWindow>("7d");
  const [cuisine, setCuisine] = useState<string>("");
  const [diet, setDiet] = useState<string>("");

  const categoriesQuery = useQuery({
    queryKey: feedKeys.explore(),
    queryFn: async () => {
      const res = await fetch("/api/v1/explore/categories", { credentials: "include" });
      if (!res.ok) return { cuisines: [], diets: [] };
      return (await res.json()) as {
        cuisines: Array<{ slug: string; name: string }>;
        diets: Array<{ slug: string; name: string }>;
      };
    },
  });

  const trendingQuery = useInfiniteQuery({
    queryKey: feedKeys.trending({ window: windowRange, cuisine, diet }),
    initialPageParam: undefined as string | undefined,
    queryFn: async ({ pageParam }) => {
      const qs = new URLSearchParams({ window: windowRange, limit: "4" });
      if (cuisine) qs.set("cuisine", cuisine);
      if (diet) qs.set("diet", diet);
      if (pageParam) qs.set("cursor", pageParam);
      const res = await fetch(`/api/v1/trending?${qs.toString()}`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to load trending recipes.");
      return (await res.json()) as TrendingResponse;
    },
    getNextPageParam: (last) => last.next_cursor ?? undefined,
  });

  const items = trendingQuery.data?.pages.flatMap((p) => p.data) ?? [];

  return (
    <main className="mx-auto w-full max-w-[1600px] space-y-6 px-4 pb-12 pt-3 sm:px-6 lg:px-8">
      {/* Sticky Horizontal YouTube Filter Bar */}
      <div
        role="group"
        aria-label="Trending filters"
        className="sticky top-[56px] z-20 -mx-4 border-b border-[var(--border)] bg-[var(--canvas)]/92 px-4 py-2.5 backdrop-blur-md sm:-mx-6 sm:px-6 lg:top-[64px] lg:-mx-8 lg:px-8"
      >
        <div className="flex items-center gap-2 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <button
            type="button"
            aria-pressed={!cuisine && !diet}
            onClick={() => {
              setCuisine("");
              setDiet("");
            }}
            className={`shrink-0 inline-flex min-h-[36px] items-center rounded-full border px-4 py-1.5 text-sm font-bold transition-all duration-150 active:scale-[0.97] ${
              !cuisine && !diet
                ? "border-[var(--ink)] bg-[var(--ink)] text-[color:var(--text-inverse)] shadow-sm"
                : "border-[var(--border)] bg-[var(--surface)] text-[color:var(--text)] hover:border-[var(--border-strong)] hover:bg-[var(--cream)]"
            }`}
          >
            {copy.discovery.allFilter}
          </button>
          {(categoriesQuery.data?.cuisines ?? []).map((c) => {
            const active = cuisine === c.slug;
            return (
              <button
                key={`c-${c.slug}`}
                type="button"
                aria-pressed={active}
                onClick={() => setCuisine((cur) => (cur === c.slug ? "" : c.slug))}
                className={`shrink-0 inline-flex min-h-[36px] items-center gap-1.5 rounded-full border px-4 py-1.5 text-sm font-bold transition-all duration-150 active:scale-[0.97] ${
                  active
                    ? "border-[var(--ink)] bg-[var(--ink)] text-[color:var(--text-inverse)] shadow-sm"
                    : "border-[var(--border)] bg-[var(--surface)] text-[color:var(--text)] hover:border-[var(--border-strong)] hover:bg-[var(--cream)]"
                }`}
              >
                {active ? (
                  <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-[var(--accent,#F2705C)]" />
                ) : null}
                <span>{c.name}</span>
              </button>
            );
          })}
          {(categoriesQuery.data?.diets ?? []).map((d) => {
            const active = diet === d.slug;
            return (
              <button
                key={`d-${d.slug}`}
                type="button"
                aria-pressed={active}
                onClick={() => setDiet((cur) => (cur === d.slug ? "" : d.slug))}
                className={`shrink-0 inline-flex min-h-[36px] items-center gap-1.5 rounded-full border px-4 py-1.5 text-sm font-bold transition-all duration-150 active:scale-[0.97] ${
                  active
                    ? "border-[var(--basil-text,#225430)] bg-[var(--basil,#BFD8B4)] text-[var(--basil-text,#225430)] shadow-sm"
                    : "border-[var(--border)] bg-[var(--surface)] text-[color:var(--text)] hover:border-[var(--border-strong)] hover:bg-[var(--basil,#BFD8B4)]/40"
                }`}
              >
                <span>{d.name}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Header + Time Window Pill Switcher */}
      <header className="flex flex-wrap items-end justify-between gap-4 pt-1">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-[var(--blush,#F6D2C9)] px-3 py-1 text-xs font-bold text-[var(--blush-text,#7C2D22)]">
            <Flame className="h-3.5 w-3.5" strokeWidth={2.2} aria-hidden="true" />
            <span>Top audio kitchens</span>
          </div>
          <h1 className="type-h1 text-[color:var(--text)]">
            {copy.discovery.trendingTitle}{" "}
            <span className="text-[var(--accent-text,#C83E2B)]">now</span>
          </h1>
        </div>

        <div
          role="group"
          aria-label="Time window"
          className="inline-flex flex-wrap items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)] p-1"
        >
          <span className="hidden items-center pl-2.5 text-xs font-bold text-[var(--ink-muted,#524E48)] sm:inline-flex">
            <Clock className="mr-1 h-3.5 w-3.5" strokeWidth={2.2} aria-hidden="true" />
          </span>
          {(["24h", "7d", "30d", "all"] as TrendingWindow[]).map((w) => {
            const selected = windowRange === w;
            return (
              <button
                key={w}
                type="button"
                aria-pressed={selected}
                onClick={() => setWindowRange(w)}
                className={`ui-touch-target inline-flex min-h-[36px] items-center rounded-full px-3.5 py-1 text-xs font-bold transition-all duration-150 active:scale-[0.97] ${
                  selected
                    ? "bg-[var(--accent,#F2705C)] text-[#0B0B0C] shadow-sm"
                    : "text-[color:var(--text)] hover:bg-[var(--cream)]"
                }`}
              >
                {copy.discovery.windows[w]}
              </button>
            );
          })}
        </div>
      </header>

      {trendingQuery.isPending ? (
        <div className="grid grid-cols-1 gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="aspect-video w-full rounded-2xl" />
          ))}
        </div>
      ) : null}

      {trendingQuery.isError ? (
        <ErrorState message={copy.errors.unknown} onRetry={() => void trendingQuery.refetch()} />
      ) : null}

      {!trendingQuery.isPending && !trendingQuery.isError ? (
        <div className="space-y-7">
          <div className="grid grid-cols-1 gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
            {items.map((item, idx) => (
              <RecipeCard
                key={item.recipe.id}
                recipe={item.recipe}
                rank={idx + 1}
                ratingAvg={item.stats.ratings_avg}
              />
            ))}
          </div>

          {trendingQuery.hasNextPage ? (
            <div className="flex justify-center pt-2">
              <Button
                type="button"
                variant="secondary"
                disabled={trendingQuery.isFetchingNextPage}
                onClick={() => void trendingQuery.fetchNextPage()}
              >
                <ChevronDown className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
                <span>{trendingQuery.isFetchingNextPage ? copy.common.loading : "Load more"}</span>
              </Button>
            </div>
          ) : null}
        </div>
      ) : null}
    </main>
  );
}
