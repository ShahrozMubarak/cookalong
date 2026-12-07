"use client";

import Link from "next/link";
import { copy } from "@cookalong/config";
import { Badge, Button, EmptyState } from "@cookalong/ui";
import { RecipeCommentsSection, type CommentThreadRecord } from "@/features/comments/RecipeCommentsSection";
import { CookPostComposer } from "@/features/social/CookPostComposer";
import type { MockRecipeDetail } from "@/mocks/fixtures/recipes";

interface CookedRow {
  id: string;
  rating: number;
  note: string;
  verified_cook: boolean;
  author: { display_name: string; handle: string };
}

export function RecipeOverviewTab({
  recipe,
  onOpenChangelog,
}: {
  recipe: MockRecipeDetail;
  onOpenChangelog: () => void;
}) {
  const versionNo = recipe.version_no ?? 1;
  const heirloom = recipe.heirloom as
    | { cook_name?: string; relation?: string; story?: string }
    | null
    | undefined;
  const nutritionPerServing = (
    recipe.nutrition as
      | { per_serving?: { kcal?: number; protein_g?: number; carbs_g?: number; fat_g?: number } }
      | null
      | undefined
  )?.per_serving;

  return (
    <section aria-label={copy.recipe.tabs.overview} className="space-y-4">
      <p className="text-sm">{recipe.summary}</p>

      {versionNo > 1 ? (
        <div className="border border-[var(--ui-border)] bg-[var(--ui-surface)] p-3 flex flex-wrap items-center justify-between gap-2 text-sm">
          <span>{`Version ${versionNo}`}</span>
          <Button type="button" variant="secondary" onClick={onOpenChangelog}>
            {copy.recipe.versionNote}
          </Button>
        </div>
      ) : null}

      {heirloom?.cook_name ? (
        <div className="border border-[var(--ui-border)] p-3 text-sm space-y-1">
          <div className="font-medium">{`Family recipe · ${heirloom.cook_name} (${heirloom.relation ?? "Family"})`}</div>
          {heirloom.story ? <p className="text-xs text-[var(--ui-muted)]">{heirloom.story}</p> : null}
        </div>
      ) : null}

      {nutritionPerServing ? (
        <div className="border border-[var(--ui-border)] p-3 text-xs space-y-1">
          <div className="font-medium">Nutrition per serving (approx)</div>
          <div>
            {`${nutritionPerServing.kcal ?? 0} kcal · Protein ${nutritionPerServing.protein_g ?? 0} g · Carbs ${nutritionPerServing.carbs_g ?? 0} g · Fat ${nutritionPerServing.fat_g ?? 0} g`}
          </div>
        </div>
      ) : null}
    </section>
  );
}

export function RecipeQaTab({
  recipe,
  comments,
}: {
  recipe: MockRecipeDetail;
  comments: unknown[];
}) {
  return (
    <RecipeCommentsSection
      recipe={recipe}
      initialComments={comments as CommentThreadRecord[]}
    />
  );
}

export function RecipeCookedTab({
  recipeId,
  recipeSlug,
  posts,
  ratingSummary,
}: {
  recipeId?: string;
  recipeSlug?: string;
  posts: CookedRow[];
  ratingSummary?: { count: number; avg: number };
}) {
  return (
    <section aria-label={copy.recipe.tabs.cookedIt} className="space-y-4">
      <div className="border border-[var(--ui-border)] p-3 text-sm">
        {ratingSummary && ratingSummary.count > 0
          ? `Average rating: ${ratingSummary.avg.toFixed(1)} ★ across ${ratingSummary.count} cooks`
          : "Be the first to finish a cook and share notes."}
      </div>

      {recipeId && recipeSlug ? (
        <CookPostComposer recipeId={recipeId} recipeSlug={recipeSlug} />
      ) : null}

      {posts.length === 0 ? (
        <EmptyState title={copy.common.empty} />
      ) : (
        <ul className="space-y-3">
          {posts.map((post) => (
            <li key={post.id} className="border border-[var(--ui-border)] p-3 space-y-1 text-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium">{post.author.display_name}</span>
                <div className="flex items-center gap-2">
                  {post.verified_cook ? <Badge tone="info">{copy.recipe.verifiedCookBadge}</Badge> : null}
                  <span>{`${post.rating} ★`}</span>
                </div>
              </div>
              <p>{post.note}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

interface RelatedCardRecipe {
  id: string;
  slug: string;
  title: string;
  difficulty: string;
  total_min: number;
}

export function RecipeRelatedFooter({
  related,
  pairsWell,
}: {
  related: Array<{ recipe: RelatedCardRecipe }>;
  pairsWell: Array<{ recipe: RelatedCardRecipe; reasons: string[] }>;
}) {
  if (related.length === 0 && pairsWell.length === 0) return null;

  return (
    <footer className="space-y-6 border-t border-[var(--ui-border)] pt-6">
      {pairsWell.length > 0 ? (
        <section aria-label={copy.recipe.pairsWellTitle} className="space-y-2">
          <h2 className="text-base font-semibold">{copy.recipe.pairsWellTitle}</h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3">
            {pairsWell.map(({ recipe, reasons }) => (
              <Link
                key={recipe.id}
                href={`/r/${recipe.slug}`}
                className="border border-[var(--ui-border)] p-3 text-sm block space-y-1"
              >
                <div className="font-medium">{recipe.title}</div>
                <div className="text-xs text-[var(--ui-muted)]">
                  {reasons[0] ?? `${recipe.total_min} min`}
                </div>
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      {related.length > 0 ? (
        <section aria-label={copy.recipe.relatedTitle} className="space-y-2">
          <h2 className="text-base font-semibold">{copy.recipe.relatedTitle}</h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3">
            {related.map(({ recipe }) => (
              <Link
                key={recipe.id}
                href={`/r/${recipe.slug}`}
                className="border border-[var(--ui-border)] p-3 text-sm block space-y-1"
              >
                <div className="font-medium">{recipe.title}</div>
                <div className="text-xs text-[var(--ui-muted)]">{`${recipe.total_min} min · ${recipe.difficulty}`}</div>
              </Link>
            ))}
          </div>
        </section>
      ) : null}
    </footer>
  );
}
