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
    <main className="mx-auto max-w-6xl space-y-10 py-4 md:py-6">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border)] pb-6">
        <h1 className="type-h1 text-[color:var(--text)]">{copy.discovery.exploreTitle}</h1>
        <Link
          href={ROUTES.fridge}
          className="ui-touch-target inline-flex items-center rounded-[var(--radius-pill)] border-2 border-[var(--border-strong)] bg-[var(--butter)] px-5 py-2.5 text-sm font-bold text-[color:var(--text)] transition-transform duration-150 hover:scale-[1.02]"
        >
          {copy.discovery.fridgeShortcut}
        </Link>
      </header>

      {categoriesQuery.isPending ? <Skeleton className="h-32 w-full" /> : null}
      {categoriesQuery.isError ? (
        <ErrorState message={copy.errors.unknown} onRetry={() => void categoriesQuery.refetch()} />
      ) : null}

      {categoriesQuery.data ? (
        <div className="space-y-8">
          <section aria-label={copy.discovery.cuisinesHeading} className="space-y-4">
            <h2 className="type-h3 text-[color:var(--text)]">{copy.discovery.cuisinesHeading}</h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
              {categoriesQuery.data.cuisines.map((item) => (
                <Link
                  key={item.slug}
                  href={`${ROUTES.search}?cuisine=${encodeURIComponent(item.slug)}`}
                  className="ui-touch-target flex items-center justify-between gap-2 rounded-[20px] border-[1.5px] border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-sm font-bold transition-colors duration-150 hover:border-[var(--border-strong)] hover:bg-[var(--cream)]/50"
                >
                  <span>{item.name}</span>
                  <Badge>{item.recipe_count}</Badge>
                </Link>
              ))}
            </div>
          </section>

          <section aria-label={copy.discovery.dietsHeading} className="space-y-3">
            <h2 className="type-h3 text-[color:var(--text)]">{copy.discovery.dietsHeading}</h2>
            <div className="flex flex-wrap gap-2.5">
              {categoriesQuery.data.diets.map((item) => (
                <Link
                  key={item.slug}
                  href={`${ROUTES.search}?diet=${encodeURIComponent(item.slug)}`}
                  className="ui-touch-target inline-flex items-center gap-2 rounded-[var(--radius-pill)] border-[1.5px] border-[var(--border)] bg-[var(--surface)] px-4 py-1.5 text-sm font-bold transition-colors duration-150 hover:border-[var(--border-strong)] hover:bg-[var(--basil,var(--sage))]/50"
                >
                  <span>{item.name}</span>
                  <Badge tone="info">{item.recipe_count}</Badge>
                </Link>
              ))}
            </div>
          </section>

          <section aria-label={copy.discovery.tagsHeading} className="space-y-3">
            <h2 className="type-h3 text-[color:var(--text)]">{copy.discovery.tagsHeading}</h2>
            <div className="flex flex-wrap gap-2.5">
              {categoriesQuery.data.tags.map((item) => (
                <Link
                  key={item.slug}
                  href={`${ROUTES.search}?tag=${encodeURIComponent(item.slug)}`}
                  className="ui-touch-target inline-flex items-center gap-2 rounded-[var(--radius-pill)] border-[1.5px] border-[var(--border)] bg-[var(--surface)] px-4 py-1.5 text-sm font-bold transition-colors duration-150 hover:border-[var(--border-strong)] hover:bg-[var(--cream)]"
                >
                  <span>{`#${item.name}`}</span>
                </Link>
              ))}
            </div>
          </section>
        </div>
      ) : null}

      <section aria-label={copy.discovery.curatedHeading} className="space-y-5 border-t border-[var(--border)] pt-8">
        <div className="flex items-center justify-between gap-4">
          <h2 className="type-h2 text-[color:var(--text)]">{copy.discovery.curatedHeading}</h2>
          <Link
            href={ROUTES.trending}
            className="rv-pill-link text-sm"
          >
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
