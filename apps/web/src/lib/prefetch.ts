import type { QueryClient } from "@tanstack/react-query";
import { cookbookKeys, feedKeys, listKeys, recipeKeys } from "@/lib/query-keys";

const warmedImages = new Set<string>();
const prefetchedRoutes = new Set<string>();
let idleWarmupScheduled = false;

function isSaveDataOrOffline(): boolean {
  if (typeof navigator === "undefined") return true;
  if (/jsdom/i.test(navigator.userAgent)) return true;
  if (navigator.onLine === false) return true;
  const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  return Boolean(conn?.saveData);
}

/** Warms a single image into the browser decode/HTTP cache once per session. */
export function warmImage(src?: string | null): void {
  if (typeof window === "undefined" || !src || warmedImages.has(src)) return;
  if (isSaveDataOrOffline()) return;
  warmedImages.add(src);
  const img = new Image();
  img.decoding = "async";
  img.src = src;
}

/** Prefetches recipe detail API payload and cover art on hover/touchstart/focus. */
export function prefetchRecipeDetail(
  queryClient: QueryClient | null | undefined,
  slug: string,
  coverUrl?: string | null,
): void {
  warmImage(coverUrl);
  if (!queryClient || !slug || isSaveDataOrOffline()) return;

  void queryClient.prefetchQuery({
    queryKey: recipeKeys.detail(slug),
    staleTime: 2 * 60_000,
    queryFn: async () => {
      const res = await fetch(`/api/v1/recipes/${encodeURIComponent(slug)}`, {
        credentials: "include",
      });
      if (!res.ok) throw new Error("Prefetch failed");
      return res.json();
    },
  });
}

async function fetchJsonQuiet(url: string) {
  const res = await fetch(url, { credentials: "include" });
  if (!res.ok) throw new Error(`Prefetch ${url} failed`);
  return res.json();
}

/** Prefetches TanStack Query cache data for core app navigation destinations. */
export function prefetchNavTarget(
  queryClient: QueryClient | null | undefined,
  href: string,
): void {
  if (!queryClient || !href || isSaveDataOrOffline()) return;

  const base = href.split("?")[0] ?? href;
  if (prefetchedRoutes.has(base)) return;
  prefetchedRoutes.add(base);
  // Allow re-warming after cache staleness window
  window.setTimeout(() => prefetchedRoutes.delete(base), 90_000);

  if (base === "/explore") {
    void queryClient.prefetchQuery({
      queryKey: feedKeys.explore(),
      staleTime: 2 * 60_000,
      queryFn: () => fetchJsonQuiet("/api/v1/explore/categories"),
    });
    void queryClient.prefetchQuery({
      queryKey: [...feedKeys.trending({ window: "7d" }), "explore-featured"],
      staleTime: 2 * 60_000,
      queryFn: () => fetchJsonQuiet("/api/v1/trending?window=7d&limit=8"),
    });
  } else if (base === "/trending") {
    void queryClient.prefetchQuery({
      queryKey: feedKeys.trending({ window: "7d", cuisine: "", diet: "" }),
      staleTime: 2 * 60_000,
      queryFn: () => fetchJsonQuiet("/api/v1/trending?window=7d&limit=12"),
    });
  } else if (base === "/cookbooks") {
    void queryClient.prefetchQuery({
      queryKey: cookbookKeys.list(),
      staleTime: 2 * 60_000,
      queryFn: () => fetchJsonQuiet("/api/v1/me/cookbooks"),
    });
  } else if (base === "/lists") {
    void queryClient.prefetchQuery({
      queryKey: listKeys.list(),
      staleTime: 2 * 60_000,
      queryFn: () => fetchJsonQuiet("/api/v1/shopping-lists"),
    });
  }
}

const CORE_STUDIO_IMAGES = [
  "/images/recipes/truffle-tagliatelle.jpg",
  "/images/recipes/saffron-risotto.jpg",
  "/images/recipes/miso-glazed-salmon.jpg",
  "/images/recipes/herb-roast-chicken.jpg",
  "/images/recipes/matcha-tiramisu.jpg",
] as const;

/** YouTube-style idle background warmup for core discovery routes and hero food imagery. */
export function scheduleIdleWarmup(queryClient: QueryClient): void {
  if (typeof window === "undefined" || idleWarmupScheduled || isSaveDataOrOffline()) return;
  idleWarmupScheduled = true;

  const runWarmup = () => {
    prefetchNavTarget(queryClient, "/explore");
    for (const src of CORE_STUDIO_IMAGES) {
      warmImage(src);
    }
  };

  const w = window as Window & {
    requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
  };
  if (typeof w.requestIdleCallback === "function") {
    w.requestIdleCallback(runWarmup, { timeout: 1400 });
  } else {
    window.setTimeout(runWarmup, 900);
  }
}
