"use client";

import { useInfiniteQuery } from "@tanstack/react-query";
import { useState } from "react";
import { copy } from "@cookalong/config";
import { Button, ErrorState, InfiniteList, Skeleton } from "@cookalong/ui";
import { RecipeCard, type RecipeCardItem } from "@/components/RecipeCard";
import { useCategories } from "./useCategories";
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

  const categoriesQuery = useCategories();

  const trendingQuery = useInfiniteQuery({
    queryKey: feedKeys.trending({ window: windowRange, cuisine, diet }),
    initialPageParam: undefined as string | undefined,
    queryFn: async ({ pageParam, signal }) => {
      const qs = new URLSearchParams({ window: windowRange, limit: "4" });
      if (cuisine) qs.set("cuisine", cuisine);
      if (diet) qs.set("diet", diet);
      if (pageParam) qs.set("cursor", pageParam);
      const res = await fetch(`/api/v1/trending?${qs.toString()}`, { credentials: "include", signal });
      if (!res.ok) throw new Error("Failed to load trending recipes.");
      const result = (await res.json()) as TrendingResponse;
      if (!Array.isArray(result?.data) || result.data.some(row => !row?.recipe?.id)) {
        throw new Error("Invalid trending results");
      }
      return result;
    },
    getNextPageParam: (last) => last.next_cursor ?? undefined,
  });

  const items = trendingQuery.data?.pages.flatMap((p) => p.data) ?? [];

  return (
    <main className="mx-auto max-w-6xl sm:p-6 space-y-6">
      <header className="space-y-4 pb-2">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="type-h1 text-[color:var(--text)]">{copy.discovery.trendingTitle}</h1>
          <div role="group" aria-label="Time window" className="flex flex-wrap gap-1">
            {(["24h", "7d", "30d", "all"] as TrendingWindow[]).map((w) => (
              <Button
                key={w}
                type="button"
                variant={windowRange === w ? "primary" : "secondary"}
                aria-pressed={windowRange === w}
                onClick={() => setWindowRange(w)}
              >
                {copy.discovery.windows[w]}
              </Button>
            ))}
          </div>
        </div>

        {categoriesQuery.isError && <ErrorState message="Filters unavailable." onRetry={() => void categoriesQuery.refetch()} />}
        <div className="cook-rail" role="group" aria-label="Trending filters">
          <Button
            type="button"
            variant={!cuisine && !diet ? "primary" : "secondary"}
            aria-pressed={!cuisine && !diet}
            onClick={() => {
              setCuisine("");
              setDiet("");
            }}
          >
            {copy.discovery.allFilter}
          </Button>
          {(categoriesQuery.data?.cuisines ?? []).map((c) => (
            <Button
              key={`c-${c.slug}`}
              type="button"
              variant={cuisine === c.slug ? "primary" : "secondary"}
              aria-pressed={cuisine === c.slug}
              onClick={() => setCuisine((cur) => (cur === c.slug ? "" : c.slug))}
            >
              {c.name}
            </Button>
          ))}
          {(categoriesQuery.data?.diets ?? []).map((d) => (
            <Button
              key={`d-${d.slug}`}
              type="button"
              variant={diet === d.slug ? "primary" : "secondary"}
              aria-pressed={diet === d.slug}
              onClick={() => setDiet((cur) => (cur === d.slug ? "" : d.slug))}
            >
              {d.name}
            </Button>
          ))}
        </div>
      </header>

      {trendingQuery.isPending ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Skeleton className="h-52 w-full" />
          <Skeleton className="h-52 w-full" />
        </div>
      ) : null}

      {trendingQuery.isError ? (
        <ErrorState message="Couldn’t load trending recipes." onRetry={() => void (trendingQuery.isFetchNextPageError ? trendingQuery.fetchNextPage() : trendingQuery.refetch())} />
      ) : null}

      {trendingQuery.isSuccess && !items.length ? (
        <p role="status">No recipes match these filters. Try another time range or select All.</p>
      ) : null}

      {items.length > 0 ? (
        <InfiniteList
          items={items}
          hasNextPage={!trendingQuery.isError && trendingQuery.hasNextPage}
          isFetchingNextPage={trendingQuery.isFetchingNextPage}
          fetchNextPage={() => void trendingQuery.fetchNextPage()}
          renderItem={(item, idx) => (
            <RecipeCard
              key={item.recipe.id}
              recipe={item.recipe}
              rank={idx + 1}
              ratingAvg={item.stats?.ratings_avg}
            />
          )}
        />
      ) : null}
    </main>
  );
}
