import {
  LANDING_AUDIO_MANIFEST,
  LANDING_IMAGE_MANIFEST,
  type LandingAudioAsset,
  type LandingAudioId,
  type LandingImageAsset,
  type LandingImageId,
} from "./assetManifest.generated";

export type { LandingAudioAsset, LandingAudioId, LandingImageAsset, LandingImageId };

export const LANDING_INGREDIENT_IDS: readonly LandingImageId[] = [
  "ingredient-tomato",
  "ingredient-green-chili",
  "ingredient-onion-half",
  "ingredient-garlic",
  "ingredient-coriander",
  "ingredient-lemon",
] as const;

export const LANDING_DISH_STAGE_IDS: readonly LandingImageId[] = [
  "dish-stage-1-laid-out",
  "dish-stage-2-chopped",
  "dish-stage-3-sizzling",
  "dish-stage-4-simmering",
  "dish-stage-5-plated",
] as const;

export const LANDING_STUDIO_STEP_IDS: readonly LandingImageId[] = [
  "studio-step-1",
  "studio-step-2",
  "studio-step-3",
] as const;

export const LANDING_SOUND_CHIP_IDS: readonly LandingAudioId[] = [
  "sizzle",
  "boil",
  "chop",
  "whistle",
] as const;

export function getLandingImage(id: LandingImageId): LandingImageAsset {
  return LANDING_IMAGE_MANIFEST[id];
}

export function getLandingAudio(id: LandingAudioId): LandingAudioAsset {
  return LANDING_AUDIO_MANIFEST[id];
}

export const LANDING_INGREDIENTS: LandingImageAsset[] = LANDING_INGREDIENT_IDS.map((id) =>
  getLandingImage(id),
);

export const LANDING_DISH_STAGES: LandingImageAsset[] = LANDING_DISH_STAGE_IDS.map((id) =>
  getLandingImage(id),
);

export const LANDING_SOUND_CHIPS: LandingAudioAsset[] = LANDING_SOUND_CHIP_IDS.map((id) =>
  getLandingAudio(id),
);

export function resolvePreferredImageSrc(
  asset: LandingImageAsset,
  format: "avif" | "webp" | "fallback" = "fallback",
): string {
  if (format === "avif" && asset.avifSrc) return asset.avifSrc;
  if (format === "webp" && asset.webpSrc) return asset.webpSrc;
  return asset.src;
}
