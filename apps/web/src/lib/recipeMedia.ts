export interface CookingStepImage {
  readonly id: string;
  readonly label: string;
  readonly src: string;
  readonly caption: string;
}

export const STUDIO_AUDIO_HERO_IMAGE = "/images/recipes/studio-sear.jpg";

export const COOKING_STEP_IMAGES: ReadonlyArray<CookingStepImage> = [
  {
    id: "prep",
    label: "Mise en Place",
    src: "/images/recipes/truffle-tagliatelle.jpg",
    caption: "Fresh pasta ribbons, shaved black truffle, and measured herbs ready at the station",
  },
  {
    id: "sear",
    label: "Sear",
    src: "/images/recipes/studio-sear.jpg",
    caption: "Shallots, garlic cloves, and rosemary gently blistering in olive oil",
  },
  {
    id: "simmer",
    label: "Simmer",
    src: "/images/recipes/studio-simmer.jpg",
    caption: "Golden saffron stock reducing slowly until glossy",
  },
  {
    id: "plate",
    label: "Plate",
    src: "/images/recipes/studio-plate.jpg",
    caption: "Finishing the pasta ribbons with aged parmigiano curls and microgreens",
  },
] as const;

const DISH_COVER_LIST = [
  "/images/recipes/truffle-tagliatelle.jpg",
  "/images/recipes/saffron-risotto.jpg",
  "/images/recipes/miso-glazed-salmon.jpg",
  "/images/recipes/herb-roast-chicken.jpg",
  "/images/recipes/matcha-tiramisu.jpg",
] as const;

export const RECIPE_COVER_MAP: Record<string, string> = {
  "truffle-tagliatelle": "/images/recipes/truffle-tagliatelle.jpg",
  "truffle-mushroom-tagliatelle": "/images/recipes/truffle-tagliatelle.jpg",
  tagliatelle: "/images/recipes/truffle-tagliatelle.jpg",
  pasta: "/images/recipes/truffle-tagliatelle.jpg",

  "saffron-risotto": "/images/recipes/saffron-risotto.jpg",
  "saffron-risotto-milanese": "/images/recipes/saffron-risotto.jpg",
  risotto: "/images/recipes/saffron-risotto.jpg",

  "miso-glazed-salmon": "/images/recipes/miso-glazed-salmon.jpg",
  "miso-salmon": "/images/recipes/miso-glazed-salmon.jpg",
  salmon: "/images/recipes/miso-glazed-salmon.jpg",

  "herb-roast-chicken": "/images/recipes/herb-roast-chicken.jpg",
  "french-lemon-herb-chicken": "/images/recipes/herb-roast-chicken.jpg",
  chicken: "/images/recipes/herb-roast-chicken.jpg",

  "matcha-tiramisu": "/images/recipes/matcha-tiramisu.jpg",
  "matcha-mascarpone-tiramisu": "/images/recipes/matcha-tiramisu.jpg",
  tiramisu: "/images/recipes/matcha-tiramisu.jpg",

  // Legacy route slug aliases so older links resolve cleanly without 404 images
  "lahori-chicken-karahi": "/images/recipes/herb-roast-chicken.jpg",
  "masala-chai-single-step": "/images/recipes/matcha-tiramisu.jpg",
  "grand-20-step-biryani": "/images/recipes/saffron-risotto.jpg",
  "no-image-dal-tadka": "/images/recipes/truffle-tagliatelle.jpg",
  "ai-illustrated-butter-chicken": "/images/recipes/miso-glazed-salmon.jpg",
  "unlisted-seekh-kabab": "/images/recipes/miso-glazed-salmon.jpg",
  "private-draft-haleem": "/images/recipes/saffron-risotto.jpg",
  "family-heirloom-nihari": "/images/recipes/herb-roast-chicken.jpg",
  "removed-archive-recipe": "/images/recipes/truffle-tagliatelle.jpg",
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
