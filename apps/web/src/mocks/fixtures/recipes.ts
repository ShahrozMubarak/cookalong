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
      : { id: uid(901), slug: "italian", name: "Italian" },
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
    slug: "truffle-tagliatelle",
    shortId: "k7m2p4q1",
    title: "Truffle Mushroom Tagliatelle",
    summary: "Silky fresh pasta ribbons finished with shaved black truffle and pasta water emulsion.",
    difficulty: "medium",
    totalMin: 25,
    stepCount: 4,
    withTimer: true,
    withCue: true,
    allergens: ["gluten", "dairy"],
    diets: ["vegetarian"],
    cuisine: { slug: "italian", name: "Italian" },
  }),
  makeRecipe(2, {
    slug: "saffron-risotto",
    shortId: "c2h4a6i8",
    title: "Saffron Risotto Milanese",
    summary: "Warm golden Carnaroli rice stirred by sound until glossy with steeped saffron broth.",
    difficulty: "medium",
    totalMin: 35,
    stepCount: 4,
    withTimer: true,
    withCue: true,
    allergens: ["dairy"],
    diets: ["gluten-free", "vegetarian"],
    cuisine: { slug: "italian", name: "Italian" },
  }),
  makeRecipe(3, {
    slug: "miso-glazed-salmon",
    shortId: "b20s7e9p",
    title: "Miso-Glazed Seared Salmon",
    summary: "Crisp-skinned seared salmon glazed in sweet white miso with charred broccolini.",
    difficulty: "easy",
    totalMin: 20,
    stepCount: 3,
    withTimer: true,
    withCue: true,
    allergens: ["soy", "sesame"],
    diets: ["gluten-free"],
    cuisine: { slug: "japanese", name: "Japanese" },
  }),
  makeRecipe(4, {
    slug: "herb-roast-chicken",
    shortId: "d4l7t1k2",
    title: "French Lemon Herb Chicken",
    summary: "Pan-roasted chicken supreme basted with browned butter, shallots, and charred lemon.",
    difficulty: "medium",
    totalMin: 45,
    stepCount: 4,
    withTimer: true,
    withCue: true,
    diets: ["gluten-free"],
    cuisine: { slug: "french", name: "French" },
  }),
  makeRecipe(5, {
    slug: "matcha-tiramisu",
    shortId: "b5c8m9p2",
    title: "Matcha Mascarpone Tiramisu",
    summary: "Whipped mascarpone layers over espresso-brushed sponge dusted with ceremonial matcha.",
    difficulty: "easy",
    totalMin: 15,
    stepCount: 3,
    allergens: ["dairy", "gluten"],
    diets: ["vegetarian"],
    cuisine: { slug: "desserts", name: "Desserts" },
  }),
  makeRecipe(8, {
    slug: "unlisted-seekh-kabab",
    shortId: "u8s2k4b1",
    title: "Unlisted Smokehouse Skewers",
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
    title: "Private Slow-Simmered Stock Draft",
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
    title: "Nonna's Sunday Ragù",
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
];

export function toRecipeSummary(r: MockRecipeDetail): MockRecipeSummary {
  const { ingredients: _ing, steps: _steps, ...summary } = r;
  void _ing;
  void _steps;
  return summary;
}
