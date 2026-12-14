export interface CookingStepImage {
  readonly id: string;
  readonly label: string;
  readonly src: string;
  readonly caption: string;
}

export const STUDIO_AUDIO_HERO_IMAGE = "/images/recipes/studio-audio-kitchen.png";

export const COOKING_STEP_IMAGES: ReadonlyArray<CookingStepImage> = [
  {
    id: "prep",
    label: "Prep",
    src: "/images/recipes/step-prep.png",
    caption: "Freshly chopped tomatoes, onions, ginger, chilies, and whole spices on warm oak",
  },
  {
    id: "sizzle",
    label: "Sizzle",
    src: "/images/recipes/step-sizzle.png",
    caption: "Whole spices, garlic, and onions blooming in glistening oil",
  },
  {
    id: "simmer",
    label: "Simmer",
    src: "/images/recipes/step-simmer.png",
    caption: "Rich tomato-spiced curry gently simmering in a dark iron wok",
  },
  {
    id: "plate",
    label: "Plate",
    src: "/images/recipes/step-plate.png",
    caption: "Finishing the steaming dish with fresh cilantro leaves and lime",
  },
] as const;

const DISH_COVER_LIST = [
  "/images/recipes/lahori-chicken-karahi.png",
  "/images/recipes/masala-chai-single-step.png",
  "/images/recipes/grand-20-step-biryani.png",
  "/images/recipes/no-image-dal-tadka.png",
  "/images/recipes/ai-illustrated-butter-chicken.png",
  "/images/recipes/desi-sooji-halwa.png",
  "/images/recipes/moong-masoor-khichdi.png",
  "/images/recipes/kesar-mango-lassi.png",
] as const;

export const RECIPE_COVER_MAP: Record<string, string> = {
  "lahori-chicken-karahi": "/images/recipes/lahori-chicken-karahi.png",
  "chicken-karahi": "/images/recipes/lahori-chicken-karahi.png",
  karahi: "/images/recipes/lahori-chicken-karahi.png",

  "masala-chai-single-step": "/images/recipes/masala-chai-single-step.png",
  "masala-chai": "/images/recipes/masala-chai-single-step.png",
  chai: "/images/recipes/masala-chai-single-step.png",

  "grand-20-step-biryani": "/images/recipes/grand-20-step-biryani.png",
  "hyderabadi-biryani": "/images/recipes/grand-20-step-biryani.png",
  biryani: "/images/recipes/grand-20-step-biryani.png",

  "no-image-dal-tadka": "/images/recipes/no-image-dal-tadka.png",
  "dal-tadka": "/images/recipes/no-image-dal-tadka.png",
  "chana-dal-tadka": "/images/recipes/no-image-dal-tadka.png",
  dal: "/images/recipes/no-image-dal-tadka.png",

  "ai-illustrated-butter-chicken": "/images/recipes/ai-illustrated-butter-chicken.png",
  "velvet-butter-chicken": "/images/recipes/ai-illustrated-butter-chicken.png",
  "butter-chicken": "/images/recipes/ai-illustrated-butter-chicken.png",

  "desi-sooji-halwa": "/images/recipes/desi-sooji-halwa.png",
  "sunday-sooji-halwa": "/images/recipes/desi-sooji-halwa.png",
  "sooji-halwa": "/images/recipes/desi-sooji-halwa.png",
  halwa: "/images/recipes/desi-sooji-halwa.png",

  "moong-masoor-khichdi": "/images/recipes/moong-masoor-khichdi.png",
  "moong-dal-khichdi": "/images/recipes/moong-masoor-khichdi.png",
  khichdi: "/images/recipes/moong-masoor-khichdi.png",

  "kesar-mango-lassi": "/images/recipes/kesar-mango-lassi.png",
  "mango-lassi": "/images/recipes/kesar-mango-lassi.png",
  lassi: "/images/recipes/kesar-mango-lassi.png",

  // Deterministic aliases for additional fixture slugs
  "unlisted-seekh-kabab": "/images/recipes/lahori-chicken-karahi.png",
  "private-draft-haleem": "/images/recipes/no-image-dal-tadka.png",
  "family-heirloom-nihari": "/images/recipes/ai-illustrated-butter-chicken.png",
  "removed-archive-recipe": "/images/recipes/moong-masoor-khichdi.png",
};

type MediaVariantsInput =
  | Record<string, unknown>
  | ReadonlyArray<Record<string, unknown>>
  | null
  | undefined;

