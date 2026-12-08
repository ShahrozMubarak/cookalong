"use client";

import Link from "next/link";
import { Suspense, lazy } from "react";
import { useQuery } from "@tanstack/react-query";
import { copy, ROUTES } from "@cookalong/config";
import { Badge, ErrorState, Skeleton } from "@cookalong/ui";
import { RecipeCard, type RecipeCardItem } from "@/components/RecipeCard";
import { feedKeys } from "@/lib/query-keys";

const LazyExploreGlobe = lazy(() => import("./ExploreGlobe"));

interface ExploreCategoryItem {
  slug: string;
  name: string;
  recipe_count: number;
}

interface ExploreCategoriesResponse {
  cuisines: ExploreCategoryItem[];
  diets: ExploreCategoryItem[];
  tags: ExploreCategoryItem[];
}

export function ExploreClient() {
  const categoriesQuery = useQuery({
    queryKey: feedKeys.explore(),
    queryFn: async () => {
      const res = await fetch("/api/v1/explore/categories", { credentials: "include" });
      if (!res.ok) throw new Error("Failed to load explore categories.");
      return (await res.json()) as ExploreCategoriesResponse;
    },
  });

  const featuredQuery = useQuery({
    queryKey: [...feedKeys.trending({ window: "7d" }), "explore-featured"],
    queryFn: async () => {
      const res = await fetch("/api/v1/trending?window=7d&limit=6", { credentials: "include" });
      if (!res.ok) throw new Error("Failed to load featured recipes.");
      return (await res.json()) as { data: Array<{ recipe: RecipeCardItem }> };
    },
  });

  return (
    <main className="mx-auto max-w-6xl space-y-10 p-6">
      <header className="flex flex-wrap items-center justify-between gap-3 pb-2">
        <h1 className="type-h1 text-[color:var(--text)]">{copy.discovery.exploreTitle}</h1>
        <Link
          href={ROUTES.fridge}
          className="ui-touch-target inline-flex items-center rounded-[var(--radius-pill)] border-2 border-[var(--ink)] px-4 text-sm font-bold text-[color:var(--text)]"
        >
          {copy.discovery.fridgeShortcut}
        </Link>
      </header>

      {categoriesQuery.isPending ? <Skeleton className="h-32 w-full" /> : null}
      {categoriesQuery.isError ? (
        <ErrorState message={copy.errors.unknown} onRetry={() => void categoriesQuery.refetch()} />
      ) : null}

      {categoriesQuery.data ? (
        <div className="space-y-6">
          <section aria-label={copy.discovery.cuisinesHeading} className="space-y-3">
            <h2 className="text-lg font-semibold">{copy.discovery.cuisinesHeading}</h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
              {categoriesQuery.data.cuisines.map((item) => (
                <Link
                  key={item.slug}
                  href={`${ROUTES.search}?cuisine=${encodeURIComponent(item.slug)}`}
                  className="ui-touch-target border border-[var(--ui-border)] p-3 flex items-center justify-between gap-2 text-sm hover:bg-[var(--ui-surface)]"
                >
                  <span className="font-medium">{item.name}</span>
                  <Badge>{item.recipe_count}</Badge>
                </Link>
              ))}
            </div>
          </section>

          <section aria-label={copy.discovery.dietsHeading} className="space-y-3">
            <h2 className="text-lg font-semibold">{copy.discovery.dietsHeading}</h2>
            <div className="flex flex-wrap gap-2">
              {categoriesQuery.data.diets.map((item) => (
                <Link
                  key={item.slug}
                  href={`${ROUTES.search}?diet=${encodeURIComponent(item.slug)}`}
                  className="ui-touch-target inline-flex items-center gap-2 border border-[var(--ui-border)] px-3 text-sm hover:bg-[var(--ui-surface)]"
                >
                  <span>{item.name}</span>
                  <Badge>{item.recipe_count}</Badge>
                </Link>
              ))}
            </div>
          </section>

          <section aria-label={copy.discovery.tagsHeading} className="space-y-3">
            <h2 className="text-lg font-semibold">{copy.discovery.tagsHeading}</h2>
            <div className="flex flex-wrap gap-2">
              {categoriesQuery.data.tags.map((item) => (
                <Link
                  key={item.slug}
                  href={`${ROUTES.search}?tag=${encodeURIComponent(item.slug)}`}
                  className="ui-touch-target inline-flex items-center gap-2 border border-[var(--ui-border)] px-3 text-sm"
                >
                  <span>{`#${item.name}`}</span>
                </Link>
              ))}
            </div>
          </section>
        </div>
      ) : null}

      <section aria-label={copy.discovery.curatedHeading} className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="type-h2 text-[color:var(--text)]">{copy.discovery.curatedHeading}</h2>
          <Link href={ROUTES.trending} className="text-sm font-bold underline text-[color:var(--text)]">
            {copy.discovery.trendingTitle}
          </Link>
        </div>
        {featuredQuery.isPending ? <Skeleton className="h-56 w-full" /> : null}
        {featuredQuery.data ? (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 md:grid-cols-3">
            {featuredQuery.data.data.map((item) => (
              <RecipeCard key={item.recipe.id} recipe={item.recipe} />
            ))}
          </div>
        ) : null}
      </section>

      <Suspense fallback={<Skeleton className="h-64 w-full" />}>
        <LazyExploreGlobe />
      </Suspense>
    </main>
  );
}
