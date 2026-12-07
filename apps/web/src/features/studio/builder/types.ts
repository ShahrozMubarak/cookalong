export type BuilderTab =
  | "details"
  | "ingredients"
  | "steps"
  | "media"
  | "cues"
  | "ai"
  | "preview"
  | "publish";

export interface BuilderIngredient {
  id: string;
  group_name: string;
  position: number;
  raw_text: string;
  quantity: number | null;
  unit_code: string | null;
  note: string;
  optional: boolean;
}

export interface BuilderStepMedia {
  id: string;
  media_id: string;
  position: number;
  show_at_ms: number;
  hide_at_ms: number | null;
  source: "creator" | "ai";
  alt_text: string;
  approved: boolean;
  media?: {
    id: string;
    kind: string;
    mime: string;
    ai_generated?: boolean;
    variants?: Array<Record<string, unknown>>;
  } | null;
}

export interface BuilderStepCue {
  id: string;
  step_id: string;
  kind: "sound" | "sight" | "smell" | "texture";
  text: string;
  at_ms: number | null;
  sfx_id: string | null;
  recorded_media_id: string | null;
  source: "creator" | "ai";
  approved: boolean;
}

export interface BuilderStep {
  id: string;
  position: number;
  title: string;
  text: string;
  audio_media_id: string | null;
  timer_seconds: number | null;
  timer_label: string;
  tip: string;
  is_passive: boolean;
  heat: "low" | "medium-low" | "medium" | "medium-high" | "high" | null;
  media: BuilderStepMedia[];
  cues: BuilderStepCue[];
}

export interface BuilderRecipe {
  id: string;
  short_id: string;
  slug: string;
  title: string;
  summary: string;
  status: "draft" | "processing" | "review" | "published" | "removed";
  visibility: "public" | "unlisted" | "private" | "family";
  difficulty: "easy" | "medium" | "hard";
  servings_default: number;
  active_min: number;
  total_min: number;
  source: "original" | "family" | "adapted";
  cuisine: { id: string; slug: string; name: string } | null;
  tags: Array<{ id: string; slug: string; name: string }>;
  cover_media_id: string | null;
  allergens: string[];
  auto_allergens: string[];
  may_contain_allergens: string[];
  allergen_warnings: string[];
  version_no: number | null;
  has_unpublished_changes: boolean;
  vault_id?: string | null;
  heirloom?: {
    cook_name?: string;
    relation?: string;
    story?: string;
    handwritten_photo_media_id?: string | null;
  } | null;
  ingredients: BuilderIngredient[];
  steps: BuilderStep[];
  updated_at?: string;
}

export const ALLERGEN_PREVIEW_RULES: Array<[string, RegExp]> = [
  ["peanut", /\bpeanuts?\b|\bpeanut butter\b/i],
  ["dairy", /\bmilk\b|\bcream\b|\bbutter\b|\bghee\b|\byogurt\b|\bpaneer\b|\bcheese\b/i],
  ["gluten", /\bwheat\b|\bflour\b|\bmaida\b|\bnaan\b|\bbread\b|\bsoy sauce\b/i],
  ["egg", /\beggs?\b|\bmayo\b/i],
  ["soy", /\bsoy\b|\btofu\b|\bedamame\b/i],
  ["sesame", /\bsesame\b|\btahini\b/i],
  ["tree_nut", /\balmonds?\b|\bcashews?\b|\bpistachios?\b|\bwalnuts?\b/i],
];

export function detectAllergensLocally(
  ingredients: BuilderIngredient[],
  mayContain: string[],
): string[] {
  const found = new Set<string>(mayContain);
  for (const ing of ingredients) {
    for (const [name, re] of ALLERGEN_PREVIEW_RULES) {
      if (re.test(ing.raw_text)) found.add(name);
    }
  }
  return [...found];
}
