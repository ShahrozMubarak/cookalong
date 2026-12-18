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
    queryFn: async ({ signal }) => {
      const res = await fetch("/api/v1/explore/categories", { credentials: "include", signal });
      if (!res.ok) throw new Error("Failed to load explore categories.");
      const result = (await res.json()) as ExploreCategoriesResponse;
      for (const list of [result?.cuisines, result?.diets, result?.tags]) {
        if (!Array.isArray(list) || list.some(item => !item?.slug || typeof item.name !== "string")) {
          throw new Error("Invalid category list");
        }
      }
      return result;
    },
  });

  const featuredQuery = useQuery({
    queryKey: [...feedKeys.trending({ window: "7d" }), "explore-featured"],
    queryFn: async ({ signal }) => {
      const res = await fetch("/api/v1/trending?window=7d&limit=6", { credentials: "include", signal });
      if (!res.ok) throw new Error("Failed to load featured recipes.");
      const result = (await res.json()) as { data: Array<{ recipe: RecipeCardItem }> };
      if (!Array.isArray(result?.data) || result.data.some(item => !item?.recipe?.id)) {
        throw new Error("Invalid recipe list");
      }
      return result;
    },
  });

  return (
    <main className="mx-auto max-w-6xl space-y-5 sm:p-6">
      <header className="flex flex-wrap items-center justify-between gap-3 pb-2">
        <h1 className="type-h1 text-[color:var(--text)]">{copy.discovery.exploreTitle}</h1>
        <Link
          href={ROUTES.fridge}
          className="ui-touch-target inline-flex items-center rounded-[var(--radius-pill)] border-2 border-[var(--ink)] px-4 text-sm font-bold text-[color:var(--text)]"
        >
          {copy.discovery.fridgeShortcut}
        </Link>
      </header>

      {categoriesQuery.isPending ? <Skeleton className="h-12 w-full" /> : null}
      {categoriesQuery.isError ? (
        <ErrorState message="Couldn’t load filters." onRetry={() => void categoriesQuery.refetch()} />
      ) : null}

      {categoriesQuery.data ? (
        <div className="space-y-6">
          <section aria-label={copy.discovery.cuisinesHeading} className="space-y-3">
            <h2 className="sr-only">{copy.discovery.cuisinesHeading}</h2>
            <div className="cook-chips flex gap-2 overflow-x-auto pb-2">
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

          <details className="cook-filters space-y-4">
            <summary className="cursor-pointer py-3 font-semibold">Diets and tags</summary>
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
          </details>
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
        {featuredQuery.isError && (
          <ErrorState message="Couldn’t load recipes. Check your connection and try again." onRetry={() => void featuredQuery.refetch()} />
        )}
        {featuredQuery.data?.data.length === 0 && (
          <p role="status">No featured recipes yet. <Link className="underline" href={ROUTES.search}>Search all recipes</Link></p>
        )}
        {featuredQuery.data ? (
          <div className="cook-grid grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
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
