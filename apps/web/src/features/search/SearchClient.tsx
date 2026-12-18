"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useInfiniteQuery, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { copy, ROUTES } from "@cookalong/config";
import {
  Badge,
  Button,
  EmptyState,
  ErrorState,
  InfiniteList,
  Input,
  Sheet,
  Skeleton,
  useToast,
} from "@cookalong/ui";
import { RecipeCard, type RecipeCardItem } from "@/components/RecipeCard";
import { searchKeys } from "@/lib/query-keys";
import { useSession } from "@/lib/session";

const RECENT_KEY = "cookalong.recent_searches";

interface SearchResultRow {
  recipe: RecipeCardItem;
  score: number;
  match_reasons: string[];
}

interface SearchResponse {
  data: SearchResultRow[];
  next_cursor: string | null;
  corrected_query?: string | null;
  applied_filters: {
    avoid_allergens: string[];
    diets: string[];
    cuisine: string | null;
    tag: string | null;
    difficulty: string | null;
    max_time: number | null;
  };
}

interface TaxonomyItem {
  id: string;
  slug: string;
  name: string;
}

interface SavedSearchItem {
  id: string;
  label: string;
  query_string: string;
  created_at: string;
}

function readRecentSearches(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(RECENT_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

export function SearchClient() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const { notify } = useToast();
  const { user, status: sessionStatus } = useSession();

  const searchParamsString = searchParams.toString();
  const stableParams = useMemo(() => new URLSearchParams(searchParamsString), [searchParamsString]);

  const urlQ = stableParams.get("q") ?? stableParams.get("tag") ?? "";
  const urlCuisines = useMemo(
    () => (stableParams.get("cuisine") ?? "").split(",").filter(Boolean),
    [stableParams],
  );
  const urlDiets = useMemo(
    () => (stableParams.get("diet") ?? "").split(",").filter(Boolean),
    [stableParams],
  );
  const urlDifficulty = stableParams.get("difficulty") ?? "";
  const urlMaxTime = stableParams.get("max_time") ?? "";
  const urlCreator = stableParams.get("creator") ?? "";
  const urlSort = stableParams.get("sort") ?? "relevance";
  const urlRespectProfile = stableParams.get("respect_profile") !== "false";

  const profileAllergensRaw = (user as { prefs?: { avoid_allergens?: string[] } } | null)?.prefs?.avoid_allergens;
  const profileAllergensKey = Array.isArray(profileAllergensRaw) && profileAllergensRaw.length > 0 ? profileAllergensRaw.join(",") : "peanut";
  const profileAllergens = useMemo(() => profileAllergensKey.split(",").filter(Boolean), [profileAllergensKey]);

  const urlAvoidAllergens = useMemo(() => {
    const explicit = (stableParams.get("avoid_allergens") ?? "").split(",").filter(Boolean);
    if (!urlRespectProfile) return explicit;
    return Array.from(new Set([...profileAllergens, ...explicit]));
  }, [stableParams, urlRespectProfile, profileAllergens]);

  const [queryInput, setQueryInput] = useState(urlQ);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const [filtersOpen, setFiltersOpen] = useState(false);

  // Draft filter states synced from URL + profile
  const [draftCuisines, setDraftCuisines] = useState<string[]>(urlCuisines);
  const [draftDiets, setDraftDiets] = useState<string[]>(urlDiets);
  const [draftAvoid, setDraftAvoid] = useState<string[]>(urlAvoidAllergens);
  const [draftDifficulty, setDraftDifficulty] = useState(urlDifficulty);
  const [draftMaxTime, setDraftMaxTime] = useState(urlMaxTime);
  const [draftCreator, setDraftCreator] = useState(urlCreator);
  const [draftSort, setDraftSort] = useState(urlSort);

  useEffect(() => {
    setQueryInput(urlQ);
    setDraftCuisines(urlCuisines);
    setDraftDiets(urlDiets);
    setDraftAvoid(urlAvoidAllergens);
    setDraftDifficulty(urlDifficulty);
    setDraftMaxTime(urlMaxTime);
    setDraftCreator(urlCreator);
    setDraftSort(urlSort);
  }, [urlQ, urlCuisines, urlDiets, urlAvoidAllergens, urlDifficulty, urlMaxTime, urlCreator, urlSort]);

  useEffect(() => {
    setRecentSearches(readRecentSearches());
  }, []);

  const cuisinesQuery = useQuery({
    queryKey: ["taxonomy", "cuisines"],
    queryFn: async () => {
      const res = await fetch("/api/v1/taxonomy/cuisines");
      if (!res.ok) return { data: [] as TaxonomyItem[] };
      return (await res.json()) as { data: TaxonomyItem[] };
    },
  });

  const dietsQuery = useQuery({
    queryKey: ["taxonomy", "diets"],
    queryFn: async () => {
      const res = await fetch("/api/v1/taxonomy/diets");
      if (!res.ok) return { data: [] as TaxonomyItem[] };
      return (await res.json()) as { data: TaxonomyItem[] };
    },
  });

  const suggestQuery = useQuery({
    queryKey: searchKeys.suggest(queryInput),
    enabled: queryInput.trim().length >= 2 && queryInput.trim() !== urlQ,
    queryFn: async () => {
      const res = await fetch(`/api/v1/search/suggest?q=${encodeURIComponent(queryInput.trim())}&limit=5`);
      if (!res.ok) return { suggestions: [] as Array<{ type: string; text: string; slug?: string }> };
      return (await res.json()) as { suggestions: Array<{ type: string; text: string; slug?: string }> };
    },
  });

  const savedSearchesQuery = useQuery({
    queryKey: ["saved-searches"],
    enabled: sessionStatus === "authed",
    queryFn: async () => {
      const res = await fetch("/api/v1/saved-searches", { credentials: "include" });
      if (!res.ok) return { data: [] as SavedSearchItem[] };
      return (await res.json()) as { data: SavedSearchItem[] };
    },
  });

  const pushUrlParams = (next: {
    q?: string;
    cuisine?: string[];
    diet?: string[];
    avoid_allergens?: string[];
    respect_profile?: boolean;
    difficulty?: string;
    max_time?: string;
    creator?: string;
    sort?: string;
  }) => {
    const qs = new URLSearchParams();
    const qVal = (next.q ?? urlQ).trim();
    const cuisines = next.cuisine ?? urlCuisines;
    const diets = next.diet ?? urlDiets;
    const respect = next.respect_profile ?? urlRespectProfile;
    const avoid = next.avoid_allergens ?? urlAvoidAllergens;
    const diff = next.difficulty ?? urlDifficulty;
    const maxT = next.max_time ?? urlMaxTime;
    const creatorVal = next.creator ?? urlCreator;
    const sortVal = next.sort ?? urlSort;

    if (qVal) qs.set("q", qVal);
    if (cuisines.length > 0) qs.set("cuisine", cuisines.join(","));
    if (diets.length > 0) qs.set("diet", diets.join(","));
    if (avoid.length > 0) qs.set("avoid_allergens", avoid.join(","));
    if (!respect) qs.set("respect_profile", "false");
    if (diff) qs.set("difficulty", diff);
    if (maxT) qs.set("max_time", maxT);
    if (creatorVal) qs.set("creator", creatorVal);
    if (sortVal && sortVal !== "relevance") qs.set("sort", sortVal);

    const str = qs.toString();
    router.replace(str ? `${pathname}?${str}` : pathname, { scroll: false });
  };

  const recordRecentSearch = (term: string) => {
    const clean = term.trim();
    if (!clean || typeof window === "undefined") return;
    const next = [clean, ...recentSearches.filter((x) => x !== clean)].slice(0, 8);
    setRecentSearches(next);
    try { window.localStorage.setItem(RECENT_KEY, JSON.stringify(next)); } catch { /* History stays in memory. */ }
  };

  const handleSubmitQuery = (qValue: string) => {
    recordRecentSearch(qValue);
    pushUrlParams({ q: qValue });
  };

  const handleApplyDraftFilters = () => {
    const userDroppedProfileAllergens = profileAllergens.some((a) => !draftAvoid.includes(a));
    pushUrlParams({
      cuisine: draftCuisines,
      diet: draftDiets,
      avoid_allergens: draftAvoid,
      respect_profile: !userDroppedProfileAllergens,
      difficulty: draftDifficulty,
      max_time: draftMaxTime,
      creator: draftCreator,
      sort: draftSort,
    });
    setFiltersOpen(false);
  };

  const handleClearAll = () => {
    // Keep profile avoid_allergens intact so allergen protection is never silently dropped
    setDraftCuisines([]);
    setDraftDiets([]);
    setDraftDifficulty("");
    setDraftMaxTime("");
    setDraftCreator("");
    setDraftSort("relevance");
    setDraftAvoid(profileAllergens);
    setQueryInput("");
    pushUrlParams({
      q: "",
      cuisine: [],
      diet: [],
      avoid_allergens: profileAllergens,
      respect_profile: true,
      difficulty: "",
      max_time: "",
      creator: "",
      sort: "relevance",
    });
    setFiltersOpen(false);
  };

  const handleSaveCurrentSearch = async () => {
    if (sessionStatus !== "authed") {
      router.push(`${ROUTES.login}?returnTo=${encodeURIComponent(`${pathname}?${searchParams.toString()}`)}`);
      return;
    }
    const label = urlQ || [urlCuisines.join(", "), urlDiets.join(", ")].filter(Boolean).join(" · ") || "Filtered recipes";
    const res = await fetch("/api/v1/saved-searches", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ label, query_string: searchParams.toString() }),
    });
    if (!res.ok) {
      notify({ title: copy.errors.unknown, tone: "error" });
      return;
    }
    notify({ title: copy.search.searchSavedToast, tone: "success" });
    void queryClient.invalidateQueries({ queryKey: ["saved-searches"] });
  };

  const filterParamsObj = useMemo(
    () => ({
      q: urlQ,
      cuisine: urlCuisines.join(","),
      diet: urlDiets.join(","),
      avoid_allergens: urlAvoidAllergens.join(","),
      respect_profile: String(urlRespectProfile),
      difficulty: urlDifficulty,
      max_time: urlMaxTime,
      creator: urlCreator,
      sort: urlSort,
    }),
    [urlQ, urlCuisines, urlDiets, urlAvoidAllergens, urlRespectProfile, urlDifficulty, urlMaxTime, urlCreator, urlSort],
  );

  const searchQuery = useInfiniteQuery({
    queryKey: searchKeys.query(filterParamsObj),
    initialPageParam: undefined as string | undefined,
    queryFn: async ({ pageParam, signal }) => {
      const qs = new URLSearchParams({ limit: "6" });
      if (urlQ) qs.set("q", urlQ);
      if (urlCuisines.length > 0) qs.set("cuisine", urlCuisines.join(","));
      if (urlDiets.length > 0) qs.set("diet", urlDiets.join(","));
      if (urlAvoidAllergens.length > 0) qs.set("avoid_allergens", urlAvoidAllergens.join(","));
      qs.set("respect_profile", String(urlRespectProfile));
      if (urlDifficulty) qs.set("difficulty", urlDifficulty);
      if (urlMaxTime) qs.set("max_time", urlMaxTime);
      if (urlCreator) qs.set("creator", urlCreator);
      if (urlSort) qs.set("sort", urlSort);
      if (pageParam) qs.set("cursor", pageParam);
      const res = await fetch(`/api/v1/search?${qs.toString()}`, { signal, credentials: "include" });
      if (!res.ok) throw new Error("Failed to search recipes.");
      const result = (await res.json()) as SearchResponse;
      if (!Array.isArray(result?.data) || result.data.some(row => !row?.recipe?.id)) {
        throw new Error("Invalid search results");
      }
      return result;
    },
    getNextPageParam: (last) => last.next_cursor ?? undefined,
  });

  const rows = searchQuery.data?.pages.flatMap((p) => p.data) ?? [];
  const correctedQuery = searchQuery.data?.pages[0]?.corrected_query ?? null;

  const allergenOptions = ["peanut", "dairy", "gluten", "tree_nut", "egg", "soy"];

  const filterForm = (
    <div className="space-y-5 text-sm">
      <div className="space-y-2">
        <div className="font-medium">{copy.search.dietLabel}</div>
        <div className="flex flex-wrap gap-1.5">
          {(dietsQuery.data?.data ?? []).map((d) => {
            const active = draftDiets.includes(d.slug);
            return (
              <Button
                key={d.id}
                type="button"
                variant={active ? "primary" : "secondary"}
                aria-pressed={active}
                onClick={() =>
                  setDraftDiets((cur) =>
                    cur.includes(d.slug) ? cur.filter((x) => x !== d.slug) : [...cur, d.slug],
                  )
                }
              >
                {d.name}
              </Button>
            );
          })}
        </div>
      </div>

      <div className="space-y-2">
        <div className="font-medium">{copy.search.avoidAllergensLabel}</div>
        <div className="flex flex-wrap gap-2">
          {allergenOptions.map((alg) => {
            const checked = draftAvoid.includes(alg);
            return (
              <label key={alg} className="inline-flex items-center gap-1.5 border border-[var(--ui-border)] px-2 py-1">
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() =>
                    setDraftAvoid((cur) =>
                      cur.includes(alg) ? cur.filter((x) => x !== alg) : [...cur, alg],
                    )
                  }
                />
                <span>{alg}</span>
              </label>
            );
          })}
        </div>
        <p className="text-xs text-[var(--ui-muted)]">{copy.search.allergenProtectedNote}</p>
      </div>

      <div className="space-y-2">
        <div className="font-medium">{copy.search.cuisineLabel}</div>
        <div className="flex flex-wrap gap-1.5">
          {(cuisinesQuery.data?.data ?? []).map((c) => {
            const active = draftCuisines.includes(c.slug);
            return (
              <Button
                key={c.id}
                type="button"
                variant={active ? "primary" : "secondary"}
                aria-pressed={active}
                onClick={() =>
                  setDraftCuisines((cur) =>
                    cur.includes(c.slug) ? cur.filter((x) => x !== c.slug) : [...cur, c.slug],
                  )
                }
              >
                {c.name}
              </Button>
            );
          })}
        </div>
      </div>

      <label className="block space-y-1">
        <span className="font-medium">{copy.search.maxTimeLabel}</span>
        <input
          type="number"
          min={5}
          max={360}
          value={draftMaxTime}
          onChange={(e) => setDraftMaxTime(e.target.value)}
          placeholder="Any"
          className="ui-touch-target w-full border border-[var(--ui-border)] bg-[var(--ui-bg)] px-3"
        />
      </label>

      <label className="block space-y-1">
        <span className="font-medium">{copy.search.difficultyLabel}</span>
        <select
          value={draftDifficulty}
          onChange={(e) => setDraftDifficulty(e.target.value)}
          className="ui-touch-target w-full border border-[var(--ui-border)] bg-[var(--ui-bg)] px-3"
        >
          <option value="">Any</option>
          <option value="easy">Easy</option>
          <option value="medium">Medium</option>
          <option value="hard">Hard</option>
        </select>
      </label>

      <label className="block space-y-1">
        <span className="font-medium">{copy.search.creatorLabel}</span>
        <input
          type="text"
          value={draftCreator}
          onChange={(e) => setDraftCreator(e.target.value)}
          placeholder="@chef_zainab"
          className="ui-touch-target w-full border border-[var(--ui-border)] bg-[var(--ui-bg)] px-3"
        />
      </label>

      <label className="block space-y-1">
        <span className="font-medium">{copy.search.sortLabel}</span>
        <select
          value={draftSort}
          onChange={(e) => setDraftSort(e.target.value)}
          className="ui-touch-target w-full border border-[var(--ui-border)] bg-[var(--ui-bg)] px-3"
        >
          <option value="relevance">{copy.search.sortOptions.relevance}</option>
          <option value="newest">{copy.search.sortOptions.newest}</option>
          <option value="top_rated">{copy.search.sortOptions.top_rated}</option>
          <option value="trending">{copy.search.sortOptions.trending}</option>
        </select>
      </label>

      <div className="flex flex-wrap gap-2 pt-2">
        <Button type="button" onClick={handleApplyDraftFilters}>
          {copy.search.applyFilters}
        </Button>
        <Button type="button" variant="secondary" onClick={handleClearAll}>
          {copy.search.clearAll}
        </Button>
      </div>
    </div>
  );

  return (
    <main className="mx-auto max-w-6xl sm:p-6 space-y-6">
      <header className="space-y-4 border-b border-[var(--border)] pb-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="type-h1 text-[color:var(--text)]">{copy.search.title}</h1>
          <Link href={ROUTES.fridge} className="text-sm underline">
            {copy.search.tryFridgeCta}
          </Link>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSubmitQuery(queryInput);
          }}
          className="flex flex-wrap gap-2 items-end"
        >
          <div className="flex-1 min-w-[220px] relative">
            <Input
              label={copy.search.title}
              value={queryInput}
              onChange={(e) => setQueryInput(e.target.value)}
              placeholder={copy.search.placeholder}
            />
            {(suggestQuery.data?.suggestions?.length ?? 0) > 0 && queryInput.trim().length >= 2 && queryInput.trim() !== urlQ ? (
              <ul
                role="listbox"
                aria-label="Search suggestions"
                className="absolute z-20 left-0 right-0 mt-1 border border-[var(--ui-border)] bg-[var(--ui-bg)]"
              >
                {suggestQuery.data!.suggestions.map((s) => (
                  <li key={`${s.type}-${s.text}`}>
                    <button
                      type="button"
                      className="w-full text-left px-3 py-2 text-sm hover:bg-[var(--ui-surface)]"
                      onClick={() => {
                        setQueryInput(s.text);
                        handleSubmitQuery(s.text);
                      }}
                    >
                      {s.text}
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
          <Button type="submit">{copy.search.searchButton}</Button>
          <Button type="button" variant="secondary" className="md:hidden" onClick={() => setFiltersOpen(true)}>
            {copy.search.filtersButton}
          </Button>
          <Button type="button" variant="ghost" onClick={() => void handleSaveCurrentSearch().catch(() => notify({ title: "Couldn’t save this search.", tone: "error" }))}>
            {copy.search.saveSearch}
          </Button>
        </form>

        {/* Active removable filter chips */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {urlAvoidAllergens.map((alg) => (
            <Badge key={`alg-${alg}`} tone="warn">
              {`No ${alg}`}
            </Badge>
          ))}
          {urlCuisines.map((c) => (
            <Button
              key={`c-${c}`}
              type="button"
              variant="secondary"
              onClick={() => pushUrlParams({ cuisine: urlCuisines.filter((x) => x !== c) })}
            >
              {`${c} ×`}
            </Button>
          ))}
          {urlDiets.map((d) => (
            <Button
              key={`d-${d}`}
              type="button"
              variant="secondary"
              onClick={() => pushUrlParams({ diet: urlDiets.filter((x) => x !== d) })}
            >
              {`${d} ×`}
            </Button>
          ))}
          {urlDifficulty ? (
            <Button
              type="button"
              variant="secondary"
              onClick={() => pushUrlParams({ difficulty: "" })}
            >
              {`${urlDifficulty} ×`}
            </Button>
          ) : null}
          {urlMaxTime ? (
            <Button
              type="button"
              variant="secondary"
              onClick={() => pushUrlParams({ max_time: "" })}
            >
              {`≤ ${urlMaxTime} min ×`}
            </Button>
          ) : null}
          {urlCreator ? (
            <Button
              type="button"
              variant="secondary"
              onClick={() => pushUrlParams({ creator: "" })}
            >
              {`@${urlCreator.replace(/^@/, "")} ×`}
            </Button>
          ) : null}
        </div>

        {/* Recent & Saved searches */}
        {(recentSearches.length > 0 || (savedSearchesQuery.data?.data?.length ?? 0) > 0) ? (
          <div className="flex flex-wrap items-center gap-4 text-xs pt-1">
            {recentSearches.length > 0 ? (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[var(--ui-muted)]">{copy.search.recentSearchesHeading}:</span>
                {recentSearches.map((term) => (
                  <button
                    key={term}
                    type="button"
                    className="border border-[var(--ui-border)] px-2 py-0.5 underline"
                    onClick={() => {
                      setQueryInput(term);
                      handleSubmitQuery(term);
                    }}
                  >
                    {term}
                  </button>
                ))}
                <button
                  type="button"
                  className="underline text-[var(--ui-muted)]"
                  onClick={() => {
                    setRecentSearches([]);
                    try { window.localStorage.removeItem(RECENT_KEY); } catch { notify({ title: "Couldn’t clear browser history.", tone: "error" }); }
                  }}
                >
                  {copy.search.clearRecent}
                </button>
              </div>
            ) : null}

            {(savedSearchesQuery.data?.data?.length ?? 0) > 0 ? (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[var(--ui-muted)]">{copy.search.savedSearchesHeading}:</span>
                {savedSearchesQuery.data!.data.map((ss) => (
                  <button
                    key={ss.id}
                    type="button"
                    className="border border-[var(--ui-border)] px-2 py-0.5"
                    onClick={() => router.replace(ss.query_string ? `${pathname}?${ss.query_string}` : pathname)}
                  >
                    {ss.label}
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        ) : null}
      </header>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-[240px_minmax(0,1fr)]">
        <aside aria-label={copy.search.filtersButton} className="hidden md:block rounded-3xl border border-[var(--ui-border)] p-4 self-start">
          {filterForm}
        </aside>

        <section className="space-y-4">
          {correctedQuery ? (
            <div className="border border-[var(--ui-border)] bg-[var(--ui-surface)] px-4 py-2 text-sm">
              {`${copy.search.typoCorrectedPrefix} "${correctedQuery}".`}
            </div>
          ) : null}

          {searchQuery.isError && rows.length > 0 && (
            <ErrorState message="Couldn’t update results." onRetry={() => void (searchQuery.isFetchNextPageError ? searchQuery.fetchNextPage() : searchQuery.refetch())} />
          )}
          {searchQuery.isPending ? (
            <Skeleton className="h-48 w-full" />
          ) : searchQuery.isError && !rows.length ? (
            <ErrorState message={copy.errors.unknown} onRetry={() => void searchQuery.refetch()} />
          ) : rows.length === 0 ? (
            <EmptyState
              title={copy.search.emptyTitle}
              description={copy.search.emptyBody}
              action={
                <div className="flex flex-wrap gap-2">
                  <Button type="button" variant="secondary" onClick={handleClearAll}>
                    {copy.search.clearAll}
                  </Button>
                  <Link
                    href={ROUTES.fridge}
                    className="ui-touch-target inline-flex items-center border border-[var(--ui-border)] px-4 text-sm font-medium"
                  >
                    {copy.search.tryFridgeCta}
                  </Link>
                </div>
              }
            />
          ) : (
            <InfiniteList
              hasNextPage={!searchQuery.isError && Boolean(searchQuery.hasNextPage)}
              isFetchingNextPage={searchQuery.isFetchingNextPage}
              fetchNextPage={() => void searchQuery.fetchNextPage()}
              items={rows}
              renderItem={(entry) => <RecipeCard key={entry.recipe.id} recipe={entry.recipe} />}
            />
          )}
        </section>
      </div>

      <Sheet open={filtersOpen} onOpenChange={setFiltersOpen} title={copy.search.filtersButton}>
        {filterForm}
      </Sheet>
    </main>
  );
}
