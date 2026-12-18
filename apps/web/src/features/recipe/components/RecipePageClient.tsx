"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Bookmark, Clock, Download, Flame, ListVideo, Star } from "lucide-react";
import { copy, ROUTES } from "@cookalong/config";
import { Button, Tabs, useToast } from "@cookalong/ui";
import { getRecipeCoverUrl } from "@/lib/recipeMedia";
import { MOCK_RECIPES, type MockRecipeDetail } from "@/mocks/fixtures/recipes";
import { useOfflineStore } from "@/stores/offlineStore";
import { useRecipePageData } from "../hooks/useRecipePageData";
import {
  RecipeCookedTab,
  RecipeOverviewTab,
  RecipeQaTab,
  RecipeRelatedFooter,
} from "./RecipeCommunityTabs";
import { RecipeHeader } from "./RecipeHeader";
import { RecipeIngredientsTab } from "./RecipeIngredientsTab";
import { RecipeSheets } from "./RecipeSheets";
import { RecipeStepsTab } from "./RecipeStepsTab";

interface UpNextItem {
  id: string;
  slug: string;
  title: string;
  totalMin: number;
  difficulty: string;
  creatorHandle: string;
  rating: string;
  badge?: string;
}

export function RecipePageClient({ initialRecipe }: { initialRecipe: MockRecipeDetail }) {
  const router = useRouter();
  const { notify } = useToast();
  const online = useOfflineStore((s) => s.online);
  const data = useRecipePageData(initialRecipe);

  const [resumeOpen, setResumeOpen] = useState(false);
  const [changelogOpen, setChangelogOpen] = useState(false);
  const [cookbookOpen, setCookbookOpen] = useState(false);
  const [listOpen, setListOpen] = useState(false);
  const [downloadOpen, setDownloadOpen] = useState(false);
  const [hiddenMessage, setHiddenMessage] = useState(false);

  const openSession = data.openSessionQuery.data;

  const upNextItems = useMemo<UpNextItem[]>(() => {
    const seen = new Set<string>([initialRecipe.id]);
    const list: UpNextItem[] = [];

    const pushItem = (item: UpNextItem) => {
      if (seen.has(item.id) || list.length >= 6) return;
      seen.add(item.id);
      list.push(item);
    };

    for (const entry of data.pairsWellQuery.data ?? []) {
      const r = entry.recipe;
      pushItem({
        id: r.id,
        slug: r.slug,
        title: r.title,
        totalMin: r.total_min,
        difficulty: r.difficulty,
        creatorHandle: "chef_zainab",
        rating: "4.9",
        badge: entry.reasons?.[0] ?? "Pairs well",
      });
    }

    for (const entry of data.relatedQuery.data ?? []) {
      const r = entry.recipe;
      pushItem({
        id: r.id,
        slug: r.slug,
        title: r.title,
        totalMin: r.total_min,
        difficulty: r.difficulty,
        creatorHandle: "chef_zainab",
        rating: "4.8",
      });
    }

    for (const mock of MOCK_RECIPES) {
      if (mock.status !== "published" || mock.visibility !== "public") continue;
      pushItem({
        id: mock.id,
        slug: mock.slug,
        title: mock.title,
        totalMin: mock.total_min,
        difficulty: mock.difficulty,
        creatorHandle: mock.creator.handle,
        rating: "4.8",
        badge: mock.cuisine?.name,
      });
    }

    return list;
  }, [initialRecipe.id, data.pairsWellQuery.data, data.relatedQuery.data]);

  async function handleStartCooking() {
    let activeSession = openSession;
    if (!activeSession && data.isAuthed && data.openSessionQuery.isPending) {
      const refetched = await data.openSessionQuery.refetch();
      activeSession = refetched.data ?? null;
    }
    if (activeSession) {
      setResumeOpen(true);
      return;
    }
    router.push(`/cook/${initialRecipe.id}`);
  }

  async function handleShare() {
    const url = typeof window !== "undefined" ? window.location.href : `/r/${initialRecipe.slug}`;
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({ title: initialRecipe.title, url });
        return;
      } catch {
        // Fallback to copy
      }
    }
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(url).catch(() => undefined);
    }
    notify({ title: copy.recipe.linkCopied, tone: "success" });
  }

  function handleOpenProtectedSheet(openFn: (v: boolean) => void, actionName: "save" | "like") {
    if (!data.isAuthed) {
      router.push(`${ROUTES.login}?returnTo=${encodeURIComponent(`/r/${initialRecipe.slug}`)}`);
      return;
    }
    void actionName;
    openFn(true);
  }

  if (hiddenMessage) {
    return (
      <main className="mx-auto max-w-2xl p-6 space-y-4">
        <h1 className="text-xl font-semibold">Recipe hidden from view</h1>
        <Button type="button" variant="secondary" onClick={() => setHiddenMessage(false)}>
          Undo
        </Button>
      </main>
    );
  }

  const downloadStatus = data.downloadEntry?.status;
  const downloadProgress = data.downloadEntry?.progress ?? 0;
  const downloadLabel =
    downloadStatus === "ready"
      ? copy.recipe.downloaded
      : downloadStatus === "downloading"
        ? `${Math.round(downloadProgress)}%`
        : copy.recipe.download;

  return (
    <main className="mx-auto max-w-[1380px] px-4 py-6 pb-36 sm:px-6 lg:px-8 lg:pb-14">
      {!online && !data.downloadEntry ? (
        <div
          role="status"
          className="mb-4 rounded-2xl border border-[var(--border)] bg-[var(--butter,#F6E3A1)]/50 px-4 py-3 text-sm font-semibold text-[var(--butter-text,#6B4E08)]"
        >
          {copy.common.offlineNotice}
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_360px]">
        {/* Primary Watch Column */}
        <div className="min-w-0 space-y-6">
          <RecipeHeader
            recipe={initialRecipe}
            ratingSummary={data.cookedQuery.data?.rating_summary}
            following={data.following}
            saved={data.saved}
            liked={data.liked}
            downloadLabel={downloadLabel}
            downloadStatus={downloadStatus}
            downloadProgress={downloadProgress}
            onBack={() => router.back()}
            onShare={() => void handleShare()}
            onToggleFollow={data.onToggleFollow}
            onReport={() => void data.onReportRecipe()}
            onHide={() => setHiddenMessage(true)}
            onStartCooking={() => void handleStartCooking()}
            onToggleSave={data.onToggleSave}
            onToggleLike={data.onToggleLike}
            onOpenCookbook={() => handleOpenProtectedSheet(setCookbookOpen, "save")}
            onOpenShoppingList={() => handleOpenProtectedSheet(setListOpen, "save")}
            onOpenDownload={() => setDownloadOpen(true)}
          />

          <Tabs
            defaultValue="overview"
            items={[
              {
                value: "overview",
                label: copy.recipe.tabs.overview,
                content: (
                  <RecipeOverviewTab
                    recipe={initialRecipe}
                    onOpenChangelog={() => setChangelogOpen(true)}
                  />
                ),
              },
              {
                value: "steps",
                label: copy.recipe.tabs.steps,
                content: <RecipeStepsTab recipe={initialRecipe} />,
              },
              {
                value: "ingredients",
                label: copy.recipe.tabs.ingredients,
                content: (
                  <RecipeIngredientsTab
                    recipe={initialRecipe}
                    servings={data.servings}
                    onChangeServings={data.setServings}
                    unitSystem={data.unitSystem}
                    onChangeUnitSystem={data.setUnitSystem}
                    strictScaling={data.strictScaling}
                    onChangeStrictScaling={data.setStrictScaling}
                    scaledData={data.scaledQuery.data}
                    scalingLoading={data.scaledQuery.isFetching}
                    scalingError={data.scaledQuery.isError}
                    matchingAllergens={data.matchingAllergens}
                    onOpenShoppingList={() => handleOpenProtectedSheet(setListOpen, "save")}
                  />
                ),
              },
              {
                value: "qa",
                label: copy.recipe.tabs.qa,
                content: (
                  <RecipeQaTab
                    recipe={initialRecipe}
                    comments={(data.commentsQuery.data?.data ?? []) as never[]}
                  />
                ),
              },
              {
                value: "cooked",
                label: copy.recipe.tabs.cookedIt,
                content: (
                  <RecipeCookedTab
                    recipeId={initialRecipe.id}
                    recipeSlug={initialRecipe.slug}
                    posts={data.cookedQuery.data?.data ?? []}
                    ratingSummary={data.cookedQuery.data?.rating_summary}
                  />
                ),
              },
            ]}
          />

          <RecipeRelatedFooter
            related={data.relatedQuery.data ?? []}
            pairsWell={data.pairsWellQuery.data ?? []}
          />
        </div>

        {/* Right "Up Next" YouTube Rail (360px desktop, stacked below on mobile) */}
        <aside aria-label="Up Next recipes" className="space-y-4 lg:sticky lg:top-20 lg:self-start">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[var(--blush,#F6D2C9)] text-[var(--accent-text,#C83E2B)]">
                <ListVideo aria-hidden="true" className="h-4 w-4" />
              </span>
              <h2 className="text-base font-extrabold tracking-[-0.015em] text-[color:var(--text)]">
                Up Next
              </h2>
            </div>
            <span className="rounded-full bg-[var(--cream,#F3E7D3)] px-2.5 py-0.5 text-xs font-bold tabular-nums text-[color:var(--text)]">
              {`${upNextItems.length} dishes`}
            </span>
          </div>

          <ul className="space-y-3">
            {upNextItems.map((item) => {
              const thumbUrl = getRecipeCoverUrl({ slug: item.slug, id: item.id });
              return (
                <li key={item.id}>
                  <Link
                    href={`/r/${item.slug}`}
                    className="group flex gap-3 rounded-2xl border border-transparent p-1.5 transition-colors hover:border-[var(--border)] hover:bg-[var(--surface-2)]"
                  >
                    <div className="relative h-[72px] w-[128px] shrink-0 overflow-hidden rounded-xl bg-[var(--cream)]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={thumbUrl}
                        alt={item.title}
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
                      />
                      <span className="absolute bottom-1 right-1 inline-flex items-center gap-0.5 rounded bg-black/80 px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-white">
                        <Clock aria-hidden="true" className="h-2.5 w-2.5" />
                        {`${item.totalMin}m`}
                      </span>
                    </div>

                    <div className="min-w-0 flex-1 space-y-1 py-0.5">
                      <div className="line-clamp-2 text-sm font-bold leading-snug text-[color:var(--text)] group-hover:text-[var(--accent-text,#C83E2B)]">
                        {item.title}
                      </div>
                      <div className="truncate text-xs font-medium text-[var(--ink-muted,#524E48)]">
                        {`@${item.creatorHandle}`}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold tabular-nums">
                        <span className="inline-flex items-center gap-0.5 text-[var(--amber,#D97706)]">
                          <Star aria-hidden="true" className="h-3 w-3 fill-current" />
                          {item.rating}
                        </span>
                        <span className="text-[var(--ink-muted,#524E48)]">·</span>
                        <span className="capitalize text-[var(--ink-muted,#524E48)]">
                          {item.difficulty}
                        </span>
                        {item.badge ? (
                          <span className="rounded-full bg-[var(--basil,var(--sage))]/70 px-2 py-0.5 text-[10px] font-bold text-[var(--basil-text,#225430)]">
                            {item.badge}
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        </aside>
      </div>

      {/* Mobile sticky Start Cooking bar */}
      <div
        aria-label="Mobile recipe actions"
        className="fixed bottom-14 left-0 right-0 z-20 flex items-center justify-between gap-2 border-t border-[var(--border)] bg-[var(--canvas)]/95 px-4 py-2.5 backdrop-blur-md lg:hidden"
      >
        <Button
          type="button"
          variant="accent"
          onClick={() => void handleStartCooking()}
          className="flex-1 min-h-[44px] !py-2 text-sm shadow-[0_6px_18px_rgba(242,112,92,0.3)]"
        >
          <Flame aria-hidden="true" className="h-4 w-4" />
          <span>{copy.recipe.startCooking}</span>
        </Button>
        <Button
          type="button"
          variant="secondary"
          aria-pressed={data.saved}
          onClick={data.onToggleSave}
          className={`min-h-[44px] !px-3.5 !py-2 text-sm ${
            data.saved
              ? "!bg-[var(--basil,var(--sage))] !text-[var(--basil-text,#225430)]"
              : ""
          }`}
        >
          <Bookmark aria-hidden="true" className={`h-4 w-4 ${data.saved ? "fill-current" : ""}`} />
          <span>{data.saved ? copy.recipe.saved : copy.recipe.save}</span>
        </Button>
        <Button
          type="button"
          variant="secondary"
          onClick={() => setDownloadOpen(true)}
          className="min-h-[44px] !px-3.5 !py-2 text-sm"
        >
          <Download aria-hidden="true" className="h-4 w-4" />
          <span className="sr-only sm:not-sr-only">{downloadLabel}</span>
        </Button>
      </div>

      <RecipeSheets
        resumeOpen={resumeOpen}
        onResumeOpenChange={setResumeOpen}
        resumeStep={openSession?.current_step ?? 1}
        onResumeStep={() => {
          setResumeOpen(false);
          router.push(`/cook/${initialRecipe.id}?step=${openSession?.current_step ?? 1}`);
        }}
        onStartOver={() => {
          setResumeOpen(false);
          router.push(`/cook/${initialRecipe.id}`);
        }}
        changelogOpen={changelogOpen}
        onChangelogOpenChange={setChangelogOpen}
        versions={data.versionsQuery.data ?? []}
        cookbookOpen={cookbookOpen}
        onCookbookOpenChange={setCookbookOpen}
        cookbooks={data.cookbooksQuery.data ?? []}
        onAddToCookbook={data.onAddToCookbook}
        onCreateCookbook={data.onCreateCookbook}
        listOpen={listOpen}
        onListOpenChange={setListOpen}
        shoppingLists={data.listsQuery.data ?? []}
        onAddToShoppingList={data.onAddToShoppingList}
        downloadOpen={downloadOpen}
        onDownloadOpenChange={setDownloadOpen}
        onDownloadTier={data.onDownloadOffline}
        downloadEntry={data.downloadEntry}
        downloadError={data.downloadError}
        onCancelDownload={data.onCancelOfflineDownload}
      />
    </main>
  );
}
