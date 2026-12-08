"use client";

import Link from "next/link";
import { copy, ROUTES } from "@cookalong/config";
import { Avatar, Badge, Button, Chip, Menu } from "@cookalong/ui";
import { pickAmbientTint } from "@/components/RecipeCard";
import { sharedElementStyle, useReducedMotionPolicy } from "@/lib/motion";
import type { MockRecipeDetail } from "@/mocks/fixtures/recipes";
import { usePlayerStore } from "@/stores/playerStore";

export function RecipeHeader({
  recipe,
  ratingSummary,
  following,
  onBack,
  onShare,
  onToggleFollow,
  onReport,
  onHide,
}: {
  recipe: MockRecipeDetail;
  ratingSummary?: { count: number; avg: number };
  following: boolean;
  onBack: () => void;
  onShare: () => void;
  onToggleFollow: () => void;
  onReport: () => void;
  onHide: () => void;
}) {
  const reducedMotion = useReducedMotionPolicy();
  const playerRecipeId = usePlayerStore((s) => s.recipeId);
  const playerPlaying = usePlayerStore((s) => s.playing);
  const loadRecipe = usePlayerStore((s) => s.loadRecipe);
  const setPlaying = usePlayerStore((s) => s.setPlaying);

  const isPreviewActive = playerRecipeId === recipe.id && playerPlaying;
  const ambientTint = pickAmbientTint(recipe.cuisine?.slug ?? recipe.id);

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
    <header className="relative space-y-6">
      <div
        aria-hidden="true"
        style={{
          background: `radial-gradient(ellipse at 40% 10%, ${ambientTint}, transparent 70%)`,
        }}
        className="ambient-tint-layer -inset-x-6 -top-6 h-80 absolute"
      />

      <div className="relative z-10 flex items-center justify-between gap-2">
        <Button type="button" variant="ghost" onClick={onBack}>
          {copy.recipe.back}
        </Button>
        <div className="flex items-center gap-2">
          <Button type="button" variant="secondary" onClick={onShare}>
            {copy.recipe.share}
          </Button>
          <Menu
            trigger={
              <Button type="button" variant="ghost" aria-label={copy.recipe.moreActions}>
                ⋯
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

      {recipe.cover_media ? (
        <figure className="relative z-10 space-y-2">
          <div
            data-testid="recipe-cover-merge"
            style={sharedElementStyle(`recipe-cover-${recipe.slug}`, !reducedMotion)}
            className="cover-edge-fade relative aspect-[16/9] w-full overflow-hidden rounded-[var(--radius-card)] bg-[var(--surface-2)] flex items-center justify-center p-6 text-sm font-bold text-[color:var(--text)]"
          >
            <span
              aria-hidden="true"
              style={{
                background: `radial-gradient(circle at 50% 45%, ${ambientTint}, transparent 75%)`,
              }}
              className="pointer-events-none absolute inset-0"
            />
            <span className="relative z-10">{`Cover image · ${recipe.title}`}</span>
          </div>
          {recipe.cover_media.ai_generated ? (
            <figcaption>
              <Badge tone="warn">{copy.common.aiGeneratedFlag}</Badge>
            </figcaption>
          ) : null}
        </figure>
      ) : null}

      <div className="relative z-10 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          {recipe.visibility === "unlisted" ? <Badge>Unlisted</Badge> : null}
          {recipe.cuisine ? <Badge tone="info">{recipe.cuisine.name}</Badge> : null}
        </div>
        <h1 className="type-h1 text-[color:var(--text)]">{recipe.title}</h1>
        <p className="text-sm font-semibold tabular-nums text-[color:var(--text)]">
          {`${ratingSummary && ratingSummary.count > 0 ? `${ratingSummary.avg.toFixed(1)} ★ (${ratingSummary.count})` : "New"} · ${recipe.total_min} min · ${recipe.difficulty}`}
        </p>
      </div>

      <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 py-2">
        <Link href={`/u/${recipe.creator.handle}`} className="inline-flex items-center gap-3 text-sm">
          <Avatar name={recipe.creator.display_name || recipe.creator.handle} />
          <div>
            <div className="font-bold text-[color:var(--text)]">{recipe.creator.display_name}</div>
            <div className="text-xs font-semibold text-[color:var(--text)]">{`@${recipe.creator.handle}`}</div>
          </div>
        </Link>
        <Button type="button" variant={following ? "secondary" : "primary"} onClick={onToggleFollow}>
          {following ? copy.recipe.following : copy.recipe.follow}
        </Button>
      </div>

      {recipe.diets.length > 0 || recipe.allergens.length > 0 ? (
        <div className="relative z-10 flex flex-wrap gap-2" aria-label="Dietary and allergen tags">
          {recipe.diets.map((diet) => (
            <Chip key={`diet-${diet}`}>{diet}</Chip>
          ))}
          {recipe.allergens.map((allergen) => (
            <Badge key={`allergen-${allergen}`} tone="warn">
              {`Contains: ${allergen}`}
            </Badge>
          ))}
        </div>
      ) : null}

      <div className="relative z-10 flex flex-wrap items-center gap-3">
        <Button type="button" variant="secondary" onClick={handleTogglePreview}>
          {isPreviewActive ? copy.recipe.pausePreview : copy.recipe.listenPreview}
        </Button>
        {playerRecipeId === recipe.id ? (
          <span role="status" className="text-xs font-bold text-[color:var(--text)]">
            {isPreviewActive
              ? `Playing preview (${recipe.steps[0]?.title ?? "Step 1"})`
              : `Preview paused (${recipe.steps[0]?.title ?? "Step 1"})`}
          </span>
        ) : null}
        {recipe.status !== "published" ? (
          <Link href={ROUTES.explore} className="text-xs font-bold underline">
            {copy.nav.explore}
          </Link>
        ) : null}
      </div>
    </header>
  );
}
