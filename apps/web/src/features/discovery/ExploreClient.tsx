"use client";

import Link from "next/link";
import {
  ArrowUpRight,
  CakeSlice,
  Coffee,
  Flame,
  Refrigerator,
  Salad,
  Soup,
  Sparkles,
  Sunrise,
  UtensilsCrossed,
} from "lucide-react";
import { Suspense, lazy, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { copy, ROUTES } from "@cookalong/config";
import { Button, ErrorState, Skeleton } from "@cookalong/ui";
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

const EXPLORE_CATEGORY_CHIPS = [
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

type ExploreCategoryId = (typeof EXPLORE_CATEGORY_CHIPS)[number]["id"];

const TILE_PALETTES = [
  {
    surface: "bg-[var(--blush,#F6D2C9)]",
    text: "text-[var(--blush-text,#7C2D22)]",
    badge: "bg-white/65 dark:bg-black/30",
  },
  {
    surface: "bg-[var(--basil,#BFD8B4)]",
    text: "text-[var(--basil-text,#225430)]",
    badge: "bg-white/65 dark:bg-black/30",
  },
  {
    surface: "bg-[var(--butter,#F6E3A1)]",
    text: "text-[var(--butter-text,#6B4E08)]",
    badge: "bg-white/65 dark:bg-black/30",
  },
  {
    surface: "bg-[var(--cream,#F3E7D3)]",
    text: "text-[var(--ink)]",
    badge: "bg-white/65 dark:bg-black/30",
  },
] as const;

function CuisineTileIcon({ slug }: { slug: string }) {
  const key = slug.toLowerCase();
  const props = { className: "h-5 w-5 shrink-0", strokeWidth: 2.1, "aria-hidden": true as const };
  if (key.includes("pakistani") || key.includes("bbq")) return <Flame {...props} />;
  if (key.includes("indian") || key.includes("curry")) return <Soup {...props} />;
  if (key.includes("breakfast") || key.includes("chai")) return <Sunrise {...props} />;
  if (key.includes("dessert") || key.includes("sweet")) return <CakeSlice {...props} />;
  if (key.includes("veg") || key.includes("salad")) return <Salad {...props} />;
  if (key.includes("drink") || key.includes("tea")) return <Coffee {...props} />;
  return <UtensilsCrossed {...props} />;
}

function matchesExploreCategory(recipe: RecipeCardItem, category: ExploreCategoryId): boolean {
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
      return cuisineSlug === "bbq" || haystack.includes("kabab") || haystack.includes("tikka");
    default:
      return true;
  }
}

export function ExploreClient() {
  const [activeCategory, setActiveCategory] = useState<ExploreCategoryId>("all");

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
      const res = await fetch("/api/v1/trending?window=7d&limit=8", { credentials: "include" });
      if (!res.ok) throw new Error("Failed to load featured recipes.");
      return (await res.json()) as { data: Array<{ recipe: RecipeCardItem }> };
    },
  });

  const featuredRecipes = useMemo(() => {
    const items = featuredQuery.data?.data ?? [];
    return items.filter((item) => matchesExploreCategory(item.recipe, activeCategory));
  }, [featuredQuery.data?.data, activeCategory]);

  return (
    <main className="mx-auto w-full max-w-[1600px] space-y-8 px-4 pb-12 pt-3 sm:px-6 lg:px-8">
      {/* Sticky Horizontal Scrollable YouTube Category Chip Bar */}
      <div
        role="region"
        aria-label="Explore recipe categories"
        className="sticky top-[56px] z-20 -mx-4 border-b border-[var(--border)] bg-[var(--canvas)]/92 px-4 py-2.5 backdrop-blur-md sm:-mx-6 sm:px-6 lg:top-[64px] lg:-mx-8 lg:px-8"
      >
        <div className="flex items-center gap-2 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {EXPLORE_CATEGORY_CHIPS.map((chip) => {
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

      {/* Header with Colorful Highlighted Words + Fridge Shortcut */}
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border)] pb-6">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-[var(--basil,#BFD8B4)] px-3 py-1 text-xs font-bold text-[var(--basil-text,#225430)]">
            <Sparkles className="h-3.5 w-3.5" strokeWidth={2.2} aria-hidden="true" />
            <span>{copy.discovery.exploreTitle}</span>
          </div>
          <h1 className="type-h1 text-[color:var(--text)]">
            Discover <span className="text-[var(--accent-text,#C83E2B)]">voices</span> &amp;{" "}
            <span className="rounded-lg bg-[var(--butter)] px-2 py-0.5 text-[var(--butter-text,#6B4E08)]">
              kitchens
            </span>
          </h1>
        </div>
        <Link
          href={ROUTES.fridge}
          className="ui-touch-target inline-flex items-center gap-2 rounded-full bg-[var(--butter)] px-5 py-2.5 text-sm font-bold text-[var(--butter-text,#6B4E08)] shadow-sm ring-1 ring-black/10 transition-transform duration-150 hover:scale-[1.02] dark:ring-white/15"
        >
          <Refrigerator className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
          <span>{copy.discovery.fridgeShortcut}</span>
        </Link>
      </header>

      {/* Curated YouTube-Style Audio Recipes Grid */}
      <section aria-label={copy.discovery.curatedHeading} className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 className="type-h2 text-[color:var(--text)]">
            Fresh <span className="text-[var(--accent-text,#C83E2B)]">voices</span> to cook tonight
          </h2>
          <Link
            href={ROUTES.trending}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[var(--blush,#F6D2C9)] px-4 py-1.5 text-sm font-bold text-[var(--blush-text,#7C2D22)] transition-transform duration-150 hover:scale-[1.02]"
          >
            <Flame className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
            <span>{copy.discovery.trendingTitle}</span>
          </Link>
        </div>

        {featuredQuery.isPending ? (
          <div className="grid grid-cols-1 gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="aspect-video w-full rounded-2xl" />
            ))}
          </div>
        ) : null}

        {featuredQuery.data ? (
          featuredRecipes.length === 0 ? (
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-5 py-6">
              <p className="text-sm font-semibold text-[var(--ink-muted,#524E48)]">
                No featured recipes in this category yet.
              </p>
              <Button type="button" variant="secondary" onClick={() => setActiveCategory("all")}>
                Show all categories
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
              {featuredRecipes.map((item) => (
                <RecipeCard key={item.recipe.id} recipe={item.recipe} />
              ))}
            </div>
          )
        ) : null}
      </section>

      {categoriesQuery.isPending ? <Skeleton className="h-32 w-full rounded-2xl" /> : null}
      {categoriesQuery.isError ? (
        <ErrorState message={copy.errors.unknown} onRetry={() => void categoriesQuery.refetch()} />
      ) : null}

      {/* Colorful Pastel Category Tiles (Cream, Basil, Butter, Blush with Lucide Icons) */}
      {categoriesQuery.data ? (
        <div className="space-y-8 border-t border-[var(--border)] pt-8">
          <section aria-label={copy.discovery.cuisinesHeading} className="space-y-4">
            <h2 className="type-h3 text-[color:var(--text)]">
              Browse by <span className="text-[var(--basil-text,#225430)]">{copy.discovery.cuisinesHeading.toLowerCase()}</span>
            </h2>
            <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-4">
              {categoriesQuery.data.cuisines.map((item, idx) => {
                const palette = TILE_PALETTES[idx % TILE_PALETTES.length] ?? TILE_PALETTES[0];
                return (
                  <Link
                    key={item.slug}
                    href={`${ROUTES.search}?cuisine=${encodeURIComponent(item.slug)}`}
                    aria-label={item.name}
                    className={`group ui-touch-target flex items-center justify-between gap-3 rounded-2xl px-4 py-4 transition-transform duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-0.5 hover:shadow-md ${palette.surface} ${palette.text}`}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${palette.badge}`}
                      >
                        <CuisineTileIcon slug={item.slug} />
                      </span>
                      <div className="min-w-0">
                        <div className="truncate text-sm font-extrabold tracking-[-0.015em]">
                          {`${item.name} · ${item.recipe_count}`}
                        </div>
                        <div className="text-[11px] font-semibold opacity-80">Voice recipes</div>
                      </div>
                    </div>
                    <ArrowUpRight
                      className="h-4 w-4 shrink-0 opacity-70 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                      strokeWidth={2.2}
                      aria-hidden="true"
                    />
                  </Link>
                );
              })}
            </div>
          </section>

          <section aria-label={copy.discovery.dietsHeading} className="space-y-3">
            <h2 className="type-h3 text-[color:var(--text)]">{copy.discovery.dietsHeading}</h2>
            <div className="flex flex-wrap gap-2.5">
              {categoriesQuery.data.diets.map((item, idx) => {
                const palette = TILE_PALETTES[(idx + 1) % TILE_PALETTES.length] ?? TILE_PALETTES[1];
                return (
                  <Link
                    key={item.slug}
                    href={`${ROUTES.search}?diet=${encodeURIComponent(item.slug)}`}
                    className={`ui-touch-target inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-bold transition-transform duration-150 hover:scale-[1.03] ${palette.surface} ${palette.text}`}
                  >
                    <span>{item.name}</span>
                    <span className={`rounded-full px-2 py-0.5 text-xs font-extrabold tabular-nums ${palette.badge}`}>
                      {item.recipe_count}
                    </span>
                  </Link>
                );
              })}
            </div>
          </section>

          <section aria-label={copy.discovery.tagsHeading} className="space-y-3">
            <h2 className="type-h3 text-[color:var(--text)]">{copy.discovery.tagsHeading}</h2>
            <div className="flex flex-wrap gap-2">
              {categoriesQuery.data.tags.map((item) => (
                <Link
                  key={item.slug}
                  href={`${ROUTES.search}?tag=${encodeURIComponent(item.slug)}`}
                  className="ui-touch-target inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 py-1.5 text-sm font-bold text-[color:var(--text)] transition-colors duration-150 hover:border-[var(--border-strong)] hover:bg-[var(--cream)]"
                >
                  <span className="text-[var(--accent-text,#C83E2B)]">#</span>
                  <span>{item.name}</span>
                </Link>
              ))}
            </div>
          </section>
        </div>
      ) : null}

      <Suspense fallback={<Skeleton className="h-64 w-full rounded-2xl" />}>
        <LazyExploreGlobe />
      </Suspense>
    </main>
  );
}
