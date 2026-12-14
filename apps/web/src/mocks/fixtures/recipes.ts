import type { paths } from "@cookalong/client";
import { getRecipeCoverUrl, getStepImageUrl } from "@/lib/recipeMedia";

export type MockRecipeDetail =
  paths["/v1/recipes/{idOrSlug}"]["get"]["responses"]["200"]["content"]["application/json"];
export type MockRecipeSummary =
  paths["/v1/recipes"]["get"]["responses"]["200"]["content"]["application/json"]["data"][number];

const CREATOR = {
  id: "10000000-0000-4000-8000-000000000002",
  handle: "chef_zainab",
  display_name: "Chef Zainab",
};

const NOW = "2026-12-07T12:00:00.000Z";

function uid(n: number): string {
  return `20000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
}

function makeMedia(id: string, kind: "audio" | "image", ai = false, url?: string) {
  return {
    id,
    kind,
    status: "ready" as const,
    mime: kind === "audio" ? "audio/wav" : "image/png",
    blurhash: kind === "image" ? "LEHV6nWB2yk8pyo0adR*.7kCMdnj" : null,
    width: kind === "image" ? 1280 : null,
    height: kind === "image" ? 720 : null,
    duration_ms: kind === "audio" ? 12_000 : null,
    ai_generated: ai,
    ai_model: ai ? "mock-image-v1" : null,
    ai_prompt_hash: ai ? "sha256:mock" : null,
    variants:
      kind === "image" && url
        ? [
            {
              name: "default",
              url,
              mime: "image/png",
              width: 1280,
              height: 720,
            },
          ]
        : [],
  };
}

function buildSteps(
  recipeIndex: number,
  count: number,
  opts: { withImages?: boolean; aiImage?: boolean; withTimer?: boolean; withCue?: boolean } = {},
): MockRecipeDetail["steps"] {
  return Array.from({ length: count }, (_, idx) => {
    const pos = idx + 1;
    const stepId = uid(recipeIndex * 100 + pos);
    const audioId = uid(recipeIndex * 100 + 50 + pos);
    const imgId = uid(recipeIndex * 100 + 80 + pos);
    return {
      id: stepId,
      position: pos,
      title: `Step ${pos}`,
      text: `Listen closely as step ${pos} develops aroma and texture in the pan.`,
      audio_media_id: audioId,
      audio_media: makeMedia(audioId, "audio"),
      audio_start_ms: 0,
      audio_end_ms: 12_000,
      timer_seconds: opts.withTimer && pos === 1 ? 180 : null,
      timer_label: opts.withTimer && pos === 1 ? "Simmer" : "",
      tip: pos === 1 ? "Keep heat medium so spices bloom cleanly." : "",
      is_passive: Boolean(opts.withTimer && pos === 1),
      heat: "medium",
      media: opts.withImages
        ? [
            {
              id: uid(recipeIndex * 1000 + pos),
              media_id: imgId,
              position: 1,
              show_at_ms: 0,
              hide_at_ms: null,
              source: opts.aiImage ? ("ai" as const) : ("creator" as const),
              alt_text: `Visual for step ${pos}`,
              approved: true,
              media: makeMedia(imgId, "image", Boolean(opts.aiImage), getStepImageUrl(idx)),
            },
          ]
        : [],
      cues:
        opts.withCue && pos === 1
          ? [
              {
                id: uid(recipeIndex * 5000 + pos),
                step_id: stepId,
                kind: "sound" as const,
                text: "Steady crisp sizzle around the edges",
                at_ms: 4000,
                sfx_id: null,
                recorded_media_id: null,
                source: "creator" as const,
                audio_mix: { gain_db: -2, duck_db: -6 },
                approved: true,
              },
            ]
          : [],
    };
  });
}

function makeRecipe(
  idx: number,
  cfg: {
    slug: string;
    shortId: string;
    title: string;
    summary: string;
    status?: MockRecipeDetail["status"];
    visibility?: MockRecipeDetail["visibility"];
    difficulty?: MockRecipeDetail["difficulty"];
    totalMin?: number;
    stepCount?: number;
    withImages?: boolean;
    aiCover?: boolean;
    withTimer?: boolean;
    withCue?: boolean;
    allergens?: string[];
    diets?: string[];
    cuisine?: { slug: string; name: string };
    versionNo?: number;
    ingredients?: Array<{ raw: string; qty: number | null; unit: string | null }>;
  },
): MockRecipeDetail {
  const id = uid(idx);
  const coverId = cfg.withImages === false ? null : uid(idx * 10 + 9);
  const ingInput = cfg.ingredients ?? [
    { raw: "500 g chicken", qty: 500, unit: "g" },
    { raw: "2 tbsp oil", qty: 2, unit: "tbsp" },
    { raw: "1 tsp salt", qty: 1, unit: "tsp" },
  ];
  return {
    id,
    short_id: cfg.shortId,
    slug: cfg.slug,
    title: cfg.title,
    summary: cfg.summary,
    status: cfg.status ?? "published",
    visibility: cfg.visibility ?? "public",
    vault_id: cfg.visibility === "family" ? uid(999) : null,
    heirloom:
      cfg.visibility === "family"
        ? { cook_name: "Dadi Jan", relation: "Grandmother", story: "Passed down in Lahore." }
        : null,
    nutrition: {
      per_serving: { kcal: 380, protein_g: 24, carbs_g: 28, fat_g: 18, fiber_g: 3 },
      approx: true,
    },
    difficulty: cfg.difficulty ?? "medium",
    servings_default: 4,
    active_min: Math.max(5, Math.round((cfg.totalMin ?? 30) * 0.6)),
    total_min: cfg.totalMin ?? 30,
    source: cfg.visibility === "family" ? "family" : "original",
    cuisine: cfg.cuisine
      ? { id: uid(900 + idx), slug: cfg.cuisine.slug, name: cfg.cuisine.name }
      : { id: uid(901), slug: "pakistani", name: "Pakistani" },
    tags: [{ id: uid(950 + idx), slug: "weeknight", name: "Weeknight" }],
    cover_media_id: coverId,
    cover_media: coverId
      ? makeMedia(coverId, "image", Boolean(cfg.aiCover), getRecipeCoverUrl({ slug: cfg.slug, id }))
      : null,
    allergens: cfg.allergens ?? [],
    auto_allergens: cfg.allergens ?? [],
    may_contain_allergens: [],
    diets: cfg.diets ?? ["halal"],
    has_allergen_warning: (cfg.allergens?.length ?? 0) > 0,
    allergen_warnings: cfg.allergens ?? [],
    creator: CREATOR,
    current_version_id: uid(800 + idx),
    version_no: cfg.versionNo ?? 1,
    has_unpublished_changes: false,
    published_at: (cfg.status ?? "published") === "published" ? NOW : null,
    created_at: NOW,
    updated_at: NOW,
    ingredients: ingInput.map((item, pos) => ({
      id: uid(idx * 50 + pos + 1),
      group_name: "Main",
      position: pos + 1,
      raw_text: item.raw,
      quantity: item.qty,
      unit_code: item.unit,
      canonical_id: null,
      canonical_name: null,
      note: "",
      optional: false,
    })),
    steps: buildSteps(idx, cfg.stepCount ?? 4, {
      withImages: cfg.withImages ?? true,
      aiImage: Boolean(cfg.aiCover),
      withTimer: Boolean(cfg.withTimer),
      withCue: Boolean(cfg.withCue),
    }),
  };
}

export const MOCK_RECIPES: MockRecipeDetail[] = [
  makeRecipe(1, {
    slug: "lahori-chicken-karahi",
    shortId: "k7m2p4q1",
    title: "Lahori Chicken Karahi",
    summary: "High-flame tomato, ginger and cracked coriander karahi cooked by sound.",
    difficulty: "medium",
    totalMin: 35,
    stepCount: 4,
    withTimer: true,
    withCue: true,
    diets: ["halal", "gluten-free"],
  }),
  makeRecipe(2, {
    slug: "masala-chai-single-step",
    shortId: "c2h4a6i8",
    title: "One-Pot Cardamom Masala Chai",
    summary: "Quick single-step crushed green cardamom black tea simmered with milk.",
    difficulty: "easy",
    totalMin: 8,
    stepCount: 1,
    allergens: ["dairy"],
    diets: ["halal", "vegetarian"],
  }),
  makeRecipe(3, {
    slug: "grand-20-step-biryani",
    shortId: "b20s7e9p",
    title: "Grand 20-Step Hyderabadi Biryani",
    summary: "Layered saffron basmati dum biryani walked through across 20 voice steps.",
    difficulty: "hard",
    totalMin: 95,
    stepCount: 20,
    withTimer: true,
    withCue: true,
    versionNo: 3,
    allergens: ["dairy"],
    cuisine: { slug: "indian", name: "Indian" },
  }),
  makeRecipe(4, {
    slug: "no-image-dal-tadka",
    shortId: "d4l7t1k2",
    title: "Smoky Chana Dal Tadka",
    summary: "Audio-only heirloom lentil comfort bowl finished with hot cumin garlic oil.",
    difficulty: "easy",
    totalMin: 25,
    stepCount: 3,
    withImages: false,
    withCue: true,
    diets: ["halal", "vegan", "gluten-free"],
  }),
  makeRecipe(5, {
    slug: "ai-illustrated-butter-chicken",
    shortId: "b5c8m9p2",
    title: "Velvet Butter Chicken",
    summary: "Silky charred-tomato curry with AI step photography clearly labeled.",
    difficulty: "medium",
    totalMin: 40,
    stepCount: 4,
    aiCover: true,
    allergens: ["dairy", "peanut"],
    cuisine: { slug: "indian", name: "Indian" },
  }),
  makeRecipe(6, {
    slug: "desi-sooji-halwa",
    shortId: "h6l8w2a1",
    title: "Sunday Sooji Halwa",
    summary: "Traditional katori and handful measurements with calibrated gram conversions.",
    difficulty: "easy",
    totalMin: 20,
    stepCount: 3,
    withTimer: true,
    allergens: ["dairy", "tree_nut"],
    ingredients: [
      { raw: "1 katori fine semolina", qty: 1, unit: "katori" },
      { raw: "1 handful golden raisins", qty: 1, unit: "handful" },
      { raw: "1 pinch saffron", qty: 1, unit: "pinch" },
    ],
    cuisine: { slug: "desserts", name: "Desserts" },
  }),
  makeRecipe(7, {
    slug: "moong-masoor-khichdi",
    shortId: "k7h3c9d4",
    title: "Soothing Moong Dal Khichdi",
    summary: "Soft spiced rice and yellow lentils built for easy scaling.",
    difficulty: "easy",
    totalMin: 25,
    stepCount: 3,
    diets: ["halal", "vegan", "gluten-free"],
  }),
  makeRecipe(8, {
    slug: "unlisted-seekh-kabab",
    shortId: "u8s2k4b1",
    title: "Unlisted Smokehouse Seekh Kabab",
    summary: "Shareable unlisted link recipe.",
    visibility: "unlisted",
    difficulty: "medium",
    totalMin: 30,
    stepCount: 4,
    cuisine: { slug: "bbq", name: "BBQ" },
  }),
  makeRecipe(9, {
    slug: "private-draft-haleem",
    shortId: "p9d7h2l3",
    title: "Private Slow-Cooked Haleem Draft",
    summary: "Creator work-in-progress draft.",
    status: "draft",
    visibility: "private",
    difficulty: "hard",
    totalMin: 120,
    stepCount: 5,
  }),
  makeRecipe(10, {
    slug: "family-heirloom-nihari",
    shortId: "f10n4h9r",
    title: "Dadi Jan's Overnight Nihari",
    summary: "Family vault heirloom voice recording.",
    visibility: "family",
    difficulty: "hard",
    totalMin: 180,
    stepCount: 6,
  }),
  makeRecipe(11, {
    slug: "removed-archive-recipe",
    shortId: "r11a2v8c",
    title: "Removed Archive Recipe",
    summary: "Removed by moderation.",
    status: "removed",
    visibility: "public",
    stepCount: 2,
  }),
  makeRecipe(12, {
    slug: "kesar-mango-lassi",
    shortId: "l12m6n3g",
    title: "Kesar Mango Lassi",
    summary: "Chilled blended yogurt drink with Alphonso mango and saffron.",
    difficulty: "easy",
    totalMin: 5,
    stepCount: 2,
    allergens: ["dairy"],
    diets: ["halal", "vegetarian", "gluten-free"],
    cuisine: { slug: "breakfast", name: "Breakfast" },
  }),
];

export function toRecipeSummary(r: MockRecipeDetail): MockRecipeSummary {
  const { ingredients: _ing, steps: _steps, ...summary } = r;
  void _ing;
  void _steps;
  return summary;
}