export interface RecipeCoverInput {
  slug?: string | null;
  id?: string | null;
  cover_media?: {
    variants?: MediaVariantsInput;
  } | null;
}

function isUsableImageUrl(url: unknown): url is string {
  if (typeof url !== "string") return false;
  const trimmed = url.trim();
  if (!trimmed) return false;

  const lower = trimmed.toLowerCase();
  if (
    lower.includes("placeholder") ||
    lower.includes("example.com") ||
    lower.includes("/icons/") ||
    lower.includes("mock-image") ||
    lower.endsWith(".svg")
  ) {
    return false;
  }

  return (
    trimmed.startsWith("/images/recipes/") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("http://") ||
    trimmed.startsWith("blob:") ||
    trimmed.startsWith("data:image/png") ||
    trimmed.startsWith("data:image/jpeg") ||
    trimmed.startsWith("data:image/webp")
  );
}

function extractVariantImageUrl(variants: MediaVariantsInput): string | null {
  if (!variants) return null;

  if (Array.isArray(variants)) {
    for (const entry of variants) {
      if (entry && typeof entry === "object" && "url" in entry) {
        const candidate = (entry as { url?: unknown }).url;
        if (isUsableImageUrl(candidate)) return candidate;
      }
    }
    return null;
  }

  if (typeof variants === "object") {
    const preferredKeys = ["default", "hero", "lg", "md", "cover", "original", "url"];
    const record = variants as Record<string, unknown>;
    for (const key of preferredKeys) {
      if (isUsableImageUrl(record[key])) return record[key];
    }
    for (const value of Object.values(record)) {
      if (isUsableImageUrl(value)) return value;
    }
  }

  return null;
}

function deterministicHash(seed: string): number {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  return Math.abs(hash);
}

export function getRecipeCoverUrl(recipe: RecipeCoverInput | null | undefined): string {
  if (!recipe) {
    return DISH_COVER_LIST[0];
  }

  const variantUrl = extractVariantImageUrl(recipe.cover_media?.variants);
  if (variantUrl) {
    return variantUrl;
  }

  const slugKey = recipe.slug?.trim().toLowerCase();
  if (slugKey && RECIPE_COVER_MAP[slugKey]) {
    return RECIPE_COVER_MAP[slugKey];
  }

  if (slugKey) {
    for (const [key, value] of Object.entries(RECIPE_COVER_MAP)) {
      if (slugKey.includes(key)) return value;
    }
  }

  const seed = slugKey || recipe.id?.trim() || "cookalong";
  return DISH_COVER_LIST[deterministicHash(seed) % DISH_COVER_LIST.length] ?? DISH_COVER_LIST[0];
}

const PREP_RE =
  /\b(chop|slice|dice|mince|julienne|prep|cut|wash|soak|peel|crush|grind|marinate|measure|whisk|mix|gather|ingredient|rinse|drain)\b/i;
const SIZZLE_RE =
  /\b(sizzle|fry|sear|temper|tadka|bloom|saute|sauté|roast|toast|heat oil|heat ghee|brown|crackle|high flame|skillet|splutter)\b/i;
const SIMMER_RE =
  /\b(simmer|boil|stew|braise|cook|cover|dum|reduce|bubble|steam|slow|brew|steep|thicken|curry|gravy|aroma|pan|wok)\b/i;
const PLATE_RE =
  /\b(plate|garnish|serve|finish|cilantro|coriander|mint|lime|lemon|drizzle|sprinkle|rest|bowl|dish out|top with|ladle)\b/i;

export function getStepImageUrl(
  stepIndex: number,
  stepText?: string,
  existingUrl?: string | null,
): string {
  if (isUsableImageUrl(existingUrl)) {
    return existingUrl;
  }

  const text = stepText?.trim();
  if (text) {
    if (PLATE_RE.test(text)) return COOKING_STEP_IMAGES[3]!.src;
    if (SIZZLE_RE.test(text)) return COOKING_STEP_IMAGES[1]!.src;
    if (PREP_RE.test(text)) return COOKING_STEP_IMAGES[0]!.src;
    if (SIMMER_RE.test(text)) return COOKING_STEP_IMAGES[2]!.src;
  }

  const safeIndex = Number.isFinite(stepIndex) ? Math.max(0, Math.floor(stepIndex)) : 0;
  return (
    COOKING_STEP_IMAGES[safeIndex % COOKING_STEP_IMAGES.length]?.src ??
    COOKING_STEP_IMAGES[0]!.src
  );
}
