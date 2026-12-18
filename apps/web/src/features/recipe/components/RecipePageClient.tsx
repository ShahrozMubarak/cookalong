"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { copy, ROUTES } from "@cookalong/config";
import { Button, Tabs, useToast } from "@cookalong/ui";
import type { MockRecipeDetail } from "@/mocks/fixtures/recipes";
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
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      notify({ title: "Couldn’t copy the link. Check clipboard access and try again.", tone: "error" });
      return;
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
    <main className="mx-auto max-w-6xl px-0 py-3 pb-40 md:px-8 md:pb-12">
      {!online && !data.downloadEntry ? (
        <div role="status" className="mb-4 border border-[var(--ui-border)] bg-[var(--ui-surface)] p-3 text-sm">
          {copy.common.offlineNotice}
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-8 md:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-6">
          <RecipeHeader
            recipe={initialRecipe}
            ratingSummary={data.cookedQuery.data?.rating_summary}
            following={data.following}
            onBack={() => router.back()}
            onShare={() => void handleShare()}
            onToggleFollow={data.onToggleFollow}
            onReport={() => void data.onReportRecipe()}
            onHide={() => setHiddenMessage(true)}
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
                value: "steps",
                label: copy.recipe.tabs.steps,
                content: <RecipeStepsTab recipe={initialRecipe} />,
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

        <aside
          aria-label="Recipe actions"
          className="hidden md:block space-y-4 rounded-[var(--radius-card)] bg-[var(--surface-2)] p-6 self-start sticky top-20"
        >
          <Button type="button" onClick={() => void handleStartCooking()} className="w-full">
            {copy.recipe.startCooking}
          </Button>
          <div className="grid grid-cols-2 gap-2">
            <Button
              type="button"
              variant={data.saved ? "primary" : "secondary"}
              aria-pressed={data.saved}
              onClick={data.onToggleSave}
            >
              {data.saved ? copy.recipe.saved : copy.recipe.save}
            </Button>
            <Button
              type="button"
              variant={data.liked ? "primary" : "secondary"}
              aria-pressed={data.liked}
              onClick={data.onToggleLike}
            >
              {data.liked ? copy.recipe.liked : copy.recipe.like}
            </Button>
          </div>
          <Button
            type="button"
            variant="secondary"
            className="w-full"
            onClick={() => handleOpenProtectedSheet(setCookbookOpen, "save")}
          >
            {copy.recipe.addToCookbook}
          </Button>
          <Button
            type="button"
            variant="secondary"
            className="w-full"
            onClick={() => handleOpenProtectedSheet(setListOpen, "save")}
          >
            {copy.recipe.addToShoppingList}
          </Button>
          <Button
            type="button"
            variant="secondary"
            className="w-full"
            onClick={() => setDownloadOpen(true)}
          >
            {downloadStatus === "downloading" ? (
              <svg aria-hidden="true" viewBox="0 0 18 18" className="mr-2 h-4 w-4 -rotate-90">
                <circle cx="9" cy="9" r="7" fill="none" stroke="var(--border)" strokeWidth="2.5" />
                <circle
                  cx="9"
                  cy="9"
                  r="7"
                  fill="none"
                  stroke="var(--accent)"
                  strokeWidth="2.5"
                  strokeDasharray={2 * Math.PI * 7}
                  strokeDashoffset={2 * Math.PI * 7 * (1 - Math.min(1, downloadProgress / 100))}
                />
              </svg>
            ) : null}
            {downloadLabel}
          </Button>
          <Button
            type="button"
            variant="ghost"
            className="w-full"
            onClick={() => void handleShare()}
          >
            {copy.recipe.share}
          </Button>
          <div className="border-t border-[var(--border)] pt-3 text-sm space-y-1">
            <div className="font-bold text-[color:var(--text)]">{initialRecipe.creator.display_name}</div>
            <Link href={`/u/${initialRecipe.creator.handle}`} className="text-xs font-semibold underline">
              {`@${initialRecipe.creator.handle}`}
            </Link>
          </div>
        </aside>
      </div>

      <div
        aria-label="Mobile recipe actions"
        className="cook-actions fixed left-0 right-0 z-20 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] bg-[var(--canvas)]/90 px-4 py-2.5 backdrop-blur-md md:hidden"
      >
        <Button type="button" onClick={() => void handleStartCooking()} className="flex-1">
          {copy.recipe.startCooking}
        </Button>
        <Button
          type="button"
          variant={data.saved ? "primary" : "secondary"}
          aria-pressed={data.saved}
          onClick={data.onToggleSave}
        >
          {data.saved ? copy.recipe.saved : copy.recipe.save}
        </Button>
        <Button type="button" variant="secondary" onClick={() => setDownloadOpen(true)}>
          {downloadLabel}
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
