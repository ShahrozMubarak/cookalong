"use client";

import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  Bookmark,
  Check,
  CheckCircle2,
  Clock,
  Download,
  Flame,
  FolderPlus,
  Heart,
  Leaf,
  Mic,
  MoreHorizontal,
  Pause,
  Play,
  Share2,
  ShoppingCart,
  Sparkles,
  Star,
  UserPlus,
  Volume2,
} from "lucide-react";
import { copy, ROUTES } from "@cookalong/config";
import { Avatar, Badge, Button, Menu } from "@cookalong/ui";
import { pickAmbientTint } from "@/components/RecipeCard";
import { sharedElementStyle, useReducedMotionPolicy } from "@/lib/motion";
import { getRecipeCoverUrl } from "@/lib/recipeMedia";
import type { MockRecipeDetail } from "@/mocks/fixtures/recipes";
import { usePlayerStore } from "@/stores/playerStore";

export function RecipeHeader({
  recipe,
  ratingSummary,
  following,
  saved = false,
  liked = false,
  downloadLabel,
  downloadStatus,
  downloadProgress = 0,
  onBack,
  onShare,
  onToggleFollow,
  onReport,
  onHide,
  onStartCooking,
  onToggleSave,
  onToggleLike,
  onOpenCookbook,
  onOpenShoppingList,
  onOpenDownload,
}: {
  recipe: MockRecipeDetail;
  ratingSummary?: { count: number; avg: number };
  following: boolean;
  saved?: boolean;
  liked?: boolean;
  downloadLabel?: string;
  downloadStatus?: string;
  downloadProgress?: number;
  onBack: () => void;
  onShare: () => void;
  onToggleFollow: () => void;
  onReport: () => void;
  onHide: () => void;
  onStartCooking?: () => void;
  onToggleSave?: () => void;
  onToggleLike?: () => void;
  onOpenCookbook?: () => void;
  onOpenShoppingList?: () => void;
  onOpenDownload?: () => void;
}) {
  const reducedMotion = useReducedMotionPolicy();
  const playerRecipeId = usePlayerStore((s) => s.recipeId);
  const playerPlaying = usePlayerStore((s) => s.playing);
  const loadRecipe = usePlayerStore((s) => s.loadRecipe);
  const setPlaying = usePlayerStore((s) => s.setPlaying);

  const isPreviewActive = playerRecipeId === recipe.id && playerPlaying;
  const ambientTint = pickAmbientTint(recipe.cuisine?.slug ?? recipe.id);
  const coverUrl = getRecipeCoverUrl(recipe);

  function handleTogglePreview() {
    if (playerRecipeId !== recipe.id) {
      loadRecipe({
        recipeId: recipe.id,
        recipeSlug: recipe.slug,
        recipeTitle: recipe.title,
        stepIndex: 0,
        totalSteps: recipe.steps.length,
      });
      setPlaying(true);
      return;
    }
    setPlaying(!playerPlaying);
  }

  return (
    <header className="relative space-y-5">
      <div
        aria-hidden="true"
        style={{
          background: `radial-gradient(ellipse at 35% 8%, ${ambientTint}, transparent 72%)`,
        }}
        className="ambient-tint-layer pointer-events-none -inset-x-6 -top-6 h-80 absolute"
      />

      {/* Top utility row */}
      <div className="relative z-10 flex items-center justify-between gap-2">
        <Button
          type="button"
          variant="ghost"
          onClick={onBack}
          className="!px-3.5 !py-2 text-sm"
        >
          <ArrowLeft aria-hidden="true" className="h-4 w-4" />
          <span>{copy.recipe.back}</span>
        </Button>

        <div className="flex items-center gap-2">
          {recipe.status !== "published" ? (
            <Link
              href={ROUTES.explore}
              className="inline-flex min-h-[40px] items-center rounded-full bg-[var(--cream)] px-3.5 text-xs font-bold text-[color:var(--text)] hover:opacity-90"
            >
              {copy.nav.explore}
            </Link>
          ) : null}
          <Menu
            trigger={
              <Button
                type="button"
                variant="secondary"
                aria-label={copy.recipe.moreActions}
                className="!px-3 !py-2"
              >
                <MoreHorizontal aria-hidden="true" className="h-4 w-4" />
              </Button>
            }
            items={[
              { label: copy.recipe.reportRecipe, onSelect: onReport },
              { label: copy.recipe.copyLink, onSelect: onShare },
              { label: copy.recipe.hideRecipe, onSelect: onHide },
            ]}
          />
        </div>
      </div>

      {/* 16:9 YouTube Watch Stage Hero */}
      <figure className="relative z-10 space-y-2">
        <div
          data-testid="recipe-cover-merge"
          style={sharedElementStyle(`recipe-cover-${recipe.slug}`, !reducedMotion)}
          className="relative aspect-video w-full overflow-hidden rounded-3xl border border-[var(--border)] bg-[var(--cream)] shadow-[0_18px_48px_rgba(11,11,12,0.12)]"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={coverUrl}
            alt={recipe.title}
            className="h-full w-full object-cover"
          />

          {/* Subtle dark bottom vignette */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/82 via-black/22 to-black/10"
          />

          {/* Top-left floating badges */}
          <div className="absolute left-3.5 top-3.5 right-3.5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              {recipe.cuisine ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-black/65 px-3 py-1 text-xs font-bold text-white backdrop-blur-md">
                  <Sparkles aria-hidden="true" className="h-3.5 w-3.5 text-[#F6E3A1]" />
                  {recipe.cuisine.name}
                </span>
              ) : null}
              {recipe.visibility === "unlisted" ? (
                <Badge tone="neutral">Unlisted</Badge>
              ) : null}
            </div>
            {recipe.cover_media?.ai_generated ? (
              <Badge tone="warn">{copy.common.aiGeneratedFlag}</Badge>
            ) : null}
          </div>

          {/* Bottom interactive watch bar inside hero */}
          <div className="absolute inset-x-3.5 bottom-3.5 flex flex-wrap items-end justify-between gap-3 sm:inset-x-5 sm:bottom-5">
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handleTogglePreview}
                className="ui-touch-target inline-flex min-h-[44px] items-center gap-2 rounded-full border border-white/20 bg-black/70 px-4 py-2 text-sm font-bold text-white backdrop-blur-md transition-transform duration-150 hover:bg-black/85 active:scale-[0.97]"
              >
                {isPreviewActive ? (
                  <Pause aria-hidden="true" className="h-4 w-4 text-[var(--accent,#F2705C)]" />
                ) : (
                  <Volume2 aria-hidden="true" className="h-4 w-4 text-[var(--accent,#F2705C)]" />
                )}
                <span>{isPreviewActive ? copy.recipe.pausePreview : copy.recipe.listenPreview}</span>
                {isPreviewActive ? (
                  <span aria-hidden="true" className="ml-0.5 inline-flex items-end gap-0.5 h-3.5">
                    <span className="w-0.5 h-2 rounded-full bg-[var(--accent,#F2705C)] animate-pulse" />
                    <span className="w-0.5 h-3.5 rounded-full bg-[var(--accent,#F2705C)] animate-pulse" />
                    <span className="w-0.5 h-2.5 rounded-full bg-[var(--accent,#F2705C)] animate-pulse" />
                  </span>
                ) : null}
              </button>

              <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-black/55 px-3 py-1.5 text-xs font-semibold tabular-nums text-white/90 backdrop-blur-md">
                <Mic aria-hidden="true" className="h-3.5 w-3.5 text-[#F6E3A1]" />
                {`${recipe.steps.length} ${recipe.steps.length === 1 ? "step" : "steps"} · ${recipe.total_min} min`}
              </span>
            </div>

            {onStartCooking ? (
              <Button
                type="button"
                variant="accent"
                onClick={onStartCooking}
                className="min-h-[46px] !px-6 !py-2.5 text-sm sm:text-base shadow-[0_10px_28px_rgba(242,112,92,0.42)]"
              >
                <Flame aria-hidden="true" className="h-4 w-4" />
                <span>{copy.recipe.startCooking}</span>
              </Button>
            ) : null}
          </div>
        </div>

        {playerRecipeId === recipe.id ? (
          <figcaption
            role="status"
            className="flex items-center gap-2 rounded-2xl border border-[var(--border)] bg-[var(--cream)]/70 px-3.5 py-2 text-xs font-bold text-[color:var(--text)]"
          >
            <Play aria-hidden="true" className="h-3.5 w-3.5 text-[var(--accent-text,#C83E2B)]" />
            <span>
              {isPreviewActive
                ? `Playing preview (${recipe.steps[0]?.title ?? "Step 1"})`
                : `Preview paused (${recipe.steps[0]?.title ?? "Step 1"})`}
            </span>
          </figcaption>
        ) : null}
      </figure>

      {/* Title & warm culinary metadata badges */}
      <div className="relative z-10 space-y-3">
        <h1 className="text-[clamp(1.65rem,3vw,2.35rem)] font-extrabold leading-[1.1] tracking-[-0.025em] text-[color:var(--text)] [text-wrap:balance]">
          {recipe.title}
        </h1>

        <div className="flex flex-wrap items-center gap-2 text-xs font-bold tabular-nums">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--butter,#F6E3A1)] px-3 py-1.5 text-[var(--butter-text,#6B4E08)]">
            <Star aria-hidden="true" className="h-3.5 w-3.5 fill-current text-[var(--amber,#D97706)]" />
            {ratingSummary && ratingSummary.count > 0
              ? `${ratingSummary.avg.toFixed(1)} ★ (${ratingSummary.count})`
              : "New"}
          </span>

          <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--cream,#F3E7D3)] px-3 py-1.5 text-[color:var(--text)]">
            <Clock aria-hidden="true" className="h-3.5 w-3.5 text-[var(--accent-text,#C83E2B)]" />
            {`${recipe.total_min} min · ${recipe.difficulty}`}
          </span>

          {recipe.diets.map((diet) => (
            <span
              key={`diet-${diet}`}
              className="inline-flex items-center gap-1 rounded-full bg-[var(--basil,var(--sage))] px-3 py-1.5 text-[var(--basil-text,#225430)]"
            >
              <Leaf aria-hidden="true" className="h-3.5 w-3.5" />
              {diet}
            </span>
          ))}

          {recipe.allergens.map((allergen) => (
            <span
              key={`allergen-${allergen}`}
              className="inline-flex items-center gap-1 rounded-full bg-[var(--blush,#F6D2C9)] px-3 py-1.5 text-[var(--blush-text,#7C2D22)]"
            >
              <AlertTriangle aria-hidden="true" className="h-3.5 w-3.5" />
              {`Contains: ${allergen}`}
            </span>
          ))}
        </div>
      </div>

      {/* YouTube Channel & Pill Action Bar */}
      <div className="relative z-10 flex flex-col gap-3.5 border-y border-[var(--border)] py-3.5 sm:flex-row sm:items-center sm:justify-between">
        {/* Left: Creator channel + Follow pill */}
        <div className="flex items-center justify-between gap-3 sm:justify-start">
          <Link
            href={`/u/${recipe.creator.handle}`}
            className="group inline-flex items-center gap-3 text-sm min-w-0"
          >
            <Avatar name={recipe.creator.display_name || recipe.creator.handle} />
            <div className="min-w-0">
              <div className="truncate font-bold text-[color:var(--text)] group-hover:underline">
                {recipe.creator.display_name}
              </div>
              <div className="truncate text-xs font-semibold text-[var(--ink-muted,#524E48)]">
                {`@${recipe.creator.handle}`}
              </div>
            </div>
          </Link>

          <Button
            type="button"
            variant={following ? "secondary" : "primary"}
            onClick={onToggleFollow}
            className={`min-h-[44px] !px-4 !py-2 text-sm shrink-0 ${
              following
                ? "!bg-[var(--basil,var(--sage))] !text-[var(--basil-text,#225430)] !border-[var(--basil-text,#225430)]/20"
                : ""
            }`}
          >
            {following ? (
              <Check aria-hidden="true" className="h-4 w-4" />
            ) : (
              <UserPlus aria-hidden="true" className="h-4 w-4" />
            )}
            <span>{following ? copy.recipe.following : copy.recipe.follow}</span>
          </Button>
        </div>

        {/* Right: Horizontally scrollable YouTube Pill Action Row */}
        <div
          aria-label="Recipe quick actions"
          className="flex items-center gap-2 overflow-x-auto pb-0.5 rv-scrollbar-hide"
        >
          {onToggleLike ? (
            <Button
              type="button"
              variant="secondary"
              aria-pressed={liked}
              onClick={onToggleLike}
              className={`min-h-[44px] shrink-0 !px-4 !py-2 text-sm ${
                liked
                  ? "!bg-[var(--blush,#F6D2C9)] !text-[var(--blush-text,#7C2D22)] !border-[var(--accent,#F2705C)]"
                  : ""
              }`}
            >
              <Heart
                aria-hidden="true"
                className={`h-4 w-4 ${liked ? "fill-current text-[var(--accent-text,#C83E2B)]" : ""}`}
              />
              <span>{liked ? copy.recipe.liked : copy.recipe.like}</span>
            </Button>
          ) : null}

          {onToggleSave ? (
            <Button
              type="button"
              variant="secondary"
              aria-pressed={saved}
              onClick={onToggleSave}
              className={`min-h-[44px] shrink-0 !px-4 !py-2 text-sm ${
                saved
                  ? "!bg-[var(--basil,var(--sage))] !text-[var(--basil-text,#225430)] !border-[var(--basil-text,#225430)]/30"
                  : ""
              }`}
            >
              <Bookmark
                aria-hidden="true"
                className={`h-4 w-4 ${saved ? "fill-current" : ""}`}
              />
              <span>{saved ? copy.recipe.saved : copy.recipe.save}</span>
            </Button>
          ) : null}

          <Button
            type="button"
            variant="secondary"
            onClick={onShare}
            className="min-h-[44px] shrink-0 !px-4 !py-2 text-sm"
          >
            <Share2 aria-hidden="true" className="h-4 w-4" />
            <span>{copy.recipe.share}</span>
          </Button>

          {onOpenDownload ? (
            <Button
              type="button"
              variant="secondary"
              onClick={onOpenDownload}
              className={`min-h-[44px] shrink-0 !px-4 !py-2 text-sm ${
                downloadStatus === "ready"
                  ? "!bg-[var(--basil,var(--sage))] !text-[var(--basil-text,#225430)]"
                  : ""
              }`}
            >
              {downloadStatus === "downloading" ? (
                <svg aria-hidden="true" viewBox="0 0 18 18" className="h-4 w-4 -rotate-90">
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
              ) : downloadStatus === "ready" ? (
                <CheckCircle2 aria-hidden="true" className="h-4 w-4" />
              ) : (
                <Download aria-hidden="true" className="h-4 w-4" />
              )}
              <span>{downloadLabel ?? copy.recipe.download}</span>
            </Button>
          ) : null}

          {onOpenShoppingList ? (
            <Button
              type="button"
              variant="secondary"
              onClick={onOpenShoppingList}
              className="min-h-[44px] shrink-0 !px-4 !py-2 text-sm"
            >
              <ShoppingCart aria-hidden="true" className="h-4 w-4 text-[var(--accent-text,#C83E2B)]" />
              <span>{copy.recipe.addToShoppingList}</span>
            </Button>
          ) : null}

          {onOpenCookbook ? (
            <Button
              type="button"
              variant="secondary"
              onClick={onOpenCookbook}
              className="min-h-[44px] shrink-0 !px-4 !py-2 text-sm"
            >
              <FolderPlus aria-hidden="true" className="h-4 w-4" />
              <span>{copy.recipe.addToCookbook}</span>
            </Button>
          ) : null}
        </div>
      </div>
    </header>
  );
}
