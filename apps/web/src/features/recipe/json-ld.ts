import { BRAND_NAME } from "@cookalong/config";
import type { MockRecipeDetail } from "@/mocks/fixtures/recipes";

function toIsoMinutes(minutes: number): string {
  const safe = Math.max(1, Math.round(minutes));
  return `PT${safe}M`;
}

export function buildRecipeJsonLd(recipe: MockRecipeDetail, canonicalUrl: string) {
  const approvedStepImages = recipe.steps
    .flatMap((s) => s.media)
    .filter((m) => m.source !== "ai" || m.approved);

  const firstAudioStep = recipe.steps.find((s) => s.audio_media_id);
  const nutritionPerServing = (
    recipe.nutrition as { per_serving?: { kcal?: number } } | null | undefined
  )?.per_serving;

  return {
    "@context": "https://schema.org",
    "@type": "Recipe",
    name: recipe.title,
    description: recipe.summary || `${recipe.title} on ${BRAND_NAME}`,
    url: canonicalUrl,
    datePublished: recipe.published_at ?? recipe.created_at,
    dateModified: recipe.updated_at,
    author: {
      "@type": "Person",
      name: recipe.creator.display_name || recipe.creator.handle,
    },
    prepTime: toIsoMinutes(recipe.active_min),
    totalTime: toIsoMinutes(recipe.total_min),
    recipeYield: `${recipe.servings_default} servings`,
    ...(recipe.cuisine ? { recipeCuisine: recipe.cuisine.name } : {}),
    keywords: recipe.tags.map((t) => (typeof t === "string" ? t : t.name)).join(", "),
    recipeIngredient: recipe.ingredients.map((i) => i.raw_text),
    recipeInstructions: recipe.steps.map((step) => ({
      "@type": "HowToStep",
      position: step.position,
      name: step.title || `Step ${step.position}`,
      text: step.text,
    })),
    ...(nutritionPerServing?.kcal !== undefined
      ? {
          nutrition: {
            "@type": "NutritionInformation",
            calories: `${nutritionPerServing.kcal} calories`,
          },
        }
      : {}),
    ...(firstAudioStep
      ? {
          audio: {
            "@type": "AudioObject",
            name: `${recipe.title} step 1 guidance`,
            duration: toIsoMinutes(
              Math.max(
                1,
                Math.round(
                  ((firstAudioStep.audio_end_ms ?? 12_000) -
                    (firstAudioStep.audio_start_ms ?? 0)) /
                    60_000,
                ),
              ),
            ),
          },
        }
      : {}),
    ...(approvedStepImages.length > 0
      ? {
          image: approvedStepImages.map((m) => `${canonicalUrl}?media=${m.media_id}`),
        }
      : {}),
  };
}

export function serializeJsonLd(value: unknown): string {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}
