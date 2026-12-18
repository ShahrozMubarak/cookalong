import { delay, http, HttpResponse } from "msw";
import { DEFAULT_FEATURE_FLAGS } from "@cookalong/config";
import { MOCK_RECIPES, type MockRecipeDetail, toRecipeSummary } from "./fixtures/recipes";
import { MOCK_USERS, type MockUserProfile } from "./fixtures/users";

let activeMockScenario: "normal" | "slow" | "offline" | "errors" | "quota" = "normal";

export function setMockScenario(mode: typeof activeMockScenario) {
  activeMockScenario = mode;
}

interface MockSessionItem {
  id: string;
  device_label: string;
  user_agent: string;
  expires_at: string;
  created_at: string;
  current: boolean;
}

let mockCurrentUser: MockUserProfile | null = null;
const mockUsersByEmail = new Map<string, MockUserProfile & { password: string }>([
  ["viewer@cookalong.test", { ...MOCK_USERS.viewer, password: "Password123!" }],
  ["creator@cookalong.test", { ...MOCK_USERS.creator, password: "Password123!" }],
  ["mod@cookalong.test", { ...MOCK_USERS.moderator, password: "Password123!" }],
  ["admin@cookalong.test", { ...MOCK_USERS.admin, password: "Password123!" }],
  ["suspended@cookalong.test", { ...MOCK_USERS.suspended, password: "Password123!" }],
  ["unverified@cookalong.test", { ...MOCK_USERS.unverified, password: "Password123!" }],
]);
const failedAttemptsByEmail = new Map<string, number>();
let mockSessions: MockSessionItem[] = [
  {
    id: "30000000-0000-4000-8000-000000000001",
    device_label: "This browser (Chrome on macOS)",
    user_agent: "Mozilla/5.0",
    expires_at: "2027-01-07T00:00:00.000Z",
    created_at: "2026-12-07T10:00:00.000Z",
    current: true,
  },
  {
    id: "30000000-0000-4000-8000-000000000002",
    device_label: "Kitchen iPhone Safari",
    user_agent: "Mozilla/5.0 (iPhone)",
    expires_at: "2027-01-05T00:00:00.000Z",
    created_at: "2026-12-05T08:00:00.000Z",
    current: false,
  },
];
const savedRecipeIds = new Set<string>([MOCK_RECIPES[1]!.id, MOCK_RECIPES[3]!.id]);
const likedRecipeIds = new Set<string>();
const followedUserIds = new Set<string>();
let mockAvoidAllergens: string[] = ["peanut"];
let mockForceMutationError = false;
let mockOpenCookingSessions: Array<{
  session_id: string;
  recipe_id: string;
  current_step: number;
  servings: number;
}> = [];
interface MockStepCommentReply {
  id: string;
  body: string;
  is_creator_answer?: boolean;
  author: {
    id?: string;
    display_name: string;
    handle: string;
    role?: "viewer" | "creator" | "moderator" | "admin";
  };
  created_at?: string;
}

interface MockStepCommentRecord {
  id: string;
  recipe_id: string;
  step_id: string | null;
  parent_id: string | null;
  kind: "comment" | "question" | "answer" | "tip";
  body: string;
  status: "visible";
  pinned: boolean;
  pinned_at: string | null;
  helpful_count: number;
  reply_count: number;
  viewer_voted_helpful: boolean;
  score: number;
  is_creator_answer: boolean;
  has_creator_answer: boolean;
  has_pinned_answer: boolean;
  author: {
    id: string;
    handle: string;
    display_name: string;
    role: "viewer" | "creator" | "moderator" | "admin";
    trust_level: number;
  };
  created_at: string;
  updated_at: string;
  replies: MockStepCommentReply[];
}
let mockCustomComments: MockStepCommentRecord[] = [];
const mockDeletedCommentIds = new Set<string>();
const mockCommentEdits = new Map<string, string>();
const mockCommentVotes = new Map<string, { voted: boolean; delta: number }>();
const mockCommentPins = new Map<string, boolean>();
const mockExtraReplies = new Map<string, MockStepCommentReply[]>();

interface MockNotificationRecord {
  id: string;
  kind: string;
  title: string;
  body: string;
  link: string | null;
  actor_id: string | null;
  recipe_id: string | null;
  data: Record<string, unknown>;
  read_at: string | null;
  created_at: string;
}

function createInitialNotifications(): MockNotificationRecord[] {
  return [
    {
      id: "70000000-0000-4000-8000-000000000001",
      kind: "answer",
      title: "Chef Zainab replied to your step question",
      body: "Simmer uncovered for the last 5 minutes.",
      link: "/r/lahori-chicken-karahi",
      actor_id: MOCK_USERS.creator.id,
      recipe_id: MOCK_RECIPES[0]?.id ?? null,
      data: {},
      read_at: null,
      created_at: "2026-12-07T18:00:00.000Z",
    },
    {
      id: "70000000-0000-4000-8000-000000000002",
      kind: "recipe_update",
      title: "Lahori Chicken Karahi updated to v2",
      body: "Added fresh ginger garnish note and refined simmer cue.",
      link: "/r/lahori-chicken-karahi",
      actor_id: MOCK_USERS.creator.id,
      recipe_id: MOCK_RECIPES[0]?.id ?? null,
      data: {},
      read_at: null,
      created_at: "2026-12-07T16:00:00.000Z",
    },
  ];
}

let mockNotifications: MockNotificationRecord[] = createInitialNotifications();
let mockNotificationPrefs = {
  in_app: true,
  email: true,
  push: false,
  weekly_digest: true,
  answers: true,
  replies: true,
  recipe_updates: true,
  followers: false,
};
let mockPushSubscriptions: Array<{
  id: string;
  endpoint: string;
  device_label: string;
  created_at: string;
}> = [];
interface MockCookedPostRecord {
  id: string;
  recipe_id: string;
  version_id: string | null;
  rating: number;
  note: string;
  tweaks: string[];
  photo_media_id: string | null;
  verified_cook: boolean;
  author: { id: string; handle: string; display_name: string };
  created_at: string;
}
let mockCustomCookedPosts: MockCookedPostRecord[] = [];
const STEP_SAMPLE_WAV_SHA256 =
  "6ed709be54017653c6b25f203b641da044248498d3a909113aa0fa10a99a4648";
const STEP_SAMPLE_WAV_BYTES = 80044;
let mockOfflineCorruptOnce = false;
const mockLatestVersionOverrides = new Map<string, { versionNo: number; changelog: string }>();
let mockOfflineDownloads: Array<{
  id: string;
  recipe_id: string;
  version_id: string;
  tier: "lite" | "standard";
  device_id: string;
  downloaded_at: string;
}> = [];
interface MockCookbookRecord {
  id: string;
  owner_id: string;
  title: string;
  slug: string;
  description: string;
  visibility: "private" | "public" | "family";
  is_default_saved: boolean;
  recipes_count: number;
  recipeIds: string[];
  created_at: string;
  updated_at: string;
}

function createInitialCookbooks(): MockCookbookRecord[] {
  return [
    {
      id: "50000000-0000-4000-8000-000000000001",
      owner_id: MOCK_USERS.viewer.id,
      title: "Weeknight Favorites",
      slug: "weeknight-favorites",
      description: "Quick audio recipes for busy evenings.",
      visibility: "private",
      is_default_saved: false,
      recipes_count: 1,
      recipeIds: [MOCK_RECIPES[0]!.id],
      created_at: "2026-12-01T10:00:00.000Z",
      updated_at: "2026-12-06T10:00:00.000Z",
    },
    {
      id: "50000000-0000-4000-8000-000000000002",
      owner_id: MOCK_USERS.creator.id,
      title: "Weeknight Karahi & Comfort",
      slug: "weeknight-karahi-comfort",
      description: "Signature audio recipes from Chef Zainab Kitchen.",
      visibility: "public",
      is_default_saved: false,
      recipes_count: 2,
      recipeIds: [MOCK_RECIPES[0]!.id, MOCK_RECIPES[1]!.id],
      created_at: "2026-12-02T10:00:00.000Z",
      updated_at: "2026-12-06T10:00:00.000Z",
    },
  ];
}

let mockSavedSearches: Array<{
  id: string;
  label: string;
  query_string: string;
  created_at: string;
}> = [];
let mockPantryStaples: string[] = ["salt", "water", "oil", "sugar", "pepper"];
let mockExtendedPrefs = {
  units: "metric" as "metric" | "us" | "desi",
  diets: [] as string[],
  spice_level: "medium" as "mild" | "medium" | "hot",
  default_playback_speed: 1,
  auto_advance: true,
  voice_control_default: false,
};
let mockProfileMeta = {
  bio: "Cooking along by voice every evening.",
  country: "PK",
  avatar_media_id: null as string | null,
};
let mockExportJob: {
  export_id: string;
  status: "queued" | "ready";
  polls: number;
  download_url: string;
} | null = null;

interface MockShoppingListItem {
  id: string;
  list_id: string;
  canonical_id: string | null;
  name: string;
  category?: string;
  quantity: number | null;
  unit_code: string | null;
  checked: boolean;
  source_recipe_id: string | null;
}

interface MockShoppingList {
  id: string;
  user_id: string;
  title: string;
  items: MockShoppingListItem[];
  created_at: string;
  updated_at: string;
}

function createInitialShoppingLists(): MockShoppingList[] {
  return [
    {
      id: "60000000-0000-4000-8000-000000000001",
      user_id: MOCK_USERS.viewer.id,
      title: "Weekly Groceries",
      items: [
        {
          id: "61000000-0000-4000-8000-000000000001",
          list_id: "60000000-0000-4000-8000-000000000001",
          canonical_id: null,
          name: "Tomato",
          category: "Produce",
          quantity: 2,
          unit_code: "whole",
          checked: false,
          source_recipe_id: MOCK_RECIPES[0]!.id,
        },
        {
          id: "61000000-0000-4000-8000-000000000002",
          list_id: "60000000-0000-4000-8000-000000000001",
          canonical_id: null,
          name: "tomato",
          category: "Produce",
          quantity: 3,
          unit_code: "whole",
          checked: false,
          source_recipe_id: MOCK_RECIPES[2]?.id ?? MOCK_RECIPES[0]!.id,
        },
        {
          id: "61000000-0000-4000-8000-000000000003",
          list_id: "60000000-0000-4000-8000-000000000001",
          canonical_id: null,
          name: "Chicken",
          category: "Protein",
          quantity: 500,
          unit_code: "g",
          checked: true,
          source_recipe_id: MOCK_RECIPES[0]!.id,
        },
      ],
      created_at: "2026-12-05T10:00:00.000Z",
      updated_at: "2026-12-06T10:00:00.000Z",
    },
  ];
}

function createInitialRecipesStore(): MockRecipeDetail[] {
  const cloned = structuredClone(MOCK_RECIPES);
  const firstDraft = cloned[1]
    ? {
        ...structuredClone(cloned[1]),
        id: "20000000-0000-4000-8000-000000000098",
        short_id: "drft0098",
        slug: "smoked-butter-dal-draft",
        title: "Smoked Butter Dal (Draft)",
        summary: "Draft walkthrough waiting for final step review.",
        status: "draft" as const,
        visibility: "private" as const,
        published_at: null,
      }
    : null;
  return firstDraft ? [...cloned, firstDraft] : cloned;
}

interface MockVersionEntry {
  id: string;
  recipe_id: string;
  version_no: number;
  changelog: string;
  created_by: string;
  created_at: string;
  snapshot: MockRecipeDetail;
}

const ALLERGEN_RULES: Array<[string, RegExp]> = [
  ["peanut", /\bpeanuts?\b|\bpeanut butter\b/i],
  ["dairy", /\bmilk\b|\bcream\b|\bbutter\b|\bghee\b|\byogurt\b|\bpaneer\b|\bcheese\b/i],
  ["gluten", /\bwheat\b|\bflour\b|\bmaida\b|\bnaan\b|\bbread\b|\bsoy sauce\b/i],
  ["egg", /\beggs?\b|\bmayo\b/i],
  ["soy", /\bsoy\b|\btofu\b|\bedamame\b/i],
  ["sesame", /\bsesame\b|\btahini\b/i],
  ["tree_nut", /\balmonds?\b|\bcashews?\b|\bpistachios?\b|\bwalnuts?\b/i],
];

function computeAutoAllergens(
  ingredients: Array<{ raw_text: string }>,
  mayContain: string[],
): { auto: string[]; combined: string[] } {
  const auto = new Set<string>();
  for (const ing of ingredients) {
    for (const [allergen, pattern] of ALLERGEN_RULES) {
      if (pattern.test(ing.raw_text)) {
        auto.add(allergen);
      }
    }
  }
  const combined = new Set<string>([...auto, ...mayContain]);
  return { auto: [...auto], combined: [...combined] };
}

function createInitialVersionsMap(recipes: MockRecipeDetail[]): Map<string, MockVersionEntry[]> {
  const map = new Map<string, MockVersionEntry[]>();
  for (const r of recipes) {
    if (r.status === "published" && (r.version_no ?? 0) >= 1) {
      const maxV = r.version_no ?? 1;
      const entries: MockVersionEntry[] = Array.from({ length: maxV }, (_, idx) => {
        const v = maxV - idx;
        return {
          id: `80000000-0000-4000-8000-${String(v).padStart(12, "0")}`,
          recipe_id: r.id,
          version_no: v,
          changelog:
            v === 1
              ? "Initial voice-guided recipe published."
              : `Updated simmer timer and clarified spice bloom cue in v${v}.`,
          created_by: MOCK_USERS.creator.id,
          created_at: `2026-12-0${Math.min(7, v + 1)}T10:00:00.000Z`,
          snapshot: structuredClone(r),
        };
      });
      map.set(r.id, entries);
    }
  }
  return map;
}

interface MockMediaRecord {
  id: string;
  kind: "audio" | "image" | "video" | "sfx";
  status: "pending" | "uploaded" | "processing" | "ready" | "failed" | "rejected";
  mime: string;
  bytes: number;
  sha256: string;
  duration_ms: number | null;
  width: number | null;
  height: number | null;
  blurhash: string | null;
  peaks: number[] | null;
  loudness_lufs: number | null;
  true_peak_db: number | null;
  noise_score: number | null;
  silence_ratio: number | null;
  audio_fp: string | null;
  variants: Array<{ role: string; key: string; bytes: number; mime: string; url?: string }>;
  quality_report: { warnings: string[]; denoised?: boolean } | null;
}

const DEFAULT_PEAKS = Array.from({ length: 48 }, (_, i) =>
  Number((0.25 + 0.65 * Math.abs(Math.sin(i * 0.45))).toFixed(2)),
);

function createInitialMediaLibrary(recipes: MockRecipeDetail[]): Map<string, MockMediaRecord> {
  const map = new Map<string, MockMediaRecord>();
  for (const r of recipes) {
    for (const s of r.steps) {
      if (s.audio_media_id) {
        map.set(s.audio_media_id, {
          id: s.audio_media_id,
          kind: "audio",
          status: "ready",
          mime: "audio/wav",
          bytes: 48_000,
          sha256: `sha256-${s.audio_media_id}`,
          duration_ms: s.audio_end_ms ?? 12_000,
          width: null,
          height: null,
          blurhash: null,
          peaks: DEFAULT_PEAKS,
          loudness_lufs: s.position === 1 ? -24.5 : -16.2,
          true_peak_db: -1.4,
          noise_score: s.position === 1 ? 0.64 : 0.18,
          silence_ratio: 0.14,
          audio_fp: "fp-demo",
          variants: [
            {
              role: "audio_aac",
              key: "fixtures/step-sample.wav",
              bytes: 48_000,
              mime: "audio/wav",
              url: "/fixtures/step-sample.wav",
            },
          ],
          quality_report: {
            warnings:
              s.position === 1
                ? ["Background noise detected — apply Denoise or re-record closer to mic."]
                : [],
          },
        });
      }
    }
  }
  return map;
}

type AiStageKind =
  | "build"
  | "audio_analyze"
  | "transcribe"
  | "structure"
  | "align_split"
  | "plan_visuals"
  | "gen_images"
  | "suggest_sfx"
  | "enrich_metadata";

type AiJobStatus = "queued" | "running" | "paused_budget" | "succeeded" | "failed" | "cancelled";

interface MockAiJobChild {
  id: string;
  recipe_id: string;
  owner_id: string;
  kind: AiStageKind;
  status: AiJobStatus;
  progress: number;
  parent_job_id: string;
  input: Record<string, unknown>;
  output: Record<string, unknown> | null;
  error: { code?: string; message: string; attempt?: number } | null;
  attempts: number;
  cost_micro_usd: number;
  credits_charged: number;
  provider: string;
  model: string;
  cache_key: string | null;
  started_at: string | null;
  finished_at: string | null;
  created_at: string;
  updated_at: string;
}

interface MockAiJobRecord {
  id: string;
  recipe_id: string;
  owner_id: string;
  kind: AiStageKind;
  status: AiJobStatus;
  progress: number;
  parent_job_id: string | null;
  input: Record<string, unknown>;
  output: Record<string, unknown> | null;
  error: { code?: string; message: string; attempt?: number } | null;
  attempts: number;
  cost_micro_usd: number;
  credits_charged: number;
  provider: string;
  model: string;
  cache_key: string | null;
  started_at: string | null;
  finished_at: string | null;
  created_at: string;
  updated_at: string;
  children: MockAiJobChild[];
  pollCount: number;
  simulatePartialFail: boolean;
}

interface MockAiLedgerEntry {
  id: string;
  job_id: string | null;
  credits: number;
  cost_micro_usd: number;
  reason: string;
  created_at: string;
}

const DEFAULT_AI_STAGES: AiStageKind[] = [
  "audio_analyze",
  "transcribe",
  "structure",
  "align_split",
  "plan_visuals",
  "gen_images",
  "suggest_sfx",
  "enrich_metadata",
];

function createInitialAiLedger(): MockAiLedgerEntry[] {
  return [
    {
      id: "89000000-0000-4000-8000-000000000001",
      job_id: "90000000-0000-4000-8000-000000000001",
      credits: -8,
      cost_micro_usd: 18000,
      reason: "Magic Mode build — Lahori Chicken Karahi",
      created_at: "2026-12-06T14:00:00.000Z",
    },
    {
      id: "89000000-0000-4000-8000-000000000002",
      job_id: null,
      credits: 100,
      cost_micro_usd: 0,
      reason: "Monthly creator allowance",
      created_at: "2026-12-01T00:00:00.000Z",
    },
  ];
}

let mockRecipesStore: MockRecipeDetail[] = createInitialRecipesStore();
let mockRecipeVersionHistory: Map<string, MockVersionEntry[]> =
  createInitialVersionsMap(mockRecipesStore);
let mockMediaLibrary: Map<string, MockMediaRecord> =
  createInitialMediaLibrary(mockRecipesStore);
interface MockStudioInboxItem {
  id: string;
  kind: "unanswered_question" | "step_friction" | "cooked_feedback" | "cook_milestone";
  priority: "high" | "medium" | "low";
  score: number;
  recipe_id: string;
  recipe_slug: string;
  recipe_title: string;
  step_id: string | null;
  step_position: number | null;
  title: string;
  summary: string;
  action_hint: string;
  status: "unread" | "read" | "dismissed";
  created_at: string;
}

function createInitialStudioInbox(): MockStudioInboxItem[] {
  return [
    {
      id: "93000000-0000-4000-8000-000000000001",
      kind: "unanswered_question",
      priority: "high",
      score: 92,
      recipe_id: "20000000-0000-4000-8000-000000000001",
      recipe_slug: "lahori-chicken-karahi",
      recipe_title: "Lahori Chicken Karahi",
      step_id: "20000000-0000-4000-8000-000000000103",
      step_position: 3,
      title: "Viewer asked about butter substitute in Step 3",
      summary: "Can I use neutral oil instead of butter when blistering tomatoes?",
      action_hint: "Answer on recipe Q&A to help future cooks.",
      status: "unread",
      created_at: "2026-12-07T09:15:00.000Z",
    },
    {
      id: "93000000-0000-4000-8000-000000000002",
      kind: "step_friction",
      priority: "medium",
      score: 76,
      recipe_id: "20000000-0000-4000-8000-000000000001",
      recipe_slug: "lahori-chicken-karahi",
      recipe_title: "Lahori Chicken Karahi",
      step_id: "20000000-0000-4000-8000-000000000103",
      step_position: 3,
      title: "High replay & drop-off at Step 3",
      summary: "18% of cooks replayed or opened rescue tips on Step 3.",
      action_hint: "Clarify flame level or add a visual photo marker.",
      status: "unread",
      created_at: "2026-12-07T08:00:00.000Z",
    },
    {
      id: "93000000-0000-4000-8000-000000000003",
      kind: "cook_milestone",
      priority: "low",
      score: 40,
      recipe_id: "20000000-0000-4000-8000-000000000002",
      recipe_slug: "one-pot-cardamom-masala-chai",
      recipe_title: "One-Pot Cardamom Masala Chai",
      step_id: null,
      step_position: null,
      title: "100 completed cook-alongs reached",
      summary: "Listeners completed 100 sessions this week with 82% cook-through.",
      action_hint: "Celebrate in your next recipe note.",
      status: "read",
      created_at: "2026-12-06T16:30:00.000Z",
    },
  ];
}

let mockAiJobs: Map<string, MockAiJobRecord> = new Map();
let mockAiLedger: MockAiLedgerEntry[] = createInitialAiLedger();
let mockStudioInbox: MockStudioInboxItem[] = createInitialStudioInbox();
let mockCreatorProfile = {
  user_id: MOCK_USERS.creator.id,
  channel_name: "Chef Zainab Kitchen",
  banner_media_id: null as string | null,
  bio: "Audio-first South Asian and quick weeknight kitchen stories.",
  verified: true,
  tier: "free" as "free" | "pro",
  ai_credits_balance: 85,
  auto_approve_ai_images: false,
  followers_count: 1240,
};
let mockCalibrations: Array<{
  unit_code: "handful" | "fistful" | "pinch" | "dash" | "chai_spoon" | "katori" | "glass" | "mug";
  ingredient_category: string | null;
  grams: number;
  photo_media_id: string | null;
  is_default: boolean;
}> = [
  { unit_code: "katori", ingredient_category: null, grams: 150, photo_media_id: null, is_default: false },
  { unit_code: "handful", ingredient_category: null, grams: 35, photo_media_id: null, is_default: false },
  { unit_code: "pinch", ingredient_category: null, grams: 1, photo_media_id: null, is_default: false },
  { unit_code: "chai_spoon", ingredient_category: null, grams: 4, photo_media_id: null, is_default: false },
];

let mockCookbooks: MockCookbookRecord[] = createInitialCookbooks();
let mockShoppingLists: MockShoppingList[] = createInitialShoppingLists();

interface MockDawatTimelineEntry {
  at_offset_min: number;
  at_iso: string;
  finish_iso: string;
  recipe_id: string;
  recipe_title: string;
  step_id: string;
  step_position: number;
  step_title: string;
  audio_media_id: string | null;
  action: "start" | "wait" | "check";
  duration_sec: number;
  resources: {
    cooks: number;
    burners: number;
    ovens: number;
  };
}

interface MockDawatPlanRecord {
  id: string;
  title: string;
  serve_at: string;
  start_at: string;
  total_duration_min: number;
  feasible: boolean;
  warnings: Array<{ code: string; message: string }>;
  timeline: MockDawatTimelineEntry[];
  cooks: number;
  burners: number;
  ovens: number;
  dishes: Array<{ recipe_id: string; servings: number }>;
  created_at: string;
}

function buildDawatSchedule(input: {
  title?: string;
  serve_at: string;
  cooks?: number;
  burners?: number;
  ovens?: number;
  recipes: Array<{ recipe_id: string; servings?: number; serve_temp?: "hot" | "warm" | "cold" }>;
}) {
  const cooks = Math.max(1, Math.min(3, input.cooks ?? 1));
  const burners = Math.max(1, input.burners ?? 2);
  const ovens = Math.max(0, input.ovens ?? 1);
  const parsedServeMs = Date.parse(input.serve_at);
  const serveMs = Number.isFinite(parsedServeMs) ? parsedServeMs : Date.now() + 60 * 60_000;

  const timeline: MockDawatTimelineEntry[] = [];
  let maxSpanMin = 0;

  input.recipes.forEach((entry, dishIdx) => {
    const recipe = mockRecipesStore.find((r) => r.id === entry.recipe_id) ?? mockRecipesStore[0];
    if (!recipe) return;
    const dishSteps = recipe.steps.slice(0, 3);
    const baseOffset = 35 + dishIdx * 10;
    if (baseOffset > maxSpanMin) maxSpanMin = baseOffset;

    dishSteps.forEach((step, sIdx) => {
      const stepOffsetMin = Math.max(5, baseOffset - sIdx * 12);
      const atMs = serveMs - stepOffsetMin * 60_000;
      const durationSec = step.timer_seconds ?? (sIdx === 1 ? 600 : 300);
      const finishMs = atMs + durationSec * 1000;
      const action: "start" | "wait" | "check" =
        sIdx === 0 ? "start" : sIdx === 1 ? "wait" : "check";

      timeline.push({
        at_offset_min: -stepOffsetMin,
        at_iso: new Date(atMs).toISOString(),
        finish_iso: new Date(finishMs).toISOString(),
        recipe_id: recipe.id,
        recipe_title: recipe.title,
        step_id: step.id,
        step_position: step.position,
        step_title: step.title,
        audio_media_id: step.audio_media_id ?? null,
        action,
        duration_sec: durationSec,
        resources: {
          cooks: action === "wait" ? 0 : 1,
          burners: entry.serve_temp === "cold" ? 0 : 1,
          ovens: entry.serve_temp === "warm" && ovens > 0 ? 1 : 0,
        },
      });
    });
  });

  timeline.sort((a, b) => a.at_offset_min - b.at_offset_min || a.step_position - b.step_position);
  const totalDurationMin = Math.max(20, maxSpanMin);
  const startAtMs = serveMs - totalDurationMin * 60_000;
  const warnings: Array<{ code: string; message: string }> = [];

  if (input.recipes.length > burners) {
    warnings.push({
      code: "BURNER_BOTTLENECK",
      message: `${input.recipes.length} dishes share ${burners} burner(s); stagger simmering steps or increase burners.`,
    });
  }
  if (input.recipes.length > cooks * 2) {
    warnings.push({
      code: "COOK_OVERLOAD",
      message: `${cooks} cook(s) may be overloaded during final plating across ${input.recipes.length} dishes.`,
    });
  }
  const feasible = startAtMs >= Date.now() - 10 * 60_000 && !(input.recipes.length >= 3 && cooks === 1 && burners <= 2);
  if (!feasible) {
    warnings.push({
      code: "SUGGEST_EARLIER_START",
      message: "Start time is tight for the selected kitchen resources. Suggest moving serving time 25 minutes later or adding a cook.",
    });
  }

  return {
    serve_at: new Date(serveMs).toISOString(),
    start_at: new Date(startAtMs).toISOString(),
    total_duration_min: totalDurationMin,
    feasible,
    warnings,
    timeline,
  };
}

function createInitialDawatPlans(): MockDawatPlanRecord[] {
  const now = Date.now();
  // Set serve_at 43 minutes from now so maxStepOffset (T-45m) starts at now - 2m (feasible & in "Now")
  const serveIso = new Date(now + 43 * 60_000).toISOString();
  const r1 = MOCK_RECIPES[0]!;
  const r2 = MOCK_RECIPES[1]!;
  const schedule = buildDawatSchedule({
    title: "Sunday Family Dawat",
    serve_at: serveIso,
    cooks: 1,
    burners: 2,
    ovens: 1,
    recipes: [
      { recipe_id: r1.id, servings: 6, serve_temp: "hot" },
      { recipe_id: r2.id, servings: 6, serve_temp: "hot" },
    ],
  });
  return [
    {
      id: "d0000000-0000-4000-8000-000000000001",
      title: "Sunday Family Dawat",
      ...schedule,
      cooks: 1,
      burners: 2,
      ovens: 1,
      dishes: [
        { recipe_id: r1.id, servings: 6 },
        { recipe_id: r2.id, servings: 6 },
      ],
      created_at: new Date(now - 3600_000).toISOString(),
    },
  ];
}

let mockDawatPlans: MockDawatPlanRecord[] = createInitialDawatPlans();

type MockVaultRole = "owner" | "contributor" | "viewer";

interface MockVaultRecord {
  id: string;
  owner_id: string;
  name: string;
  created_at: string;
  updated_at: string;
  members: Array<{
    user_id: string;
    role: MockVaultRole;
    handle: string | null;
    display_name: string | null;
    joined_at: string;
  }>;
  pending_invites: Array<{
    id: string;
    email: string;
    role: MockVaultRole;
    expires_at: string;
  }>;
  recipe_ids: string[];
}

interface MockVaultInviteRecord {
  token: string;
  vault_id: string;
  vault_name: string;
  inviter_name: string;
  role: MockVaultRole;
  expires_at: string;
}

interface MockExportRecord {
  export_id: string;
  kind: "vault_book_pdf" | "user_data_zip";
  status: "queued" | "processing" | "ready" | "failed";
  bytes: number;
  download_url: string;
  signed_url: string;
  meta: Record<string, unknown>;
  created_at: string;
  poll_count: number;
  vault_name: string;
}

function createInitialVaults(): MockVaultRecord[] {
  const familySeedRecipe = MOCK_RECIPES.find((r) => r.visibility === "family") ?? MOCK_RECIPES[0]!;
  return [
    {
      id: "v0000000-0000-4000-8000-000000000001",
      owner_id: MOCK_USERS.creator.id,
      name: "Nani's Kitchen Archive",
      created_at: "2026-12-01T10:00:00.000Z",
      updated_at: "2026-12-06T12:00:00.000Z",
      members: [
        {
          user_id: MOCK_USERS.creator.id,
          role: "owner",
          handle: MOCK_USERS.creator.handle,
          display_name: MOCK_USERS.creator.display_name,
          joined_at: "2026-12-01T10:00:00.000Z",
        },
        {
          user_id: MOCK_USERS.viewer.id,
          role: "contributor",
          handle: MOCK_USERS.viewer.handle,
          display_name: MOCK_USERS.viewer.display_name,
          joined_at: "2026-12-02T11:00:00.000Z",
        },
        {
          user_id: MOCK_USERS.admin.id,
          role: "owner",
          handle: MOCK_USERS.admin.handle,
          display_name: MOCK_USERS.admin.display_name,
          joined_at: "2026-12-02T11:00:00.000Z",
        },
      ],
      pending_invites: [
        {
          id: "vi000000-0000-4000-8000-000000000001",
          email: "khala@cookalong.test",
          role: "viewer",
          expires_at: "2027-01-15T00:00:00.000Z",
        },
      ],
      recipe_ids: [familySeedRecipe.id],
    },
    {
      id: "v0000000-0000-4000-8000-000000000002",
      owner_id: MOCK_USERS.creator.id,
      name: "Khan Family Classics",
      created_at: "2026-12-03T10:00:00.000Z",
      updated_at: "2026-12-06T12:00:00.000Z",
      members: [
        {
          user_id: MOCK_USERS.creator.id,
          role: "owner",
          handle: MOCK_USERS.creator.handle,
          display_name: MOCK_USERS.creator.display_name,
          joined_at: "2026-12-03T10:00:00.000Z",
        },
      ],
      pending_invites: [],
      recipe_ids: [],
    },
    {
      // Private non-member vault used to verify strict 404 (never reveal existence)
      id: "v0000000-0000-4000-8000-000000000099",
      owner_id: "99999999-0000-4000-8000-000000000099",
      name: "Secret Third-Party Vault",
      created_at: "2026-12-04T10:00:00.000Z",
      updated_at: "2026-12-04T10:00:00.000Z",
      members: [
        {
          user_id: "99999999-0000-4000-8000-000000000099",
          role: "owner",
          handle: "secretowner",
          display_name: "Secret Owner",
          joined_at: "2026-12-04T10:00:00.000Z",
        },
      ],
      pending_invites: [],
      recipe_ids: [],
    },
  ];
}

function createInitialVaultInvites(): Map<string, MockVaultInviteRecord> {
  return new Map([
    [
      "demo-family-invite",
      {
        token: "demo-family-invite",
        vault_id: "v0000000-0000-4000-8000-000000000002",
        vault_name: "Khan Family Classics",
        inviter_name: MOCK_USERS.creator.display_name,
        role: "contributor",
        expires_at: "2027-02-01T00:00:00.000Z",
      },
    ],
  ]);
}

let mockVaults: MockVaultRecord[] = createInitialVaults();
let mockVaultInvites: Map<string, MockVaultInviteRecord> = createInitialVaultInvites();
let mockVaultExports: Map<string, MockExportRecord> = new Map();

function getVaultMemberRole(vault: MockVaultRecord, userId: string): MockVaultRole | null {
  return vault.members.find((m) => m.user_id === userId)?.role ?? null;
}

function toVaultSummary(vault: MockVaultRecord, role: MockVaultRole) {
  return {
    id: vault.id,
    owner_id: vault.owner_id,
    name: vault.name,
    member_role: role,
    created_at: vault.created_at,
    updated_at: vault.updated_at,
  };
}

interface MockModerationReportRecord {
  id: string;
  target_kind: "recipe" | "comment" | "cooked_post" | "media" | "user";
  target_id: string;
  reporter_id: string | null;
  source: "auto" | "user_report" | "copy_detection";
  reason: string;
  categories: string[];
  confidence_score: number;
  verdict: "pending" | "approved" | "held" | "removed" | "dismissed";
  resolution_note: string;
  resolved_by: string | null;
  resolved_at: string | null;
  created_at: string;
  updated_at: string;
}

interface MockCopyMatchRecord {
  id: string;
  recipe_id: string;
  matched_recipe_id: string;
  match_kind: "embedding" | "audio_fingerprint" | "image_phash" | "composite";
  similarity_score: number;
  details: Record<string, unknown>;
  status: "pending" | "approved" | "held" | "removed" | "dismissed";
  created_at: string;
}

interface MockUserStrikeRecord {
  id: string;
  user_id: string;
  report_id: string | null;
  issued_by: string;
  severity: number;
  points: number;
  reason: string;
  expires_at: string | null;
  created_at: string;
}

interface MockAdminFlagRecord {
  key: string;
  enabled: boolean;
  rollout_pct: number;
  payload: Record<string, unknown>;
  updated_at: string;
}

function createInitialModerationReports(): MockModerationReportRecord[] {
  return [
    {
      id: "mod00000-0000-4000-8000-000000000001",
      target_kind: "recipe",
      target_id: MOCK_RECIPES[0]!.id,
      reporter_id: null,
      source: "copy_detection",
      reason: "High composite similarity detected against existing recipe",
      categories: ["duplicate_content", "audio_fingerprint"],
      confidence_score: 0.91,
      verdict: "pending",
      resolution_note: "",
      resolved_by: null,
      resolved_at: null,
      created_at: "2026-12-07T09:15:00.000Z",
      updated_at: "2026-12-07T09:15:00.000Z",
    },
    {
      id: "mod00000-0000-4000-8000-000000000002",
      target_kind: "comment",
      target_id: "cmt00000-0000-4000-8000-000000000001",
      reporter_id: MOCK_USERS.viewer.id,
      source: "user_report",
      reason: "Suspicious off-site promo link in step comment",
      categories: ["spam"],
      confidence_score: 0.78,
      verdict: "held",
      resolution_note: "",
      resolved_by: null,
      resolved_at: null,
      created_at: "2026-12-07T11:30:00.000Z",
      updated_at: "2026-12-07T11:30:00.000Z",
    },
    {
      id: "mod00000-0000-4000-8000-000000000003",
      target_kind: "cooked_post",
      target_id: "cp000000-0000-4000-8000-000000000001",
      reporter_id: null,
      source: "auto",
      reason: "Unverified allergen claim flagged for human confirmation",
      categories: ["safety"],
      confidence_score: 0.54,
      verdict: "approved",
      resolution_note: "Reviewed safe.",
      resolved_by: MOCK_USERS.moderator.id,
      resolved_at: "2026-12-06T18:00:00.000Z",
      created_at: "2026-12-06T17:45:00.000Z",
      updated_at: "2026-12-06T18:00:00.000Z",
    },
  ];
}

function createInitialCopyMatches(): MockCopyMatchRecord[] {
  return [
    {
      id: "cm000000-0000-4000-8000-000000000001",
      recipe_id: MOCK_RECIPES[0]!.id,
      matched_recipe_id: MOCK_RECIPES[2]!.id,
      match_kind: "composite",
      similarity_score: 0.91,
      details: {
        submitted_excerpt: "Bloom cumin, cardamom, and Kashmiri chili in smoking ghee for 45 seconds.",
        matched_excerpt: "Bloom whole cumin, cardamom, and chili in hot ghee for 45 seconds before adding ginger.",
        audio_overlap_sec: 18,
        image_phash_distance: 4,
      },
      status: "pending",
      created_at: "2026-12-07T09:15:00.000Z",
    },
  ];
}

function createInitialAdminFlags(): MockAdminFlagRecord[] {
  const now = "2026-12-07T10:00:00.000Z";
  const entries: MockAdminFlagRecord[] = Object.entries(DEFAULT_FEATURE_FLAGS).map(([key, enabled]) => ({
    key,
    enabled: Boolean(enabled),
    rollout_pct: enabled ? 100 : 0,
    payload: key === "ai.images" ? { max_images_per_step: 2, kill_switch: true } : { kill_switch: true },
    updated_at: now,
  }));
  entries.push({
    key: "uploads.enabled",
    enabled: true,
    rollout_pct: 100,
    payload: { max_mb: 50, kill_switch: true },
    updated_at: now,
  });
  return entries;
}

let mockModerationReports: MockModerationReportRecord[] = createInitialModerationReports();
let mockCopyMatches: MockCopyMatchRecord[] = createInitialCopyMatches();
let mockUserStrikes: MockUserStrikeRecord[] = [
  {
    id: "str00000-0000-4000-8000-000000000001",
    user_id: MOCK_USERS.creator.id,
    report_id: null,
    issued_by: MOCK_USERS.moderator.id,
    severity: 1,
    points: 1,
    reason: "Prior attribution reminder",
    expires_at: "2027-03-01T00:00:00.000Z",
    created_at: "2026-11-20T12:00:00.000Z",
  },
];
let mockAdminFlags: MockAdminFlagRecord[] = createInitialAdminFlags();

export function setMockAvoidAllergens(allergens: string[]) {
  mockAvoidAllergens = allergens;
}

export function setMockForceMutationError(fail: boolean) {
  mockForceMutationError = fail;
}

export function setMockOpenCookingSessions(
  sessions: Array<{ session_id: string; recipe_id: string; current_step: number; servings: number }>,
) {
  mockOpenCookingSessions = sessions;
}

export function setMockOfflineCorruptOnce(corrupt: boolean) {
  mockOfflineCorruptOnce = corrupt;
}

export function setMockOfflineLatestVersion(
  recipeId: string,
  versionNo: number,
  changelog = "Adjusted step timings and added fresh garnish notes.",
) {
  mockLatestVersionOverrides.set(recipeId, { versionNo, changelog });
}

export function resetMockState() {
  activeMockScenario = "normal";
  setMockCurrentUser(null);
  failedAttemptsByEmail.clear();
  savedRecipeIds.clear();
  savedRecipeIds.add(MOCK_RECIPES[1]!.id);
  savedRecipeIds.add(MOCK_RECIPES[3]!.id);
  likedRecipeIds.clear();
  followedUserIds.clear();
  mockAvoidAllergens = ["peanut"];
  mockExtendedPrefs = {
    units: "metric",
    diets: [],
    spice_level: "medium",
    default_playback_speed: 1,
    auto_advance: true,
    voice_control_default: false,
  };
  mockProfileMeta = {
    bio: "Cooking along by voice every evening.",
    country: "PK",
    avatar_media_id: null,
  };
  mockExportJob = null;
  mockForceMutationError = false;
  mockOpenCookingSessions = [];
  mockCustomComments = [];
  mockDeletedCommentIds.clear();
  mockCommentEdits.clear();
  mockCommentVotes.clear();
  mockCommentPins.clear();
  mockExtraReplies.clear();
  mockNotifications = createInitialNotifications();
  mockNotificationPrefs = {
    in_app: true,
    email: true,
    push: false,
    weekly_digest: true,
    answers: true,
    replies: true,
    recipe_updates: true,
    followers: false,
  };
  mockPushSubscriptions = [];
  mockCustomCookedPosts = [];
  mockOfflineCorruptOnce = false;
  mockLatestVersionOverrides.clear();
  mockOfflineDownloads = [];
  mockRecipesStore = createInitialRecipesStore();
  mockRecipeVersionHistory = createInitialVersionsMap(mockRecipesStore);
  mockMediaLibrary = createInitialMediaLibrary(mockRecipesStore);
  mockAiJobs = new Map();
  mockAiLedger = createInitialAiLedger();
  mockStudioInbox = createInitialStudioInbox();
  mockCreatorProfile = {
    user_id: MOCK_USERS.creator.id,
    channel_name: "Chef Zainab Kitchen",
    banner_media_id: null,
    bio: "Audio-first South Asian and quick weeknight kitchen stories.",
    verified: true,
    tier: "free",
    ai_credits_balance: 85,
    auto_approve_ai_images: false,
    followers_count: 1240,
  };
  mockCalibrations = [
    { unit_code: "katori", ingredient_category: null, grams: 150, photo_media_id: null, is_default: false },
    { unit_code: "handful", ingredient_category: null, grams: 35, photo_media_id: null, is_default: false },
    { unit_code: "pinch", ingredient_category: null, grams: 1, photo_media_id: null, is_default: false },
    { unit_code: "chai_spoon", ingredient_category: null, grams: 4, photo_media_id: null, is_default: false },
  ];
  mockCookbooks = createInitialCookbooks();
  mockSavedSearches = [];
  mockPantryStaples = ["salt", "water", "oil", "sugar", "pepper"];
  mockShoppingLists = createInitialShoppingLists();
  mockDawatPlans = createInitialDawatPlans();
  mockVaults = createInitialVaults();
  mockVaultInvites = createInitialVaultInvites();
  mockVaultExports = new Map();
  mockModerationReports = createInitialModerationReports();
  mockCopyMatches = createInitialCopyMatches();
  mockUserStrikes = [
    {
      id: "str00000-0000-4000-8000-000000000001",
      user_id: MOCK_USERS.creator.id,
      report_id: null,
      issued_by: MOCK_USERS.moderator.id,
      severity: 1,
      points: 1,
      reason: "Prior attribution reminder",
      expires_at: "2027-03-01T00:00:00.000Z",
      created_at: "2026-11-20T12:00:00.000Z",
    },
  ];
  mockAdminFlags = createInitialAdminFlags();
  mockSessions = [
    {
      id: "30000000-0000-4000-8000-000000000001",
      device_label: "This browser (Chrome on macOS)",
      user_agent: "Mozilla/5.0",
      expires_at: "2027-01-07T00:00:00.000Z",
      created_at: "2026-12-07T10:00:00.000Z",
      current: true,
    },
    {
      id: "30000000-0000-4000-8000-000000000002",
      device_label: "Kitchen iPhone Safari",
      user_agent: "Mozilla/5.0 (iPhone)",
      expires_at: "2027-01-05T00:00:00.000Z",
      created_at: "2026-12-05T08:00:00.000Z",
      current: false,
    },
  ];
}

export function setMockCurrentUser(user: MockUserProfile | null) {
  mockCurrentUser = user;
  if (typeof document !== "undefined") {
    if (user) {
      document.cookie = `rv_session=mock-${user.role}; path=/; SameSite=Lax`;
    } else {
      document.cookie = "rv_session=; path=/; max-age=0";
    }
  }
}

function getAuthenticatedUser(request: Request, allowOpenTestingFallback = true): MockUserProfile | null {
  if (mockCurrentUser) return mockCurrentUser;
  const cookieHeader = request.headers.get("cookie") ?? "";
  const docCookie = typeof document !== "undefined" ? document.cookie : "";
  const combined = `${cookieHeader}; ${docCookie}`;
  if (combined.includes("rv_session=mock-creator")) return MOCK_USERS.creator;
  if (combined.includes("rv_session=mock-moderator")) return MOCK_USERS.moderator;
  if (combined.includes("rv_session=mock-admin")) return MOCK_USERS.admin;
  if (combined.includes("rv_session=")) return MOCK_USERS.viewer;
  const isVitest =
    typeof process !== "undefined" && process.env.NODE_ENV === "test";
  if (allowOpenTestingFallback && !isVitest) {
    return MOCK_USERS.creator;
  }
  return null;
}

function getScenarioMode(request: Request): typeof activeMockScenario {
  try {
    const reqUrl = new URL(request.url);
    const param = reqUrl.searchParams.get("mock");
    if (param === "slow" || param === "offline" || param === "errors" || param === "quota") {
      return param;
    }
  } catch {
    // ignore malformed URL
  }
  return activeMockScenario;
}

function problemJson(status: number, code: string, title: string, detail: string, retryAfter?: number) {
  return HttpResponse.json(
    {
      type: `https://cookalong.dev/errors/${code.toLowerCase()}`,
      title,
      status,
      code,
      detail,
      request_id: "mock-req-001",
    },
    {
      status,
      headers: retryAfter ? { "Retry-After": String(retryAfter) } : undefined,
    },
  );
}

const publicPublished = () =>
  mockRecipesStore.filter((r) => r.status === "published" && r.visibility === "public");

export const handlers = [
  http.get("*/v1/flags", () => {
    const flags: Record<string, boolean> = {};
    for (const f of mockAdminFlags) {
      flags[f.key] = f.enabled;
    }
    return HttpResponse.json({ flags });
  }),

  http.get("*/v1/ping", () =>
    HttpResponse.json({ ok: true, ai_mode: "mock", flags: DEFAULT_FEATURE_FLAGS }),
  ),

  http.post("*/v1/auth/register", async ({ request }) => {
    const body = (await request.json()) as { email: string; password: string; handle?: string; display_name?: string };
    const email = body.email.trim().toLowerCase();
    const user: MockUserProfile & { password: string } = {
      id: "10000000-0000-4000-8000-000000000099",
      email,
      email_verified: false,
      role: "viewer",
      status: "active",
      trust_level: 0,
      handle: body.handle?.trim() || email.split("@")[0] || "cook",
      display_name: body.display_name?.trim() || body.handle?.trim() || "New Cook",
      password: body.password,
    };
    mockUsersByEmail.set(email, user);
    return HttpResponse.json({ accepted: true }, { status: 202 });
  }),

  http.post("*/v1/auth/verify-email", async ({ request }) => {
    const body = (await request.json()) as { token: string };
    if (!body.token || body.token === "expired") {
      return problemJson(400, "TOKEN_INVALID", "Invalid token", "Verification link expired.");
    }
    const latest = [...mockUsersByEmail.values()].find((u) => !u.email_verified) ?? mockUsersByEmail.get("unverified@cookalong.test");
    if (latest) {
      latest.email_verified = true;
      latest.trust_level = 1;
      setMockCurrentUser(latest);
    }
    return HttpResponse.json({ verified: true });
  }),

  http.post("*/v1/auth/resend-verification", () =>
    HttpResponse.json({ sent: true }, { status: 202 }),
  ),

  http.post("*/v1/auth/login", async ({ request }) => {
    const body = (await request.json()) as { email: string; password: string };
    const email = body.email.trim().toLowerCase();
    const count = failedAttemptsByEmail.get(email) ?? 0;
    if (count >= 5) {
      return problemJson(429, "RATE_LIMITED", "Locked out", "Too many attempts.", 30);
    }
    const existing = mockUsersByEmail.get(email);
    if (!existing || existing.password !== body.password) {
      failedAttemptsByEmail.set(email, count + 1);
      // Deliberately identical message regardless of whether email exists
      return problemJson(401, "INVALID_CREDENTIALS", "Invalid credentials", "Invalid credentials.");
    }
    failedAttemptsByEmail.delete(email);
    const { password: _pw, ...safeUser } = existing;
    void _pw;
    setMockCurrentUser(safeUser);
    return HttpResponse.json({ user: safeUser });
  }),

  http.post("*/v1/auth/logout", () => {
    setMockCurrentUser(null);
    return HttpResponse.json({ ok: true });
  }),

  http.post("*/v1/auth/forgot", () =>
    HttpResponse.json({ accepted: true }, { status: 202 }),
  ),

  http.post("*/v1/auth/reset", async ({ request }) => {
    const body = (await request.json()) as { token: string; password: string };
    if (!body.token || body.token === "expired") {
      return problemJson(400, "TOKEN_EXPIRED", "Expired link", "Password reset link expired.");
    }
    return HttpResponse.json({ reset: true });
  }),

  http.get("*/v1/auth/google/start", () =>
    HttpResponse.json({ url: "/auth/google/callback?code=ok&state=mock-pkce" }),
  ),

  http.get("*/v1/auth/google/callback", ({ request }) => {
    const url = new URL(request.url);
    const code = url.searchParams.get("code") ?? "";
    if (code === "cancelled") {
      return problemJson(400, "OAUTH_CANCELLED", "Sign-in cancelled", "Cancelled by user.");
    }
    if (code === "conflict") {
      return problemJson(409, "CONFLICT", "Email conflict", "Account already exists with password.");
    }
    if (code === "unverified") {
      return problemJson(403, "FORBIDDEN", "Unverified Google email", "Google email not verified.");
    }
    setMockCurrentUser(MOCK_USERS.viewer);
    return HttpResponse.json({ user: MOCK_USERS.viewer });
  }),

  http.get("*/v1/me", ({ request }) => {
    const user = getAuthenticatedUser(request, false);
    if (!user) {
      return problemJson(401, "UNAUTHORIZED", "Authentication required", "Log in to continue.");
    }
    return HttpResponse.json({
      ...user,
      bio: mockProfileMeta.bio,
      country: mockProfileMeta.country,
      avatar_media_id: mockProfileMeta.avatar_media_id,
      prefs: {
        units: mockExtendedPrefs.units,
        diets: mockExtendedPrefs.diets,
        avoid_allergens: mockAvoidAllergens,
        spice_level: mockExtendedPrefs.spice_level,
        language: "en",
        pantry_staples: mockPantryStaples,
        default_playback_speed: mockExtendedPrefs.default_playback_speed,
        auto_advance: mockExtendedPrefs.auto_advance,
        voice_control_default: mockExtendedPrefs.voice_control_default,
      },
    });
  }),

  http.patch("*/v1/me", async ({ request }) => {
    const user = getAuthenticatedUser(request);
    if (!user) {
      return problemJson(401, "UNAUTHORIZED", "Authentication required", "Log in to continue.");
    }
    const body = (await request.json().catch(() => ({}))) as {
      handle?: string;
      display_name?: string;
      bio?: string;
      country?: string | null;
      avatar_media_id?: string | null;
      prefs?: {
        units?: "metric" | "us" | "desi";
        diets?: string[];
        avoid_allergens?: string[];
        spice_level?: "mild" | "medium" | "hot";
        language?: string;
        pantry_staples?: string[];
        default_playback_speed?: number;
        auto_advance?: boolean;
        voice_control_default?: boolean;
      };
    };
    if (body.handle && body.handle !== user.handle) {
      user.handle = body.handle;
    }
    if (body.display_name) {
      user.display_name = body.display_name;
    }
    if (body.bio !== undefined) mockProfileMeta.bio = body.bio;
    if (body.country !== undefined) mockProfileMeta.country = body.country ?? "";
    if (body.avatar_media_id !== undefined) mockProfileMeta.avatar_media_id = body.avatar_media_id;
    if (body.prefs?.avoid_allergens) {
      mockAvoidAllergens = [...body.prefs.avoid_allergens];
    }
    if (body.prefs?.pantry_staples) {
      mockPantryStaples = [...body.prefs.pantry_staples];
    }
    if (body.prefs?.units) mockExtendedPrefs.units = body.prefs.units;
    if (body.prefs?.diets) mockExtendedPrefs.diets = [...body.prefs.diets];
    if (body.prefs?.spice_level) mockExtendedPrefs.spice_level = body.prefs.spice_level;
    if (body.prefs?.default_playback_speed !== undefined) {
      mockExtendedPrefs.default_playback_speed = body.prefs.default_playback_speed;
    }
    if (body.prefs?.auto_advance !== undefined) mockExtendedPrefs.auto_advance = body.prefs.auto_advance;
    if (body.prefs?.voice_control_default !== undefined) {
      mockExtendedPrefs.voice_control_default = body.prefs.voice_control_default;
    }
    return HttpResponse.json({
      id: user.id,
      handle: user.handle,
      display_name: user.display_name,
      bio: mockProfileMeta.bio,
      avatar_media_id: mockProfileMeta.avatar_media_id,
      country: mockProfileMeta.country,
      role: user.role,
      followers_count: user.role === "creator" ? 1240 : 18,
      following_count: 24,
      creator:
        user.role === "creator" || user.role === "admin"
          ? { channel_name: `${user.display_name} Kitchen`, verified: true }
          : null,
      prefs: {
        units: mockExtendedPrefs.units,
        diets: mockExtendedPrefs.diets,
        avoid_allergens: mockAvoidAllergens,
        spice_level: mockExtendedPrefs.spice_level,
        language: body.prefs?.language ?? "en",
        pantry_staples: mockPantryStaples,
        default_playback_speed: mockExtendedPrefs.default_playback_speed,
        auto_advance: mockExtendedPrefs.auto_advance,
        voice_control_default: mockExtendedPrefs.voice_control_default,
      },
    });
  }),

  http.delete("*/v1/me", async ({ request }) => {
    const user = getAuthenticatedUser(request);
    if (!user) {
      return problemJson(401, "UNAUTHORIZED", "Authentication required", "Log in to continue.");
    }
    const body = (await request.json().catch(() => ({}))) as {
      confirm?: string;
      recipes_action?: "anonymize" | "remove";
    };
    if (body.confirm !== "DELETE") {
      return problemJson(400, "INVALID_INPUT", "Confirmation required", "Type DELETE to confirm.");
    }
    setMockCurrentUser(null);
    return HttpResponse.json({
      ok: true,
      status: "deleted",
      recipes_action: body.recipes_action ?? "anonymize",
      scheduled_purge_at: "2027-01-07T00:00:00.000Z",
    });
  }),

  http.get("*/v1/users/handle-available", ({ request }) => {
    const handle = (new URL(request.url).searchParams.get("handle") ?? "").trim().toLowerCase();
    const user = getAuthenticatedUser(request);
    if (!handle || handle.length < 3) {
      return HttpResponse.json({ available: false });
    }
    const taken = Array.from(mockUsersByEmail.values()).some(
      (u) => u.handle.toLowerCase() === handle && u.id !== user?.id,
    );
    return HttpResponse.json({ available: !taken });
  }),

  http.post("*/v1/me/export", ({ request }) => {
    const user = getAuthenticatedUser(request);
    if (!user) {
      return problemJson(401, "UNAUTHORIZED", "Authentication required", "Log in to continue.");
    }
    mockExportJob = {
      export_id: "99000000-0000-4000-8000-000000000001",
      status: "queued",
      polls: 0,
      download_url: "/api/mock-export-cookalong.json",
    };
    return HttpResponse.json({
      export_id: mockExportJob.export_id,
      kind: "user_data_zip",
      status: "queued",
    }, { status: 202 });
  }),

  http.get("*/v1/me/export", ({ request }) => {
    const user = getAuthenticatedUser(request);
    if (!user) {
      return problemJson(401, "UNAUTHORIZED", "Authentication required", "Log in to continue.");
    }
    if (!mockExportJob) {
      return HttpResponse.json({
        export_id: "99000000-0000-4000-8000-000000000001",
        kind: "user_data_zip",
        status: "ready",
        bytes: 42800,
        files: ["profile.json", "cookbooks.json", "sessions.json"],
        download_url: "/api/mock-export-cookalong.json",
        signed_url: "/api/mock-export-cookalong.json",
        created_at: new Date().toISOString(),
      });
    }
    mockExportJob.polls += 1;
    if (mockExportJob.polls >= 1) {
      mockExportJob.status = "ready";
    }
    return HttpResponse.json({
      export_id: mockExportJob.export_id,
      kind: "user_data_zip",
      status: mockExportJob.status,
      bytes: 42800,
      files: ["profile.json", "cookbooks.json", "sessions.json"],
      download_url: mockExportJob.download_url,
      signed_url: mockExportJob.download_url,
      created_at: new Date().toISOString(),
    });
  }),

  http.get("*/v1/me/saved", ({ request }) => {
    const user = getAuthenticatedUser(request);
    if (!user) {
      return problemJson(401, "UNAUTHORIZED", "Authentication required", "Log in to continue.");
    }
    const data = MOCK_RECIPES.filter((r) => savedRecipeIds.has(r.id)).map((r, idx) => ({
      recipe: toRecipeSummary(r),
      saved_at: new Date(Date.now() - idx * 60_000).toISOString(),
    }));
    return HttpResponse.json({ data, next_cursor: null });
  }),

  http.get("*/v1/me/sessions", ({ request }) => {
    const user = getAuthenticatedUser(request);
    if (!user) {
      return problemJson(401, "UNAUTHORIZED", "Authentication required", "Log in to continue.");
    }
    return HttpResponse.json({ data: mockSessions });
  }),

  http.delete("*/v1/me/sessions/:id", ({ params, request }) => {
    const user = getAuthenticatedUser(request);
    if (!user) {
      return problemJson(401, "UNAUTHORIZED", "Authentication required", "Log in to continue.");
    }
    const id = String(params.id ?? "");
    const target = mockSessions.find((s) => s.id === id);
    mockSessions = mockSessions.filter((s) => s.id !== id);
    if (target?.current) {
      setMockCurrentUser(null);
    }
    return HttpResponse.json({ revoked: true });
  }),

  http.get("*/v1/recipes", async ({ request }) => {
    const mode = getScenarioMode(request);
    if (mode === "slow") await delay(800);
    if (mode === "offline") return HttpResponse.error();
    if (mode === "errors") return problemJson(503, "SERVICE_UNAVAILABLE", "Unavailable", "Try again later.");

    const url = new URL(request.url);
    const limit = Math.min(50, Math.max(1, Number(url.searchParams.get("limit") ?? 20)));
    const list = publicPublished().slice(0, limit).map(toRecipeSummary);
    return HttpResponse.json({ data: list, next_cursor: null });
  }),

  http.get("*/v1/recipes/:idOrSlug", async ({ params, request }) => {
    const mode = getScenarioMode(request);
    if (mode === "slow") await delay(600);
    if (mode === "errors") {
      return problemJson(429, "RATE_LIMITED", "Too many requests", "Slow down.", 5);
    }

    const key = String(params.idOrSlug ?? "");
    const user = getAuthenticatedUser(request);
    const found = mockRecipesStore.find((r) => r.id === key || r.slug === key || r.short_id === key);
    const isOwner = Boolean(user && found && (user.id === found.creator.id || user.role === "admin"));
    const isFamilyMember = Boolean(
      user &&
        found &&
        found.visibility === "family" &&
        found.vault_id &&
        mockVaults.some((v) => v.id === found.vault_id && getVaultMemberRole(v, user.id) !== null),
    );
    if (
      !found ||
      found.status === "removed" ||
      (!isOwner && !isFamilyMember && (found.visibility === "private" || found.visibility === "family" || found.status !== "published"))
    ) {
      return problemJson(404, "RECIPE_NOT_FOUND", "Recipe not found", "Recipe does not exist.");
    }
    return HttpResponse.json(found);
  }),

  http.post("*/v1/creators/onboard", async ({ request }) => {
    const user = getAuthenticatedUser(request);
    if (!user) {
      return problemJson(401, "UNAUTHORIZED", "Authentication required", "Log in to continue.");
    }
    const body = (await request.json().catch(() => ({}))) as {
      channel_name?: string;
      bio?: string;
      banner_media_id?: string | null;
    };
    const nextUser: MockUserProfile = { ...user, role: "creator" };
    for (const [k, v] of mockUsersByEmail.entries()) {
      if (v.id === user.id) {
        mockUsersByEmail.set(k, { ...v, role: "creator" });
      }
    }
    setMockCurrentUser(nextUser);
    mockCreatorProfile = {
      user_id: nextUser.id,
      channel_name: body.channel_name?.trim() || `${nextUser.display_name} Kitchen`,
      banner_media_id: body.banner_media_id ?? null,
      bio: body.bio?.trim() || mockCreatorProfile.bio,
      verified: nextUser.email_verified,
      tier: "free",
      ai_credits_balance: 50,
      auto_approve_ai_images: false,
      followers_count: 1,
    };
    return HttpResponse.json(mockCreatorProfile, { status: 201 });
  }),

  http.get("*/v1/creators/me", ({ request }) => {
    const user = getAuthenticatedUser(request);
    if (!user || (user.role !== "creator" && user.role !== "admin")) {
      return problemJson(403, "FORBIDDEN", "Creator account required", "Complete onboarding first.");
    }
    return HttpResponse.json(mockCreatorProfile);
  }),

  http.patch("*/v1/creators/me", async ({ request }) => {
    const user = getAuthenticatedUser(request);
    if (!user || (user.role !== "creator" && user.role !== "admin")) {
      return problemJson(403, "FORBIDDEN", "Creator account required", "Complete onboarding first.");
    }
    const body = (await request.json().catch(() => ({}))) as {
      channel_name?: string;
      bio?: string;
      banner_media_id?: string | null;
      auto_approve_ai_images?: boolean;
    };
    mockCreatorProfile = {
      ...mockCreatorProfile,
      ...(body.channel_name !== undefined ? { channel_name: body.channel_name } : {}),
      ...(body.bio !== undefined ? { bio: body.bio } : {}),
      ...(body.banner_media_id !== undefined ? { banner_media_id: body.banner_media_id } : {}),
      ...(body.auto_approve_ai_images !== undefined
        ? { auto_approve_ai_images: body.auto_approve_ai_images }
        : {}),
    };
    return HttpResponse.json(mockCreatorProfile);
  }),

  http.get("*/v1/creators/me/calibrations", ({ request }) => {
    const user = getAuthenticatedUser(request);
    if (!user || (user.role !== "creator" && user.role !== "admin")) {
      return problemJson(403, "FORBIDDEN", "Creator account required", "Complete onboarding first.");
    }
    return HttpResponse.json({ data: mockCalibrations });
  }),

  http.put("*/v1/creators/me/calibrations", async ({ request }) => {
    const user = getAuthenticatedUser(request);
    if (!user || (user.role !== "creator" && user.role !== "admin")) {
      return problemJson(403, "FORBIDDEN", "Creator account required", "Complete onboarding first.");
    }
    const body = (await request.json().catch(() => ({}))) as {
      calibrations?: Array<{ unit_code: typeof mockCalibrations[number]["unit_code"]; grams: number }>;
    };
    if (Array.isArray(body.calibrations)) {
      mockCalibrations = body.calibrations.map((c) => ({
        unit_code: c.unit_code,
        ingredient_category: null,
        grams: Math.max(1, Number(c.grams) || 1),
        photo_media_id: null,
        is_default: false,
      }));
    }
    return HttpResponse.json({ data: mockCalibrations });
  }),

  http.get("*/v1/studio/dashboard", ({ request }) => {
    const user = getAuthenticatedUser(request);
    if (!user || (user.role !== "creator" && user.role !== "admin")) {
      return problemJson(403, "FORBIDDEN", "Creator account required", "Creator access required.");
    }
    const days = Number(new URL(request.url).searchParams.get("days") ?? "28") || 28;
    const mult = days <= 7 ? 0.3 : days >= 90 ? 2.8 : 1;
    const creatorList = mockRecipesStore.filter((r) => r.status !== "removed");
    return HttpResponse.json({
      creator_id: user.id,
      channel_name: mockCreatorProfile.channel_name,
      days,
      followers_count: mockCreatorProfile.followers_count,
      unanswered_questions: 3,
      totals: {
        recipes_total: creatorList.length,
        recipes_published: creatorList.filter((r) => r.status === "published").length,
        recipes_draft: creatorList.filter((r) => r.status === "draft").length,
        views: Math.round(4200 * mult),
        unique_viewers: Math.round(3100 * mult),
        audio_plays: Math.round(2840 * mult),
        listen_seconds: Math.round(118800 * mult),
        cooks_started: Math.round(1450 * mult),
        cooks_completed: Math.round(1120 * mult),
        cook_through_rate: 77,
        likes: Math.round(620 * mult),
        saves: Math.round(480 * mult),
        downloads: Math.round(190 * mult),
        followers_gained: Math.round(84 * mult),
        avg_rating: 4.8,
      },
      top_recipes: creatorList.slice(0, 5).map((r, idx) => ({
        recipe_id: r.id,
        slug: r.slug,
        title: r.title,
        status: r.status,
        version_no: r.version_no ?? 1,
        views: Math.round((1600 - idx * 240) * mult),
        cooks_started: Math.round((540 - idx * 80) * mult),
        cooks_completed: Math.round((420 - idx * 60) * mult),
        cook_through_rate: 78 - idx * 3,
        likes: Math.round((210 - idx * 30) * mult),
        saves: Math.round((180 - idx * 25) * mult),
        ratings_avg: 4.8,
        ratings_count: 14,
      })),
      insights: [
        {
          id: "ins-1",
          recipe_id: creatorList[0]?.id ?? MOCK_RECIPES[0]!.id,
          recipe_title: creatorList[0]?.title ?? MOCK_RECIPES[0]!.title,
          step_position: 2,
          message: "18% of cooks replay Step 2 — consider clarifying the heat cue or shortening the clip.",
        },
        {
          id: "ins-2",
          recipe_id: creatorList[0]?.id ?? MOCK_RECIPES[0]!.id,
          recipe_title: creatorList[0]?.title ?? MOCK_RECIPES[0]!.title,
          step_position: 3,
          message: "2 unanswered viewer questions on Step 3.",
        },
      ],
    });
  }),

  http.get("*/v1/studio/recipes", ({ request }) => {
    const user = getAuthenticatedUser(request);
    if (!user || (user.role !== "creator" && user.role !== "admin")) {
      return problemJson(403, "FORBIDDEN", "Creator account required", "Creator access required.");
    }
    const url = new URL(request.url);
    const status = url.searchParams.get("status") ?? "";
    const q = (url.searchParams.get("q") ?? "").toLowerCase().trim();
    const list = mockRecipesStore
      .filter((r) => r.status !== "removed")
      .filter((r) => !status || r.status === status)
      .filter((r) => !q || r.title.toLowerCase().includes(q) || r.slug.toLowerCase().includes(q))
      .map((r, idx) => ({
        id: r.id,
        slug: r.slug,
        title: r.title,
        status: r.status,
        visibility: r.visibility,
        version_no: r.version_no ?? 1,
        views: 1500 - idx * 120,
        cook_through_rate: Math.max(45, 82 - idx * 4),
        updated_at: r.updated_at,
      }));
    return HttpResponse.json({ data: list });
  }),

  http.post("*/v1/recipes", async ({ request }) => {
    const user = getAuthenticatedUser(request);
    const body = (await request.json().catch(() => ({}))) as {
      title?: string;
      summary?: string;
      visibility?: MockRecipeDetail["visibility"];
      source?: MockRecipeDetail["source"];
      vault_id?: string | null;
      heirloom?: {
        cook_name?: string;
        relation?: string;
        story?: string;
        handwritten_photo_media_id?: string | null;
      } | null;
    };
    const targetVault = body.vault_id ? mockVaults.find((v) => v.id === body.vault_id) : undefined;
    const vaultRole = user && targetVault ? getVaultMemberRole(targetVault, user.id) : null;
    const canContributeToVault = vaultRole === "owner" || vaultRole === "contributor";
    if (
      !user ||
      (user.role !== "creator" && user.role !== "admin" && !(body.visibility === "family" && canContributeToVault))
    ) {
      return problemJson(403, "FORBIDDEN", "Creator account required", "Creator access required.");
    }
    const title = body.title?.trim() || "Untitled Voice Recipe";
    const id = `20000000-0000-4000-8000-${String(mockRecipesStore.length + 101).padStart(12, "0")}`;
    const slug = `${title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "recipe"}-${mockRecipesStore.length + 1}`;
    const created: MockRecipeDetail = {
      ...structuredClone(MOCK_RECIPES[0]!),
      id,
      short_id: `n${mockRecipesStore.length + 1}`,
      slug,
      title,
      summary: body.summary?.trim() || "",
      status: body.visibility === "family" ? "published" : "draft",
      visibility: body.visibility ?? "private",
      source: body.source ?? (body.visibility === "family" ? "family" : "original"),
      vault_id: body.vault_id ?? null,
      heirloom: body.heirloom ?? null,
      published_at: body.visibility === "family" ? new Date().toISOString() : null,
      version_no: 1,
      has_unpublished_changes: false,
      creator: {
        id: user.id,
        handle: user.handle,
        display_name: user.display_name,
      },
      ingredients: [],
      steps: [
        {
          ...structuredClone(MOCK_RECIPES[0]!.steps[0]!),
          id: `${id}-step-1`,
          position: 1,
          title: "Prep ingredients",
          text: "",
          audio_media_id: null,
          audio_media: null,
          timer_seconds: null,
          timer_label: "",
          tip: "",
          media: [],
          cues: [],
        },
      ],
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    mockRecipesStore.unshift(created);
    if (targetVault && !targetVault.recipe_ids.includes(created.id)) {
      targetVault.recipe_ids.unshift(created.id);
      targetVault.updated_at = new Date().toISOString();
    }
    return HttpResponse.json(created, { status: 201 });
  }),

  http.post("*/v1/recipes/:idOrSlug/duplicate", ({ params, request }) => {
    const user = getAuthenticatedUser(request);
    if (!user || (user.role !== "creator" && user.role !== "admin")) {
      return problemJson(403, "FORBIDDEN", "Creator account required", "Creator access required.");
    }
    const key = String(params.idOrSlug ?? "");
    const source = mockRecipesStore.find((r) => r.id === key || r.slug === key);
    if (!source) {
      return problemJson(404, "RECIPE_NOT_FOUND", "Recipe not found", "Recipe does not exist.");
    }
    const copyRecipe: MockRecipeDetail = {
      ...structuredClone(source),
      id: `20000000-0000-4000-8000-${String(mockRecipesStore.length + 201).padStart(12, "0")}`,
      short_id: `d${mockRecipesStore.length + 1}`,
      slug: `${source.slug}-copy-${mockRecipesStore.length + 1}`,
      title: `${source.title} (Copy)`,
      status: "draft",
      visibility: "private",
      published_at: null,
      version_no: 1,
      updated_at: new Date().toISOString(),
    };
    mockRecipesStore.unshift(copyRecipe);
    return HttpResponse.json(copyRecipe, { status: 201 });
  }),

  http.post("*/v1/recipes/:idOrSlug/unpublish", ({ params, request }) => {
    const user = getAuthenticatedUser(request);
    if (!user || (user.role !== "creator" && user.role !== "admin")) {
      return problemJson(403, "FORBIDDEN", "Creator account required", "Creator access required.");
    }
    const key = String(params.idOrSlug ?? "");
    const found = mockRecipesStore.find((r) => r.id === key || r.slug === key);
    if (!found) {
      return problemJson(404, "RECIPE_NOT_FOUND", "Recipe not found", "Recipe does not exist.");
    }
    found.status = "draft";
    found.updated_at = new Date().toISOString();
    return HttpResponse.json(found);
  }),

  http.delete("*/v1/recipes/:idOrSlug", ({ params, request }) => {
    const user = getAuthenticatedUser(request);
    if (!user || (user.role !== "creator" && user.role !== "admin")) {
      return problemJson(403, "FORBIDDEN", "Creator account required", "Creator access required.");
    }
    const key = String(params.idOrSlug ?? "");
    const found = mockRecipesStore.find((r) => r.id === key || r.slug === key);
    if (!found) {
      return problemJson(404, "RECIPE_NOT_FOUND", "Recipe not found", "Recipe does not exist.");
    }
    found.status = "removed";
    return HttpResponse.json({ deleted: true, id: found.id });
  }),

  http.patch("*/v1/recipes/:idOrSlug", async ({ params, request }) => {
    const user = getAuthenticatedUser(request);
    if (!user || (user.role !== "creator" && user.role !== "admin")) {
      return problemJson(403, "FORBIDDEN", "Creator account required", "Creator access required.");
    }
    const key = String(params.idOrSlug ?? "");
    const found = mockRecipesStore.find((r) => r.id === key || r.slug === key || r.short_id === key);
    if (!found || found.status === "removed") {
      return problemJson(404, "RECIPE_NOT_FOUND", "Recipe not found", "Recipe does not exist.");
    }
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    if (
      request.headers.get("x-mock-conflict") === "1" ||
      (typeof body.title === "string" && body.title.includes("[CONFLICT]"))
    ) {
      return problemJson(
        409,
        "CONFLICT",
        "Version conflict",
        "Another edit was saved to the server. Reload or choose how to resolve.",
      );
    }

    if (typeof body.title === "string") found.title = body.title.trim() || found.title;
    if (typeof body.summary === "string") found.summary = body.summary;
    if (body.cover_media_id !== undefined) {
      found.cover_media_id = (body.cover_media_id as string | null) ?? null;
    }
    if (typeof body.visibility === "string") {
      found.visibility = body.visibility as MockRecipeDetail["visibility"];
    }
    if (body.vault_id !== undefined) {
      found.vault_id = (body.vault_id as string | null) ?? null;
    }
    if (body.heirloom !== undefined) {
      found.heirloom = (body.heirloom as Record<string, unknown> | null) ?? null;
    }
    if (typeof body.difficulty === "string") {
      found.difficulty = body.difficulty as MockRecipeDetail["difficulty"];
    }
    if (typeof body.servings_default === "number") {
      found.servings_default = Math.max(1, body.servings_default);
    }
    if (typeof body.active_min === "number") found.active_min = Math.max(0, body.active_min);
    if (typeof body.total_min === "number") found.total_min = Math.max(0, body.total_min);
    if (typeof body.source === "string") {
      found.source = body.source as MockRecipeDetail["source"];
    }
    if (typeof body.cuisine === "string") {
      found.cuisine = body.cuisine.trim()
        ? {
            id: found.cuisine?.id ?? "20000000-0000-4000-8000-000000000901",
            slug: body.cuisine.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-"),
            name: body.cuisine.trim(),
          }
        : null;
    }
    if (Array.isArray(body.tags)) {
      found.tags = body.tags.map((t, idx) => ({
        id: `20000000-0000-4000-8000-${String(950 + idx).padStart(12, "0")}`,
        slug: String(t).toLowerCase().replace(/[^a-z0-9]+/g, "-"),
        name: String(t),
      }));
    }
    if (Array.isArray(body.may_contain_allergens)) {
      found.may_contain_allergens = body.may_contain_allergens.map(String);
    }
    if (Array.isArray(body.ingredients)) {
      found.ingredients = body.ingredients.map((item, idx) => {
        const rec = item as Record<string, unknown>;
        return {
          id:
            (typeof rec.id === "string" && rec.id) ||
            `20000000-0000-4000-8000-${String(9100 + idx).padStart(12, "0")}`,
          group_name: typeof rec.group_name === "string" && rec.group_name ? rec.group_name : "Main",
          position: typeof rec.position === "number" ? rec.position : idx + 1,
          raw_text: String(rec.raw_text ?? ""),
          quantity: typeof rec.quantity === "number" ? rec.quantity : null,
          unit_code: typeof rec.unit_code === "string" ? rec.unit_code : null,
          canonical_id: null,
          canonical_name: null,
          note: typeof rec.note === "string" ? rec.note : "",
          optional: Boolean(rec.optional),
        };
      });
    }
    if (Array.isArray(body.steps)) {
      found.steps = body.steps.map((item, idx) => {
        const rec = item as Record<string, unknown>;
        const existing = found.steps.find((s) => s.id === rec.id) ?? found.steps[idx];
        const stepId =
          (typeof rec.id === "string" && rec.id) ||
          existing?.id ||
          `20000000-0000-4000-8000-${String(9200 + idx).padStart(12, "0")}`;
        return {
          id: stepId,
          position: typeof rec.position === "number" ? rec.position : idx + 1,
          title: String(rec.title ?? `Step ${idx + 1}`),
          text: typeof rec.text === "string" ? rec.text : "",
          audio_media_id:
            rec.audio_media_id !== undefined
              ? ((rec.audio_media_id as string | null) ?? null)
              : existing?.audio_media_id ?? null,
          audio_media: existing?.audio_media ?? null,
          audio_start_ms: existing?.audio_start_ms ?? null,
          audio_end_ms: existing?.audio_end_ms ?? null,
          timer_seconds:
            rec.timer_seconds !== undefined
              ? ((rec.timer_seconds as number | null) ?? null)
              : existing?.timer_seconds ?? null,
          timer_label: typeof rec.timer_label === "string" ? rec.timer_label : existing?.timer_label ?? "",
          tip: typeof rec.tip === "string" ? rec.tip : existing?.tip ?? "",
          is_passive:
            rec.is_passive !== undefined ? Boolean(rec.is_passive) : existing?.is_passive ?? false,
          heat:
            rec.heat !== undefined ? ((rec.heat as string | null) ?? null) : existing?.heat ?? null,
          media: Array.isArray(rec.media)
            ? rec.media.map((mItem, mIdx) => {
                const mr = mItem as Record<string, unknown>;
                const mId = String(mr.media_id ?? "");
                const prev = existing?.media.find((x) => x.media_id === mId || x.id === mr.id);
                const lib = mockMediaLibrary.get(mId);
                return {
                  id:
                    (typeof mr.id === "string" && mr.id) ||
                    prev?.id ||
                    `20000000-0000-4000-8000-${String(9500 + mIdx + idx * 10).padStart(12, "0")}`,
                  media_id: mId,
                  position: typeof mr.position === "number" ? mr.position : mIdx + 1,
                  show_at_ms: typeof mr.show_at_ms === "number" ? mr.show_at_ms : 0,
                  hide_at_ms:
                    mr.hide_at_ms !== undefined ? ((mr.hide_at_ms as number | null) ?? null) : null,
                  source: prev?.source ?? ("creator" as const),
                  alt_text: typeof mr.alt_text === "string" ? mr.alt_text : prev?.alt_text ?? "",
                  approved: prev?.approved ?? true,
                  media: prev?.media ?? (lib
                    ? {
                        id: lib.id,
                        kind: lib.kind,
                        status: lib.status,
                        mime: lib.mime,
                        blurhash: lib.blurhash,
                        width: lib.width,
                        height: lib.height,
                        duration_ms: lib.duration_ms,
                        ai_generated: false,
                        ai_model: null,
                        ai_prompt_hash: null,
                        variants: lib.variants,
                      }
                    : null),
                };
              })
            : existing?.media ?? [],
          cues: existing?.cues ?? [],
        };
      });
    }

    const allergenSummary = computeAutoAllergens(found.ingredients, found.may_contain_allergens);
    found.auto_allergens = allergenSummary.auto;
    found.allergens = allergenSummary.combined;
    found.allergen_warnings = allergenSummary.combined;
    found.has_allergen_warning = allergenSummary.combined.length > 0;
    if (found.status === "published") {
      found.has_unpublished_changes = true;
    }
    found.updated_at = new Date().toISOString();
    return HttpResponse.json(found);
  }),

  http.post("*/v1/recipes/:idOrSlug/publish", async ({ params, request }) => {
    const user = getAuthenticatedUser(request);
    if (!user || (user.role !== "creator" && user.role !== "admin")) {
      return problemJson(403, "FORBIDDEN", "Creator account required", "Creator access required.");
    }
    const key = String(params.idOrSlug ?? "");
    const found = mockRecipesStore.find((r) => r.id === key || r.slug === key || r.short_id === key);
    if (!found || found.status === "removed") {
      return problemJson(404, "RECIPE_NOT_FOUND", "Recipe not found", "Recipe does not exist.");
    }
    const body = (await request.json().catch(() => ({}))) as { changelog?: string };
    const changelog = body.changelog?.trim() ?? "";
    if (found.status === "published" && !changelog) {
      return problemJson(
        400,
        "CHANGELOG_REQUIRED",
        "Changelog required",
        "Add a short note explaining what changed in this published version.",
      );
    }
    const hasUnapprovedAi = found.steps.some((s) =>
      s.media.some((m) => m.source === "ai" && !m.approved),
    );
    if (hasUnapprovedAi) {
      return problemJson(
        400,
        "UNAPPROVED_AI_MEDIA",
        "Review pending AI images",
        "Approve, replace, or remove unapproved AI images before publishing.",
      );
    }

    const nextVersion = found.status === "published" ? (found.version_no ?? 1) + 1 : Math.max(1, found.version_no ?? 1);
    found.status = "published";
    if (found.visibility === "private") found.visibility = "public";
    found.version_no = nextVersion;
    found.has_unpublished_changes = false;
    found.published_at = found.published_at ?? new Date().toISOString();
    found.updated_at = new Date().toISOString();

    const list = mockRecipeVersionHistory.get(found.id) ?? [];
    list.unshift({
      id: `80000000-0000-4000-8000-${String(Date.now()).slice(-12).padStart(12, "0")}`,
      recipe_id: found.id,
      version_no: nextVersion,
      changelog: changelog || "Initial published version.",
      created_by: user.id,
      created_at: new Date().toISOString(),
      snapshot: structuredClone(found),
    });
    mockRecipeVersionHistory.set(found.id, list);

    return HttpResponse.json(found);
  }),

  http.get("*/v1/recipes/:idOrSlug/scaled", ({ params, request }) => {
    const key = String(params.idOrSlug ?? "");
    const found = mockRecipesStore.find((r) => r.id === key || r.slug === key || r.short_id === key);
    if (!found || found.status === "removed") {
      return problemJson(404, "RECIPE_NOT_FOUND", "Recipe not found", "Recipe does not exist.");
    }
    const url = new URL(request.url);
    const targetServings = Math.max(1, Number(url.searchParams.get("servings") ?? found.servings_default));
    const unitSystem = (url.searchParams.get("unit_system") ?? "original") as
      | "original"
      | "metric"
      | "us"
      | "desi";
    const strict = url.searchParams.get("strict") === "true";
    const factor = targetServings / Math.max(1, found.servings_default);

    const DESI_GRAMS: Record<string, number> = {
      katori: 150,
      handful: 35,
      pinch: 1,
      tbsp: 15,
      tsp: 5,
    };

    const ingredients = found.ingredients.map((ing) => {
      const isSpice = /salt|saffron|pepper|spice|masala|chili/i.test(ing.raw_text);
      const exponent = !strict && isSpice ? 0.75 : 1;
      const effectiveFactor = Math.pow(factor, exponent);
      const baseQty = ing.quantity;
      const scaledQty = baseQty !== null ? Number((baseQty * effectiveFactor).toFixed(2)) : null;
      const exactLinear = baseQty !== null ? Number((baseQty * factor).toFixed(2)) : null;

      let outQty = scaledQty;
      let outUnit = ing.unit_code;
      let desiTranslation: {
        value_g: number;
        approx: true;
        tolerance_pct: number;
        display_text: string;
        source: "creator" | "platform";
        grams_per_unit: number;
      } | null = null;

      if (scaledQty !== null && unitSystem === "metric") {
        if (ing.unit_code && DESI_GRAMS[ing.unit_code]) {
          const grams = Math.round(scaledQty * DESI_GRAMS[ing.unit_code]!);
          outQty = grams;
          outUnit = "g";
          desiTranslation = {
            value_g: grams,
            approx: true,
            tolerance_pct: 15,
            display_text: `~${grams} g`,
            source: "creator",
            grams_per_unit: DESI_GRAMS[ing.unit_code]!,
          };
        }
      } else if (scaledQty !== null && unitSystem === "us") {
        if (ing.unit_code === "g") {
          outQty = Number((scaledQty / 28.35).toFixed(1));
          outUnit = "oz";
        }
      } else if (scaledQty !== null && unitSystem === "desi") {
        if (ing.unit_code && DESI_GRAMS[ing.unit_code]) {
          const grams = Math.round(scaledQty * DESI_GRAMS[ing.unit_code]!);
          desiTranslation = {
            value_g: grams,
            approx: true,
            tolerance_pct: 15,
            display_text: `~${grams} g`,
            source: "creator",
            grams_per_unit: DESI_GRAMS[ing.unit_code]!,
          };
        } else if (ing.unit_code === "g") {
          const katori = Number((scaledQty / 150).toFixed(1));
          desiTranslation = {
            value_g: Math.round(scaledQty),
            approx: true,
            tolerance_pct: 15,
            display_text: `~${katori} katori`,
            source: "platform",
            grams_per_unit: 150,
          };
        }
      }

      const nameOnly = ing.raw_text.replace(/^[\d.]+\s*\S+\s+/, "");
      const displayText =
        outQty !== null ? `${outQty}${outUnit ? ` ${outUnit}` : ""} ${nameOnly}`.trim() : ing.raw_text;

      return {
        id: ing.id,
        group_name: ing.group_name,
        position: ing.position,
        raw_text: ing.raw_text,
        category: isSpice ? "spice" : "main",
        base_quantity: baseQty,
        base_unit_code: ing.unit_code,
        scaled_quantity: outQty,
        exact_linear: exactLinear,
        exponent,
        unit_code: outUnit,
        display_text: displayText,
        rounded_about: exponent !== 1 || unitSystem !== "original",
        optional: ing.optional,
        note: ing.note,
        desi_translation: desiTranslation,
      };
    });

    return HttpResponse.json({
      recipe_id: found.id,
      title: found.title,
      base_servings: found.servings_default,
      target_servings: targetServings,
      factor,
      strict,
      unit_system: unitSystem,
      flags: factor > 2 ? ["large_batch_pan_size"] : [],
      warnings: factor > 3 ? ["Cooking times may increase for larger batches."] : [],
      ingredients,
      steps: found.steps.map((s) => ({ id: s.id, position: s.position, title: s.title, text: s.text })),
    });
  }),

  http.get("*/v1/recipes/:idOrSlug/versions", ({ params }) => {
    const key = String(params.idOrSlug ?? "");
    const found = mockRecipesStore.find((r) => r.id === key || r.slug === key || r.short_id === key);
    const list = found ? mockRecipeVersionHistory.get(found.id) ?? [] : [];
    return HttpResponse.json({
      versions: list.map((v) => ({
        id: v.id,
        recipe_id: v.recipe_id,
        version_no: v.version_no,
        changelog: v.changelog,
        created_by: v.created_by,
        created_at: v.created_at,
      })),
    });
  }),

  http.get("*/v1/recipes/:idOrSlug/versions/:versionRef", ({ params }) => {
    const key = String(params.idOrSlug ?? "");
    const versionRef = String(params.versionRef ?? "");
    const found = mockRecipesStore.find((r) => r.id === key || r.slug === key || r.short_id === key);
    const list = found ? mockRecipeVersionHistory.get(found.id) ?? [] : [];
    const match = list.find(
      (v) => String(v.version_no) === versionRef || v.id === versionRef,
    );
    if (!match) {
      return problemJson(404, "VERSION_NOT_FOUND", "Version not found", "Recipe version not found.");
    }
    return HttpResponse.json(match.snapshot);
  }),

  http.post("*/v1/recipes/:idOrSlug/versions/:versionRef/restore", ({ params, request }) => {
    const user = getAuthenticatedUser(request);
    if (!user || (user.role !== "creator" && user.role !== "admin")) {
      return problemJson(403, "FORBIDDEN", "Creator account required", "Creator access required.");
    }
    const key = String(params.idOrSlug ?? "");
    const versionRef = String(params.versionRef ?? "");
    const idx = mockRecipesStore.findIndex((r) => r.id === key || r.slug === key || r.short_id === key);
    if (idx < 0) {
      return problemJson(404, "RECIPE_NOT_FOUND", "Recipe not found", "Recipe does not exist.");
    }
    const current = mockRecipesStore[idx]!;
    const list = mockRecipeVersionHistory.get(current.id) ?? [];
    const match = list.find(
      (v) => String(v.version_no) === versionRef || v.id === versionRef,
    );
    if (!match) {
      return problemJson(404, "VERSION_NOT_FOUND", "Version not found", "Recipe version not found.");
    }
    const restored: MockRecipeDetail = {
      ...structuredClone(match.snapshot),
      has_unpublished_changes: true,
      updated_at: new Date().toISOString(),
    };
    mockRecipesStore[idx] = restored;
    return HttpResponse.json(restored);
  }),

  http.get("*/v1/recipes/:idOrSlug/comments", ({ params, request }) => {
    const key = String(params.idOrSlug ?? "");
    const found = MOCK_RECIPES.find((r) => r.id === key || r.slug === key || r.short_id === key) ?? MOCK_RECIPES[0]!;
    const url = new URL(request.url);
    const stepFilter = url.searchParams.get("step_id");
    const kindFilter = url.searchParams.get("kind");
    const firstStepId = found.steps[0]?.id ?? null;
    const seededComments: MockStepCommentRecord[] = [
      {
        id: "71000000-0000-4000-8000-000000000001",
        recipe_id: found.id,
        step_id: firstStepId,
        parent_id: null,
        kind: "question",
        body: "Should the pan be smoking hot before adding aromatics?",
        status: "visible",
        pinned: true,
        pinned_at: "2026-12-06T12:00:00.000Z",
        helpful_count: 14,
        reply_count: 1,
        viewer_voted_helpful: false,
        score: 22,
        is_creator_answer: false,
        has_creator_answer: true,
        has_pinned_answer: true,
        author: {
          id: MOCK_USERS.viewer.id,
          handle: MOCK_USERS.viewer.handle,
          display_name: MOCK_USERS.viewer.display_name,
          role: "viewer",
          trust_level: 1,
        },
        created_at: "2026-12-06T11:00:00.000Z",
        updated_at: "2026-12-06T12:00:00.000Z",
        replies: [
          {
            id: "71000000-0000-4000-8000-000000000002",
            body: "Medium-high heat works best — warm enough for a crisp sizzle without scorching.",
            is_creator_answer: true,
            author: {
              id: MOCK_USERS.creator.id,
              display_name: MOCK_USERS.creator.display_name,
              handle: MOCK_USERS.creator.handle,
              role: "creator",
            },
          },
        ],
      },
    ];

    const hydrate = (c: MockStepCommentRecord): MockStepCommentRecord => {
      const vote = mockCommentVotes.get(c.id);
      const pinOverride = mockCommentPins.get(c.id);
      const editBody = mockCommentEdits.get(c.id);
      const extraReplies = mockExtraReplies.get(c.id) ?? [];
      const replies = [...c.replies, ...extraReplies];
      const hasCreator = c.has_creator_answer || replies.some((r) => r.is_creator_answer);
      const pinned = pinOverride ?? c.pinned;
      return {
        ...c,
        body: editBody ?? c.body,
        pinned,
        has_pinned_answer: pinned || c.has_pinned_answer,
        has_creator_answer: hasCreator,
        helpful_count: Math.max(0, c.helpful_count + (vote?.delta ?? 0)),
        viewer_voted_helpful: vote?.voted ?? c.viewer_voted_helpful,
        replies,
        reply_count: replies.length,
      };
    };

    const allComments = [...mockCustomComments.filter((c) => c.recipe_id === found.id), ...seededComments]
      .filter((c) => !mockDeletedCommentIds.has(c.id))
      .map(hydrate);
    const filtered = allComments.filter(
      (c) => (!stepFilter || c.step_id === stepFilter) && (!kindFilter || c.kind === kindFilter),
    );
    return HttpResponse.json({
      data: filtered,
      next_cursor: null,
      meta: { total_threads: filtered.length, total_questions: filtered.length, unanswered_questions: 0 },
    });
  }),

  http.post("*/v1/recipes/:idOrSlug/comments", async ({ params, request }) => {
    const user = getAuthenticatedUser(request);
    const key = String(params.idOrSlug ?? "");
    const found = MOCK_RECIPES.find((r) => r.id === key || r.slug === key || r.short_id === key) ?? MOCK_RECIPES[0]!;
    const body = (await request.json().catch(() => ({}))) as {
      step_id?: string | null;
      parent_id?: string | null;
      kind?: "comment" | "question" | "answer" | "tip";
      body?: string;
    };
    const text = (body.body ?? "").trim();
    if (!text) {
      return problemJson(400, "INVALID_INPUT", "Comment required", "Enter a question or comment.");
    }
    const authorRole = (user?.role as "viewer" | "creator" | "moderator" | "admin") ?? "viewer";
    const isCreator = user?.id === found.creator.id || authorRole === "creator";

    if (body.parent_id) {
      const replyId = `71000000-0000-4000-8000-${String(Date.now()).slice(-12).padStart(12, "0")}`;
      const replyObj: MockStepCommentReply = {
        id: replyId,
        body: text,
        is_creator_answer: isCreator,
        author: {
          id: user?.id ?? MOCK_USERS.viewer.id,
          display_name: user?.display_name ?? MOCK_USERS.viewer.display_name,
          handle: user?.handle ?? MOCK_USERS.viewer.handle,
          role: authorRole,
        },
        created_at: new Date().toISOString(),
      };
      const existing = mockExtraReplies.get(body.parent_id) ?? [];
      mockExtraReplies.set(body.parent_id, [...existing, replyObj]);
      return HttpResponse.json(
        {
          id: replyId,
          recipe_id: found.id,
          step_id: body.step_id ?? null,
          parent_id: body.parent_id,
          kind: "answer",
          body: text,
          status: "visible",
          pinned: false,
          pinned_at: null,
          helpful_count: 0,
          reply_count: 0,
          viewer_voted_helpful: false,
          score: 1,
          is_creator_answer: isCreator,
          has_creator_answer: isCreator,
          has_pinned_answer: false,
          author: {
            id: user?.id ?? MOCK_USERS.viewer.id,
            handle: user?.handle ?? MOCK_USERS.viewer.handle,
            display_name: user?.display_name ?? MOCK_USERS.viewer.display_name,
            role: authorRole,
            trust_level: 1,
          },
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
          replies: [],
        },
        { status: 201 },
      );
    }

    const created: MockStepCommentRecord = {
      id: `71000000-0000-4000-8000-${String(Date.now()).slice(-12).padStart(12, "0")}`,
      recipe_id: found.id,
      step_id: body.step_id ?? null,
      parent_id: null,
      kind: body.kind ?? "question",
      body: text,
      status: "visible",
      pinned: false,
      pinned_at: null,
      helpful_count: 0,
      reply_count: 0,
      viewer_voted_helpful: false,
      score: 1,
      is_creator_answer: false,
      has_creator_answer: false,
      has_pinned_answer: false,
      author: {
        id: user?.id ?? MOCK_USERS.viewer.id,
        handle: user?.handle ?? MOCK_USERS.viewer.handle,
        display_name: user?.display_name ?? MOCK_USERS.viewer.display_name,
        role: authorRole,
        trust_level: 1,
      },
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      replies: [],
    };
    mockCustomComments = [created, ...mockCustomComments];
    return HttpResponse.json(created, { status: 201 });
  }),

  http.patch("*/v1/comments/:commentId", async ({ params, request }) => {
    const user = getAuthenticatedUser(request);
    if (!user) {
      return problemJson(401, "UNAUTHORIZED", "Authentication required", "Log in to continue.");
    }
    const id = String(params.commentId ?? "");
    const body = (await request.json().catch(() => ({}))) as { body?: string };
    const text = (body.body ?? "").trim();
    if (!text) {
      return problemJson(400, "INVALID_INPUT", "Comment required", "Enter comment text.");
    }
    mockCommentEdits.set(id, text);
    return HttpResponse.json({ id, body: text, updated_at: new Date().toISOString() });
  }),

  http.delete("*/v1/comments/:commentId", ({ params, request }) => {
    const user = getAuthenticatedUser(request);
    if (!user) {
      return problemJson(401, "UNAUTHORIZED", "Authentication required", "Log in to continue.");
    }
    const id = String(params.commentId ?? "");
    mockDeletedCommentIds.add(id);
    return HttpResponse.json({ deleted: true, id });
  }),

  http.post("*/v1/comments/:commentId/helpful", ({ params, request }) => {
    const user = getAuthenticatedUser(request);
    if (!user) {
      return problemJson(401, "UNAUTHORIZED", "Authentication required", "Log in to continue.");
    }
    const id = String(params.commentId ?? "");
    mockCommentVotes.set(id, { voted: true, delta: 1 });
    return HttpResponse.json({
      comment_id: id,
      helpful_count: 1,
      viewer_voted_helpful: true,
      author_trust_level: 1,
    });
  }),

  http.delete("*/v1/comments/:commentId/helpful", ({ params, request }) => {
    const user = getAuthenticatedUser(request);
    if (!user) {
      return problemJson(401, "UNAUTHORIZED", "Authentication required", "Log in to continue.");
    }
    const id = String(params.commentId ?? "");
    mockCommentVotes.set(id, { voted: false, delta: 0 });
    return HttpResponse.json({
      comment_id: id,
      helpful_count: 0,
      viewer_voted_helpful: false,
      author_trust_level: 1,
    });
  }),

  http.post("*/v1/comments/:commentId/pin", ({ params, request }) => {
    const user = getAuthenticatedUser(request);
    if (!user) {
      return problemJson(401, "UNAUTHORIZED", "Authentication required", "Log in to continue.");
    }
    const id = String(params.commentId ?? "");
    mockCommentPins.set(id, true);
    const custom = mockCustomComments.find((c) => c.id === id);
    if (custom) {
      custom.pinned = true;
      custom.has_pinned_answer = true;
      custom.pinned_at = new Date().toISOString();
    }
    return HttpResponse.json({
      ...(custom ?? {
        id,
        recipe_id: MOCK_RECIPES[0]!.id,
        step_id: null,
        parent_id: null,
        kind: "question",
        body: "",
        status: "visible",
        helpful_count: 0,
        reply_count: 0,
        viewer_voted_helpful: false,
        score: 1,
        is_creator_answer: false,
        has_creator_answer: false,
        author: MOCK_USERS.viewer,
        created_at: new Date().toISOString(),
        replies: [],
      }),
      pinned: true,
      has_pinned_answer: true,
      pinned_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    });
  }),

  http.delete("*/v1/comments/:commentId/pin", ({ params, request }) => {
    const user = getAuthenticatedUser(request);
    if (!user) {
      return problemJson(401, "UNAUTHORIZED", "Authentication required", "Log in to continue.");
    }
    const id = String(params.commentId ?? "");
    mockCommentPins.set(id, false);
    const custom = mockCustomComments.find((c) => c.id === id);
    if (custom) {
      custom.pinned = false;
      custom.has_pinned_answer = false;
      custom.pinned_at = null;
    }
    return HttpResponse.json({ id, pinned: false, has_pinned_answer: false, pinned_at: null });
  }),

  http.get("*/v1/recipes/:idOrSlug/faq", ({ params }) => {
    const key = String(params.idOrSlug ?? "");
    const found = MOCK_RECIPES.find((r) => r.id === key || r.slug === key || r.short_id === key) ?? MOCK_RECIPES[0]!;
    const pinnedCustom = mockCustomComments.filter(
      (c) => c.recipe_id === found.id && !mockDeletedCommentIds.has(c.id) && (mockCommentPins.get(c.id) ?? c.pinned),
    );
    const stepsMap = new Map<string, Array<{ question: MockStepCommentRecord; answers: MockStepCommentReply[] }>>();

    const firstStep = found.steps[0];
    if (firstStep && !mockDeletedCommentIds.has("71000000-0000-4000-8000-000000000001") && mockCommentPins.get("71000000-0000-4000-8000-000000000001") !== false) {
      stepsMap.set(firstStep.id, [
        {
          question: {
            id: "71000000-0000-4000-8000-000000000001",
            recipe_id: found.id,
            step_id: firstStep.id,
            parent_id: null,
            kind: "question",
            body: "Should the pan be smoking hot before adding aromatics?",
            status: "visible",
            pinned: true,
            pinned_at: "2026-12-06T12:00:00.000Z",
            helpful_count: 14,
            reply_count: 1,
            viewer_voted_helpful: false,
            score: 22,
            is_creator_answer: false,
            has_creator_answer: true,
            has_pinned_answer: true,
            author: {
              id: MOCK_USERS.viewer.id,
              handle: MOCK_USERS.viewer.handle,
              display_name: MOCK_USERS.viewer.display_name,
              role: "viewer",
              trust_level: 1,
            },
            created_at: "2026-12-06T11:00:00.000Z",
            updated_at: "2026-12-06T12:00:00.000Z",
            replies: [],
          },
          answers: [
            {
              id: "71000000-0000-4000-8000-000000000002",
              body: "Medium-high heat works best — warm enough for a crisp sizzle without scorching.",
              is_creator_answer: true,
              author: {
                id: MOCK_USERS.creator.id,
                handle: MOCK_USERS.creator.handle,
                display_name: MOCK_USERS.creator.display_name,
                role: "creator",
              },
            },
          ],
        },
      ]);
    }

    for (const q of pinnedCustom) {
      const sid = q.step_id ?? firstStep?.id ?? "general";
      const existing = stepsMap.get(sid) ?? [];
      const extra = mockExtraReplies.get(q.id) ?? [];
      existing.push({ question: q, answers: [...q.replies, ...extra] });
      stepsMap.set(sid, existing);
    }

    const steps = Array.from(stepsMap.entries()).map(([stepId, items]) => {
      const stepObj = found.steps.find((s) => s.id === stepId);
      return {
        step_id: stepId,
        step_position: stepObj?.position ?? 1,
        step_title: stepObj?.title ?? "General",
        items,
      };
    });
    const totalFaqs = steps.reduce((acc, s) => acc + s.items.length, 0);
    return HttpResponse.json({
      recipe_id: found.id,
      total_faqs: totalFaqs,
      steps,
    });
  }),

  http.post("*/v1/recipes/:idOrSlug/rescue", async ({ params, request }) => {
    const key = String(params.idOrSlug ?? "");
    const found = MOCK_RECIPES.find((r) => r.id === key || r.slug === key || r.short_id === key) ?? MOCK_RECIPES[0]!;
    const body = (await request.json().catch(() => ({}))) as {
      problem?: string;
      step_position?: number | null;
    };
    const problem = body.problem ?? "too_salty";
    const stepPosition = body.step_position ?? 1;
    const tipLibrary: Record<string, string[]> = {
      too_salty: [
        "Add a splash of lemon juice or yogurt/cream to rebalance salt perception without diluting flavor.",
        "Fold in unsalted cooked rice, diced potato chunks (remove before serving), or extra unsalted broth.",
      ],
      too_spicy: [
        "Stir in 2 tablespoons of cool plain yogurt, coconut milk, or butter off the heat.",
        "Balance heat with a pinch of sweetness and acid before plating.",
      ],
      too_thin: [
        "Simmer uncovered over medium heat for 4–6 minutes, stirring occasionally so aromatics do not catch.",
        "Whisk 1 tsp cornstarch or rice flour with 2 tsp cold water and simmer 2 minutes.",
      ],
      too_thick: [
        "Whisk in warm water, stock, or milk 2 tablespoons at a time until glossy and pourable.",
      ],
      burnt_bottom: [
        "Stop stirring immediately — pour the unburnt top portion cleanly into a fresh pot without scraping the base.",
        "Finish seasoning with fresh herbs or citrus to lift any smoky aroma.",
      ],
      split_sauce: [
        "Take off the burner at once and whisk in 1 tbsp hot water briskly off-heat to re-emulsify.",
      ],
      flat_flavor: [
        "Finish with a squeeze of fresh lime juice, cracked black pepper, and a pinch of flaky salt.",
      ],
      undercooked_meat: [
        "Verify center temperature with a food thermometer (74°C / 165°F for poultry); add a splash of water and cover on medium-low until cooked through.",
      ],
      overcooked_veg: [
        "Chill briefly to halt carryover cooking, or blend gently with warm stock into a velvety side puree.",
      ],
      bitter: [
        "Counteract bitterness with a tiny pinch of salt plus fat (butter or cream) and 1/2 tsp honey.",
      ],
    };
    const entries = tipLibrary[problem] ?? tipLibrary.too_salty!;
    return HttpResponse.json({
      recipe_id: found.id,
      problem,
      step_position: stepPosition,
      food_safety: problem === "undercooked_meat" || problem === "burnt_bottom",
      ai_cached: true,
      tips: entries.map((text, idx) => ({
        id: `83000000-0000-4000-8000-00000000000${idx + 1}`,
        problem,
        step_position: stepPosition,
        text,
        source: idx === 0 ? ("creator" as const) : ("curated" as const),
        context_tags: [`step-${stepPosition}`],
        relevance_score: Number((0.95 - idx * 0.08).toFixed(2)),
      })),
    });
  }),

  http.get("*/v1/sfx", ({ request }) => {
    const url = new URL(request.url);
    const q = (url.searchParams.get("q") ?? "").trim().toLowerCase();
    const items = [
      {
        id: "84000000-0000-4000-8000-000000000001",
        slug: "pan-sizzle",
        title: "Pan sizzle",
        tags: ["sizzle", "fry"],
        description: "Warm pan aromatics sizzle reference",
        storage_key: "fixtures/step-sample.wav",
        url: "/fixtures/step-sample.wav",
        duration_ms: 2500,
        license: "CC0",
      },
      {
        id: "84000000-0000-4000-8000-000000000002",
        slug: "tempering-tadka",
        title: "Cumin tadka crackle",
        tags: ["tadka", "tempering", "spices"],
        description: "Whole cumin seeds sputtering in hot ghee",
        storage_key: "fixtures/step-sample.wav",
        url: "/fixtures/step-sample.wav",
        duration_ms: 3100,
        license: "CC0",
      },
      {
        id: "84000000-0000-4000-8000-000000000003",
        slug: "gentle-simmer",
        title: "Gentle simmer bubble",
        tags: ["simmer", "curry"],
        description: "Low-heat curry sauce bubbling steadily",
        storage_key: "fixtures/step-sample.wav",
        url: "/fixtures/step-sample.wav",
        duration_ms: 4000,
        license: "CC0",
      },
      {
        id: "84000000-0000-4000-8000-000000000004",
        slug: "crisp-onion-brown",
        title: "Crisp golden onion fry",
        tags: ["onion", "saute"],
        description: "Sautéing sliced onions losing moisture",
        storage_key: "fixtures/step-sample.wav",
        url: "/fixtures/step-sample.wav",
        duration_ms: 2800,
        license: "CC0",
      },
    ];
    const filtered = q
      ? items.filter(
          (s) =>
            s.title.toLowerCase().includes(q) ||
            s.description.toLowerCase().includes(q) ||
            s.tags.some((t) => t.toLowerCase().includes(q)),
        )
      : items;
    return HttpResponse.json({ data: filtered });
  }),

  http.put("*/v1/steps/:stepId/cues", async ({ params, request }) => {
    const user = getAuthenticatedUser(request);
    if (!user || (user.role !== "creator" && user.role !== "admin")) {
      return problemJson(403, "FORBIDDEN", "Creator account required", "Creator access required.");
    }
    const stepId = String(params.stepId ?? "");
    const body = (await request.json().catch(() => ({}))) as {
      cues?: Array<{
        kind: "sound" | "sight" | "smell" | "texture";
        text: string;
        at_ms?: number | null;
        sfx_id?: string | null;
        recorded_media_id?: string | null;
      }>;
    };
    const nextCues = (body.cues ?? []).map((cue, idx) => ({
      id: `85000000-0000-4000-8000-${String(idx + 1).padStart(12, "0")}`,
      step_id: stepId,
      kind: cue.kind,
      text: cue.text,
      at_ms: cue.at_ms ?? null,
      sfx_id: cue.sfx_id ?? null,
      recorded_media_id: cue.recorded_media_id ?? null,
      source: "creator" as const,
      audio_mix: { gain_db: -2, duck_db: -6 },
      approved: true,
    }));
    for (const r of mockRecipesStore) {
      const step = r.steps.find((s) => s.id === stepId);
      if (step) {
        step.cues = nextCues;
      }
    }
    return HttpResponse.json({ data: nextCues });
  }),

  http.get("*/v1/recipes/:idOrSlug/cooked", ({ params }) => {
    const key = String(params.idOrSlug ?? "");
    const found = MOCK_RECIPES.find((r) => r.id === key || r.slug === key || r.short_id === key) ?? MOCK_RECIPES[0]!;
    const seeded: MockCookedPostRecord[] = [
      {
        id: "72000000-0000-4000-8000-000000000001",
        recipe_id: found.id,
        version_id: found.current_version_id,
        rating: 5,
        note: "Turned out super flavorful — listened right through hands-free.",
        tweaks: ["Added extra ginger"],
        photo_media_id: null,
        verified_cook: true,
        author: {
          id: MOCK_USERS.viewer.id,
          handle: MOCK_USERS.viewer.handle,
          display_name: MOCK_USERS.viewer.display_name,
        },
        created_at: "2026-12-06T18:00:00.000Z",
      },
    ];
    const items = [...mockCustomCookedPosts.filter((p) => p.recipe_id === found.id), ...seeded];
    const sum = items.reduce((acc, p) => acc + p.rating, 0);
    return HttpResponse.json({
      data: items,
      next_cursor: null,
      rating_summary: { count: items.length, avg: Number((sum / Math.max(1, items.length)).toFixed(1)) },
    });
  }),

  http.post("*/v1/recipes/:idOrSlug/cooked", async ({ params, request }) => {
    const user = getAuthenticatedUser(request);
    const key = String(params.idOrSlug ?? "");
    const found = MOCK_RECIPES.find((r) => r.id === key || r.slug === key || r.short_id === key) ?? MOCK_RECIPES[0]!;
    const body = (await request.json().catch(() => ({}))) as {
      rating?: number;
      note?: string;
      tweaks?: string[];
      photo_media_id?: string | null;
    };
    const rating = Math.max(1, Math.min(5, Number(body.rating ?? 5)));
    const post: MockCookedPostRecord = {
      id: `72000000-0000-4000-8000-${Date.now().toString().slice(-12)}`,
      recipe_id: found.id,
      version_id: found.current_version_id,
      rating,
      note: (body.note ?? "").trim(),
      tweaks: Array.isArray(body.tweaks) ? body.tweaks : [],
      photo_media_id: body.photo_media_id ?? null,
      verified_cook: true,
      author: {
        id: user?.id ?? MOCK_USERS.viewer.id,
        handle: user?.handle ?? MOCK_USERS.viewer.handle,
        display_name: user?.display_name ?? MOCK_USERS.viewer.display_name,
      },
      created_at: new Date().toISOString(),
    };
    mockCustomCookedPosts = [post, ...mockCustomCookedPosts];
    return HttpResponse.json(
      {
        post,
        rating_summary: { count: 12 + mockCustomCookedPosts.length, avg: Number(((57.6 + rating) / (12 + 1)).toFixed(1)) },
      },
      { status: 201 },
    );
  }),

  http.get("*/v1/recipes/:idOrSlug/related", ({ params }) => {
    const key = String(params.idOrSlug ?? "");
    const others = publicPublished().filter((r) => r.id !== key && r.slug !== key).slice(0, 4);
    return HttpResponse.json({
      recipe_id: key,
      data: others.map((r) => ({ recipe: toRecipeSummary(r), score: 0.9, reasons: ["Same cuisine"] })),
    });
  }),

  http.get("*/v1/recipes/:idOrSlug/pairs-well-with", ({ params }) => {
    const key = String(params.idOrSlug ?? "");
    const pair = MOCK_RECIPES.find((r) => r.slug === "kesar-mango-lassi") ?? publicPublished()[1]!;
    return HttpResponse.json({
      recipe_id: key,
      data: [
        {
          recipe: toRecipeSummary(pair),
          score: 0.92,
          reasons: ["Co-cooked together"],
          co_cooked_count: 18,
          co_saved_count: 24,
          co_dawat_count: 5,
        },
      ],
    });
  }),

  http.post("*/v1/recipes/my-state", async ({ request }) => {
    const body = (await request.json().catch(() => ({}))) as { recipe_ids?: string[] };
    const states: Record<string, { liked: boolean; saved: boolean; downloaded: boolean }> = {};
    for (const id of body.recipe_ids ?? []) {
      states[id] = {
        liked: likedRecipeIds.has(id),
        saved: savedRecipeIds.has(id),
        downloaded: false,
      };
    }
    return HttpResponse.json({ states });
  }),

  http.post("*/v1/recipes/:idOrSlug/save", ({ params, request }) => {
    const user = getAuthenticatedUser(request);
    if (!user) {
      return problemJson(401, "UNAUTHORIZED", "Authentication required", "Log in to continue.");
    }
    if (mockForceMutationError) {
      return problemJson(503, "SERVICE_UNAVAILABLE", "Save failed", "Try again shortly.");
    }
    const id = String(params.idOrSlug ?? "");
    savedRecipeIds.add(id);
    return HttpResponse.json({ recipe_id: id, saved: true, saves_count: savedRecipeIds.size });
  }),

  http.delete("*/v1/recipes/:idOrSlug/save", ({ params, request }) => {
    const user = getAuthenticatedUser(request);
    if (!user) {
      return problemJson(401, "UNAUTHORIZED", "Authentication required", "Log in to continue.");
    }
    if (mockForceMutationError) {
      return problemJson(503, "SERVICE_UNAVAILABLE", "Unsave failed", "Try again shortly.");
    }
    const id = String(params.idOrSlug ?? "");
    savedRecipeIds.delete(id);
    return HttpResponse.json({ recipe_id: id, saved: false, saves_count: savedRecipeIds.size });
  }),

  http.post("*/v1/recipes/:idOrSlug/like", ({ params, request }) => {
    const user = getAuthenticatedUser(request);
    if (!user) {
      return problemJson(401, "UNAUTHORIZED", "Authentication required", "Log in to continue.");
    }
    if (mockForceMutationError) {
      return problemJson(503, "SERVICE_UNAVAILABLE", "Like failed", "Try again shortly.");
    }
    const id = String(params.idOrSlug ?? "");
    likedRecipeIds.add(id);
    return HttpResponse.json({ recipe_id: id, liked: true, likes_count: likedRecipeIds.size });
  }),

  http.delete("*/v1/recipes/:idOrSlug/like", ({ params, request }) => {
    const user = getAuthenticatedUser(request);
    if (!user) {
      return problemJson(401, "UNAUTHORIZED", "Authentication required", "Log in to continue.");
    }
    const id = String(params.idOrSlug ?? "");
    likedRecipeIds.delete(id);
    return HttpResponse.json({ recipe_id: id, liked: false, likes_count: likedRecipeIds.size });
  }),

  http.post("*/v1/users/:id/follow", ({ params, request }) => {
    const user = getAuthenticatedUser(request);
    if (!user) {
      return problemJson(401, "UNAUTHORIZED", "Authentication required", "Log in to continue.");
    }
    const id = String(params.id ?? "");
    followedUserIds.add(id);
    return HttpResponse.json({ following: true, followers_count: followedUserIds.size });
  }),

  http.delete("*/v1/users/:id/follow", ({ params, request }) => {
    const user = getAuthenticatedUser(request);
    if (!user) {
      return problemJson(401, "UNAUTHORIZED", "Authentication required", "Log in to continue.");
    }
    const id = String(params.id ?? "");
    followedUserIds.delete(id);
    return HttpResponse.json({ following: false, followers_count: followedUserIds.size });
  }),

  http.get("*/v1/me/cookbooks", ({ request }) => {
    const user = getAuthenticatedUser(request);
    if (!user) {
      return problemJson(401, "UNAUTHORIZED", "Authentication required", "Log in to continue.");
    }
    return HttpResponse.json({ data: mockCookbooks.filter((c) => c.owner_id === user.id) });
  }),

  http.post("*/v1/cookbooks", async ({ request }) => {
    const user = getAuthenticatedUser(request);
    if (!user) {
      return problemJson(401, "UNAUTHORIZED", "Authentication required", "Log in to continue.");
    }
    const body = (await request.json()) as {
      title: string;
      description?: string;
      visibility?: "private" | "public" | "family";
    };
    const created: MockCookbookRecord = {
      id: `50000000-0000-4000-8000-${String(mockCookbooks.length + 1).padStart(12, "0")}`,
      owner_id: user.id,
      title: body.title,
      slug: body.title.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
      description: body.description ?? "",
      visibility: body.visibility ?? "private",
      is_default_saved: false,
      recipes_count: 0,
      recipeIds: [],
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    mockCookbooks.push(created);
    return HttpResponse.json(created, { status: 201 });
  }),

  http.get("*/v1/cookbooks/:cookbookId", ({ params, request }) => {
    const cookbookId = String(params.cookbookId ?? "");
    const target = mockCookbooks.find((c) => c.id === cookbookId || c.slug === cookbookId);
    if (!target) {
      return problemJson(404, "NOT_FOUND", "Cookbook not found", "No cookbook matched.");
    }
    const user = getAuthenticatedUser(request);
    if (target.visibility !== "public" && target.owner_id !== user?.id) {
      return problemJson(403, "FORBIDDEN", "Private cookbook", "You do not have access to this cookbook.");
    }
    const items = target.recipeIds
      .map((rid, idx) => {
        const recipe = MOCK_RECIPES.find((r) => r.id === rid);
        if (!recipe) return null;
        return {
          recipe: toRecipeSummary(recipe),
          note: "",
          position: idx + 1,
          added_at: target.updated_at,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
    return HttpResponse.json({ ...target, recipes_count: items.length, items });
  }),

  http.patch("*/v1/cookbooks/:cookbookId", async ({ params, request }) => {
    const user = getAuthenticatedUser(request);
    if (!user) {
      return problemJson(401, "UNAUTHORIZED", "Authentication required", "Log in to continue.");
    }
    const cookbookId = String(params.cookbookId ?? "");
    const target = mockCookbooks.find((c) => c.id === cookbookId);
    if (!target || target.owner_id !== user.id) {
      return problemJson(404, "NOT_FOUND", "Cookbook not found", "No cookbook matched.");
    }
    const body = (await request.json().catch(() => ({}))) as {
      title?: string;
      description?: string;
      visibility?: "private" | "public" | "family";
    };
    if (body.title !== undefined) target.title = body.title;
    if (body.description !== undefined) target.description = body.description;
    if (body.visibility !== undefined) target.visibility = body.visibility;
    target.updated_at = new Date().toISOString();
    return HttpResponse.json(target);
  }),

  http.delete("*/v1/cookbooks/:cookbookId", ({ params, request }) => {
    const user = getAuthenticatedUser(request);
    if (!user) {
      return problemJson(401, "UNAUTHORIZED", "Authentication required", "Log in to continue.");
    }
    const cookbookId = String(params.cookbookId ?? "");
    const target = mockCookbooks.find((c) => c.id === cookbookId);
    if (!target || target.owner_id !== user.id) {
      return problemJson(404, "NOT_FOUND", "Cookbook not found", "No cookbook matched.");
    }
    mockCookbooks = mockCookbooks.filter((c) => c.id !== cookbookId);
    return HttpResponse.json({ deleted: true, id: cookbookId });
  }),

  http.post("*/v1/cookbooks/:cookbookId/recipes", async ({ params, request }) => {
    const user = getAuthenticatedUser(request);
    if (!user) {
      return problemJson(401, "UNAUTHORIZED", "Authentication required", "Log in to continue.");
    }
    const body = (await request.json()) as { recipe_id: string };
    const cookbookId = String(params.cookbookId ?? "");
    const target = mockCookbooks.find((c) => c.id === cookbookId);
    if (target && !target.recipeIds.includes(body.recipe_id)) {
      target.recipeIds.push(body.recipe_id);
      target.recipes_count = target.recipeIds.length;
      target.updated_at = new Date().toISOString();
    }
    return HttpResponse.json(
      {
        cookbook_id: cookbookId,
        recipe_id: body.recipe_id,
        note: "",
        position: target?.recipes_count ?? 1,
        saves_count: target?.recipes_count ?? 1,
        added_at: new Date().toISOString(),
      },
      { status: 201 },
    );
  }),

  http.delete("*/v1/cookbooks/:cookbookId/recipes/:recipeId", ({ params, request }) => {
    const user = getAuthenticatedUser(request);
    if (!user) {
      return problemJson(401, "UNAUTHORIZED", "Authentication required", "Log in to continue.");
    }
    const cookbookId = String(params.cookbookId ?? "");
    const recipeId = String(params.recipeId ?? "");
    const target = mockCookbooks.find((c) => c.id === cookbookId && c.owner_id === user.id);
    if (!target) {
      return problemJson(404, "NOT_FOUND", "Cookbook not found", "No cookbook matched.");
    }
    target.recipeIds = target.recipeIds.filter((id) => id !== recipeId);
    target.recipes_count = target.recipeIds.length;
    target.updated_at = new Date().toISOString();
    return HttpResponse.json({ removed: true, cookbook_id: cookbookId });
  }),

  http.patch("*/v1/cookbooks/:cookbookId/reorder", async ({ params, request }) => {
    const user = getAuthenticatedUser(request);
    if (!user) {
      return problemJson(401, "UNAUTHORIZED", "Authentication required", "Log in to continue.");
    }
    const cookbookId = String(params.cookbookId ?? "");
    const target = mockCookbooks.find((c) => c.id === cookbookId && c.owner_id === user.id);
    if (!target) {
      return problemJson(404, "NOT_FOUND", "Cookbook not found", "No cookbook matched.");
    }
    const body = (await request.json().catch(() => ({}))) as { recipe_ids?: string[] };
    if (Array.isArray(body.recipe_ids)) {
      target.recipeIds = body.recipe_ids.filter((id) => target.recipeIds.includes(id));
      target.recipes_count = target.recipeIds.length;
      target.updated_at = new Date().toISOString();
    }
    return HttpResponse.json({ reordered: true, recipe_ids: target.recipeIds });
  }),

  http.post("*/v1/media/uploads", async ({ request }) => {
    const user = getAuthenticatedUser(request);
    if (!user) {
      return problemJson(401, "UNAUTHORIZED", "Authentication required", "Log in to continue.");
    }
    const body = (await request.json().catch(() => ({}))) as {
      kind?: "audio" | "image" | "video" | "sfx";
      mime?: string;
      bytes?: number;
      sha256?: string;
    };
    const kind = body.kind ?? "image";
    const mime = body.mime ?? (kind === "audio" ? "audio/webm" : "image/jpeg");
    const bytes = Math.max(1, body.bytes ?? 1024);
    const sha = body.sha256 ?? `sha-${Date.now()}`;

    const existing = Array.from(mockMediaLibrary.values()).find((m) => m.sha256 === sha);
    if (existing) {
      return HttpResponse.json(
        {
          media_id: existing.id,
          upload_mode: "deduped",
          deduped: true,
          kind: existing.kind,
          expires_in: 900,
        },
        { status: 201 },
      );
    }

    const mediaId = `91000000-0000-4000-8000-${String(Date.now()).slice(-12).padStart(12, "0")}`;
    const isMultipart = bytes > 5 * 1024 * 1024;
    const isAudio = kind === "audio";
    mockMediaLibrary.set(mediaId, {
      id: mediaId,
      kind,
      status: "pending",
      mime,
      bytes,
      sha256: sha,
      duration_ms: isAudio ? 9000 : null,
      width: isAudio ? null : 1200,
      height: isAudio ? null : 900,
      blurhash: isAudio ? null : "LEHV6nWB2yk8pyo0adR*.7kCMdnj",
      peaks: isAudio ? DEFAULT_PEAKS : null,
      loudness_lufs: isAudio ? -21.0 : null,
      true_peak_db: isAudio ? -1.8 : null,
      noise_score: isAudio ? 0.55 : null,
      silence_ratio: isAudio ? 0.12 : null,
      audio_fp: isAudio ? `fp-${mediaId.slice(-6)}` : null,
      variants: [
        {
          role: isAudio ? "audio_aac" : "hero_jpg",
          key: `mock/${mediaId}`,
          bytes,
          mime,
          url: isAudio ? "/fixtures/step-sample.wav" : undefined,
        },
      ],
      quality_report: isAudio
        ? {
            warnings: ["Clip slightly quiet (-21 LUFS). Normalize or denoise for kitchen playback."],
          }
        : { warnings: [] },
    });

    if (isMultipart) {
      return HttpResponse.json(
        {
          media_id: mediaId,
          upload_mode: "multipart",
          deduped: false,
          upload_id: `upl-${mediaId.slice(-6)}`,
          parts: [
            { partNumber: 1, url: `/api/v1/mock-upload/${mediaId}?part=1` },
            { partNumber: 2, url: `/api/v1/mock-upload/${mediaId}?part=2` },
          ],
          expires_in: 900,
        },
        { status: 201 },
      );
    }

    return HttpResponse.json(
      {
        media_id: mediaId,
        upload_mode: "single",
        deduped: false,
        put_url: `/api/v1/mock-upload/${mediaId}`,
        expires_in: 900,
      },
      { status: 201 },
    );
  }),

  http.put("*/v1/mock-upload/:id", ({ params, request }) => {
    if (getScenarioMode(request) === "errors" || request.headers.get("x-mock-fail") === "1") {
      return problemJson(500, "UPLOAD_ERROR", "Simulated upload error", "Try again.");
    }
    const id = String(params.id ?? "");
    const rec = mockMediaLibrary.get(id);
    if (rec) rec.status = "uploaded";
    return new HttpResponse(null, {
      status: 200,
      headers: { ETag: `"etag-${id.slice(-6)}"` },
    });
  }),

  http.post("*/v1/media/:id/complete", ({ params, request }) => {
    const user = getAuthenticatedUser(request);
    if (!user) {
      return problemJson(401, "UNAUTHORIZED", "Authentication required", "Log in to continue.");
    }
    const id = String(params.id ?? "");
    const existing = mockMediaLibrary.get(id);
    if (!existing) {
      return HttpResponse.json({
        id,
        kind: "image",
        status: "ready",
        mime: "image/jpeg",
        bytes: 1024,
        sha256: `sha-${id}`,
        duration_ms: null,
        width: 800,
        height: 600,
        blurhash: null,
        peaks: null,
        loudness_lufs: null,
        true_peak_db: null,
        noise_score: null,
        silence_ratio: null,
        audio_fp: null,
        variants: [],
        quality_report: null,
      });
    }
    existing.status = "ready";
    return HttpResponse.json(existing);
  }),

  http.get("*/v1/media/:id", ({ params }) => {
    const id = String(params.id ?? "");
    const existing = mockMediaLibrary.get(id);
    if (!existing) {
      return problemJson(404, "MEDIA_NOT_FOUND", "Media not found", "Media item not found.");
    }
    return HttpResponse.json(existing);
  }),

  http.post("*/v1/media/:id/denoise", ({ params, request }) => {
    const user = getAuthenticatedUser(request);
    if (!user) {
      return problemJson(401, "UNAUTHORIZED", "Authentication required", "Log in to continue.");
    }
    const id = String(params.id ?? "");
    const existing = mockMediaLibrary.get(id);
    if (!existing) {
      return problemJson(404, "MEDIA_NOT_FOUND", "Media not found", "Media item not found.");
    }
    existing.noise_score = 0.08;
    existing.loudness_lufs = -16.0;
    existing.quality_report = { warnings: [], denoised: true };
    return HttpResponse.json(existing);
  }),

  http.delete("*/v1/media/:id", ({ params, request }) => {
    const user = getAuthenticatedUser(request);
    if (!user) {
      return problemJson(401, "UNAUTHORIZED", "Authentication required", "Log in to continue.");
    }
    const id = String(params.id ?? "");
    mockMediaLibrary.delete(id);
    for (const r of mockRecipesStore) {
      for (const s of r.steps) {
        if (s.audio_media_id === id) {
          s.audio_media_id = null;
          s.audio_media = null;
        }
        s.media = s.media.filter((m) => m.media_id !== id);
      }
    }
    return HttpResponse.json({ deleted: true, id });
  }),

  http.patch("*/v1/step-media/:id", async ({ params, request }) => {
    const user = getAuthenticatedUser(request);
    if (!user || (user.role !== "creator" && user.role !== "admin")) {
      return problemJson(403, "FORBIDDEN", "Creator account required", "Creator access required.");
    }
    const id = String(params.id ?? "");
    const body = (await request.json().catch(() => ({}))) as {
      alt_text?: string;
      show_at_ms?: number;
      hide_at_ms?: number | null;
    };
    for (const r of mockRecipesStore) {
      for (const s of r.steps) {
        const sm = s.media.find((m) => m.id === id);
        if (sm) {
          if (typeof body.alt_text === "string") sm.alt_text = body.alt_text;
          if (typeof body.show_at_ms === "number") sm.show_at_ms = Math.max(0, body.show_at_ms);
          if (body.hide_at_ms !== undefined) sm.hide_at_ms = body.hide_at_ms;
          return HttpResponse.json({
            id: sm.id,
            step_id: s.id,
            media_id: sm.media_id,
            position: sm.position,
            show_at_ms: sm.show_at_ms,
            hide_at_ms: sm.hide_at_ms,
            source: sm.source,
            alt_text: sm.alt_text,
            approved: sm.approved,
            ai_generated: sm.source === "ai",
            ai_model: sm.media?.ai_model ?? null,
            ai_prompt_hash: sm.media?.ai_prompt_hash ?? null,
          });
        }
      }
    }
    return problemJson(404, "NOT_FOUND", "Step media not found", "Step media does not exist.");
  }),

  http.get("*/v1/shopping-lists", ({ request }) => {
    const user = getAuthenticatedUser(request);
    if (!user) {
      return problemJson(401, "UNAUTHORIZED", "Authentication required", "Log in to continue.");
    }
    return HttpResponse.json({ data: mockShoppingLists });
  }),

  http.post("*/v1/shopping-lists", async ({ request }) => {
    const user = getAuthenticatedUser(request);
    if (!user) {
      return problemJson(401, "UNAUTHORIZED", "Authentication required", "Log in to continue.");
    }
    const body = (await request.json().catch(() => ({}))) as { title?: string };
    const created: MockShoppingList = {
      id: `60000000-0000-4000-8000-${String(mockShoppingLists.length + 1).padStart(12, "0")}`,
      user_id: user.id,
      title: body.title?.trim() || "Shopping list",
      items: [],
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    mockShoppingLists.push(created);
    return HttpResponse.json(created, { status: 201 });
  }),

  http.get("*/v1/shopping-lists/:id", ({ params, request }) => {
    const user = getAuthenticatedUser(request);
    if (!user) {
      return problemJson(401, "UNAUTHORIZED", "Authentication required", "Log in to continue.");
    }
    const id = String(params.id ?? "");
    const list = mockShoppingLists.find((l) => l.id === id);
    if (!list) {
      return problemJson(404, "NOT_FOUND", "List not found", "Shopping list not found.");
    }
    return HttpResponse.json(list);
  }),

  http.post("*/v1/shopping-lists/:id/add-recipe", async ({ params, request }) => {
    const user = getAuthenticatedUser(request);
    if (!user) {
      return problemJson(401, "UNAUTHORIZED", "Authentication required", "Log in to continue.");
    }
    const id = String(params.id ?? "");
    const list = mockShoppingLists.find((l) => l.id === id) ?? mockShoppingLists[0]!;
    const body = (await request.json().catch(() => ({}))) as { recipe_id?: string };
    const recipe = MOCK_RECIPES.find((r) => r.id === body.recipe_id) ?? MOCK_RECIPES[0]!;
    for (const ing of recipe.ingredients) {
      list.items.push({
        id: `61000000-0000-4000-8000-${String(list.items.length + 1).padStart(12, "0")}`,
        list_id: list.id,
        canonical_id: null,
        name: ing.raw_text,
        category: "Pantry",
        quantity: ing.quantity ?? 1,
        unit_code: ing.unit_code ?? null,
        checked: false,
        source_recipe_id: recipe.id,
      });
    }
    list.updated_at = new Date().toISOString();
    return HttpResponse.json(list);
  }),

  http.post("*/v1/shopping-lists/:id/items", async ({ params, request }) => {
    const user = getAuthenticatedUser(request);
    if (!user) {
      return problemJson(401, "UNAUTHORIZED", "Authentication required", "Log in to continue.");
    }
    const id = String(params.id ?? "");
    const list = mockShoppingLists.find((l) => l.id === id) ?? mockShoppingLists[0]!;
    const body = (await request.json().catch(() => ({}))) as {
      items?: Array<{ name: string; quantity?: number | null; unit_code?: string | null; category?: string; source_recipe_id?: string | null }>;
    };
    const added = (body.items ?? []).map((item, idx) => ({
      id: `61000000-0000-4000-8000-${String(list.items.length + idx + 1).padStart(12, "0")}`,
      list_id: list.id,
      canonical_id: null,
      name: item.name,
      category: item.category ?? "General",
      quantity: item.quantity ?? 1,
      unit_code: item.unit_code ?? null,
      checked: false,
      source_recipe_id: item.source_recipe_id ?? null,
    }));
    list.items.push(...added);
    list.updated_at = new Date().toISOString();
    return HttpResponse.json(list);
  }),

  http.patch("*/v1/shopping-lists/:id/items/:itemId", async ({ params, request }) => {
    const user = getAuthenticatedUser(request);
    if (!user) {
      return problemJson(401, "UNAUTHORIZED", "Authentication required", "Log in to continue.");
    }
    const id = String(params.id ?? "");
    const itemId = String(params.itemId ?? "");
    const list = mockShoppingLists.find((l) => l.id === id);
    if (!list) {
      return problemJson(404, "NOT_FOUND", "List not found", "Shopping list not found.");
    }
    const body = (await request.json().catch(() => ({}))) as Partial<MockShoppingListItem>;
    list.items = list.items.map((it) => (it.id === itemId ? { ...it, ...body } : it));
    list.updated_at = new Date().toISOString();
    return HttpResponse.json(list);
  }),

  http.post("*/v1/shopping-lists/:id/merge", ({ params, request }) => {
    const user = getAuthenticatedUser(request);
    if (!user) {
      return problemJson(401, "UNAUTHORIZED", "Authentication required", "Log in to continue.");
    }
    const id = String(params.id ?? "");
    const list = mockShoppingLists.find((l) => l.id === id);
    if (!list) {
      return problemJson(404, "NOT_FOUND", "List not found", "Shopping list not found.");
    }
    const grouped = new Map<string, MockShoppingListItem>();
    const mergedLog: string[] = [];
    for (const item of list.items) {
      const key = `${item.name.trim().toLowerCase()}::${(item.unit_code ?? "").toLowerCase()}`;
      const existing = grouped.get(key);
      if (existing) {
        const sumQty = (existing.quantity ?? 0) + (item.quantity ?? 0);
        existing.quantity = sumQty > 0 ? sumQty : existing.quantity;
        mergedLog.push(`${existing.name} -> ${existing.quantity ?? ""} ${existing.unit_code ?? ""}`.trim());
      } else {
        grouped.set(key, { ...item });
      }
    }
    list.items = Array.from(grouped.values());
    list.updated_at = new Date().toISOString();
    return HttpResponse.json({ list, merged_count: mergedLog.length, merged_items: mergedLog });
  }),

  http.post("*/v1/shopping-lists/:id/clear-checked", ({ params, request }) => {
    const user = getAuthenticatedUser(request);
    if (!user) {
      return problemJson(401, "UNAUTHORIZED", "Authentication required", "Log in to continue.");
    }
    const id = String(params.id ?? "");
    const list = mockShoppingLists.find((l) => l.id === id);
    if (!list) {
      return problemJson(404, "NOT_FOUND", "List not found", "Shopping list not found.");
    }
    list.items = list.items.filter((i) => !i.checked);
    list.updated_at = new Date().toISOString();
    return HttpResponse.json(list);
  }),

  http.get("*/v1/feed/continue-cooking", ({ request }) => {
    const user = getAuthenticatedUser(request);
    if (!user) {
      return problemJson(401, "UNAUTHORIZED", "Authentication required", "Log in to continue.");
    }
    const data = mockOpenCookingSessions
      .map((s) => {
        const recipe = MOCK_RECIPES.find((r) => r.id === s.recipe_id);
        if (!recipe) return null;
        return {
          session_id: s.session_id,
          recipe: toRecipeSummary(recipe),
          current_step: s.current_step,
          total_steps: recipe.steps.length,
          servings: s.servings,
          device_id: "web-browser",
          updated_at: new Date().toISOString(),
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
    return HttpResponse.json({ data });
  }),

  http.get("*/v1/feed", ({ request }) => {
    const user = getAuthenticatedUser(request);
    if (!user) {
      return problemJson(401, "UNAUTHORIZED", "Authentication required", "Log in to continue.");
    }
    const url = new URL(request.url);
    if (url.searchParams.get("empty") === "1") {
      return HttpResponse.json({
        continue_cooking: [],
        data: [],
        next_cursor: null,
        diversity_lambda: 0.7,
        applied_filters: { avoid_allergens: mockAvoidAllergens, diets: [] },
      });
    }
    const offset = Number(url.searchParams.get("cursor") ?? "0") || 0;
    const limit = Math.max(1, Math.min(20, Number(url.searchParams.get("limit") ?? "4") || 4));
    const list = publicPublished();
    const slice = list.slice(offset, offset + limit);
    const nextCursor = offset + limit < list.length ? String(offset + limit) : null;
    const reasons = [
      "matches_your_taste",
      "followed_creator",
      "high_cook_through",
      "trending_discovery",
    ] as const;

    const continueCooking = mockOpenCookingSessions
      .map((s) => {
        const recipe = MOCK_RECIPES.find((r) => r.id === s.recipe_id);
        if (!recipe) return null;
        return {
          session_id: s.session_id,
          recipe: toRecipeSummary(recipe),
          current_step: s.current_step,
          total_steps: recipe.steps.length,
          servings: s.servings,
          device_id: "web-browser",
          updated_at: new Date().toISOString(),
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    return HttpResponse.json({
      continue_cooking: continueCooking,
      data: slice.map((r, idx) => ({
        recipe: toRecipeSummary(r),
        relevance_score: Number((0.96 - (offset + idx) * 0.04).toFixed(2)),
        mmr_score: Number((0.91 - (offset + idx) * 0.03).toFixed(2)),
        reason: reasons[(offset + idx) % reasons.length]!,
      })),
      next_cursor: nextCursor,
      diversity_lambda: 0.7,
      applied_filters: { avoid_allergens: mockAvoidAllergens, diets: [] },
    });
  }),

  http.get("*/v1/explore/categories", () => {
    const items = publicPublished();
    const countBy = (arr: string[]) => {
      const map = new Map<string, number>();
      for (const v of arr) map.set(v, (map.get(v) ?? 0) + 1);
      return Array.from(map.entries()).map(([slug, recipe_count]) => ({
        slug,
        name: slug.replace(/-/g, " ").replace(/\b\w/g, (m) => m.toUpperCase()),
        recipe_count,
      }));
    };
    const cuisinesMap = new Map<string, { slug: string; name: string; recipe_count: number }>();
    for (const r of items) {
      if (r.cuisine) {
        const cur = cuisinesMap.get(r.cuisine.slug);
        cuisinesMap.set(r.cuisine.slug, {
          slug: r.cuisine.slug,
          name: r.cuisine.name,
          recipe_count: (cur?.recipe_count ?? 0) + 1,
        });
      }
    }
    return HttpResponse.json({
      cuisines: Array.from(cuisinesMap.values()),
      diets: countBy(items.flatMap((r) => r.diets)),
      tags: countBy(
        items.flatMap((r) => r.tags.map((t) => (typeof t === "string" ? t : t?.slug ?? t?.name ?? ""))).filter(Boolean),
      ),
    });
  }),

  http.get("*/v1/trending", ({ request }) => {
    const url = new URL(request.url);
    const windowVal = (url.searchParams.get("window") ?? "7d") as "24h" | "7d" | "30d" | "all";
    const cuisine = url.searchParams.get("cuisine");
    const diet = url.searchParams.get("diet");
    const offset = Number(url.searchParams.get("cursor") ?? "0") || 0;
    const limit = Math.max(1, Math.min(20, Number(url.searchParams.get("limit") ?? "4") || 4));

    const filtered = publicPublished().filter((r) => {
      if (cuisine && r.cuisine?.slug !== cuisine) return false;
      if (diet && !r.diets.includes(diet)) return false;
      return true;
    });
    const slice = filtered.slice(offset, offset + limit);
    const nextCursor = offset + limit < filtered.length ? String(offset + limit) : null;

    return HttpResponse.json({
      data: slice.map((r, idx) => ({
        recipe: toRecipeSummary(r),
        score: Number((98 - (offset + idx) * 4.5).toFixed(1)),
        cook_through_rate: 0.78,
        raw_completion_rate: 0.84,
        stats: {
          views: 1200 - (offset + idx) * 90,
          cooks_started: 260,
          cooks_completed: 205,
          likes: 180 + (r.id === "20000000-0000-4000-8000-000000000001" ? 40 : 0),
          saves: 145,
          ratings_count: 19,
          ratings_avg: 4.8,
        },
      })),
      next_cursor: nextCursor,
      window: windowVal,
      applied_filters: { avoid_allergens: mockAvoidAllergens, diets: diet ? [diet] : [] },
    });
  }),

  http.get("*/v1/users/:handle", ({ params }) => {
    const handle = String(params.handle ?? "").toLowerCase();
    const user = Array.from(mockUsersByEmail.values()).find(
      (u) => u.handle.toLowerCase() === handle || u.id === params.handle,
    );
    if (!user) {
      return problemJson(404, "NOT_FOUND", "User not found", "No cook matches that handle.");
    }
    return HttpResponse.json({
      id: user.id,
      handle: user.handle,
      display_name: user.display_name,
      bio:
        user.role === "creator"
          ? "Audio-first South Asian and quick weeknight kitchen stories."
          : "Cooking along by voice every evening.",
      avatar_media_id: null,
      country: "PK",
      role: user.role,
      followers_count: (user.role === "creator" ? 1240 : 18) + (followedUserIds.has(user.id) ? 1 : 0),
      following_count: 24,
      creator:
        user.role === "creator" || user.role === "admin"
          ? { channel_name: `${user.display_name} Kitchen`, verified: true }
          : null,
    });
  }),

  http.get("*/v1/creators/:id/recipes", ({ params, request }) => {
    const creatorId = String(params.id ?? "");
    const offset = Number(new URL(request.url).searchParams.get("cursor") ?? "0") || 0;
    const limit = 12;
    const list = publicPublished().filter((r) => r.creator.id === creatorId);
    const slice = list.slice(offset, offset + limit);
    const creatorUser = Array.from(mockUsersByEmail.values()).find((u) => u.id === creatorId);
    return HttpResponse.json({
      creator: creatorUser
        ? { id: creatorUser.id, handle: creatorUser.handle, display_name: creatorUser.display_name }
        : { id: creatorId, handle: MOCK_USERS.creator.handle, display_name: MOCK_USERS.creator.display_name },
      data: slice.map((r) => toRecipeSummary(r)),
      next_cursor: offset + limit < list.length ? String(offset + limit) : null,
    });
  }),

  http.get("*/v1/users/:handle/cookbooks", ({ params }) => {
    const handle = String(params.handle ?? "").toLowerCase();
    const user = Array.from(mockUsersByEmail.values()).find((u) => u.handle.toLowerCase() === handle);
    const publicBooks = mockCookbooks.filter(
      (b) => b.owner_id === user?.id && b.visibility === "public",
    );
    return HttpResponse.json({ data: publicBooks });
  }),

  http.get("*/v1/cooking-sessions", ({ request }) => {
    const user = getAuthenticatedUser(request);
    if (!user) {
      return problemJson(401, "UNAUTHORIZED", "Authentication required", "Log in to continue.");
    }
    const includeHistory = new URL(request.url).searchParams.get("include_history") === "1";
    const openRows = mockOpenCookingSessions.map((s) => {
      const r = MOCK_RECIPES.find((rec) => rec.id === s.recipe_id) ?? MOCK_RECIPES[0]!;
      return {
        id: s.session_id,
        user_id: user.id,
        recipe_id: s.recipe_id,
        version_id: "80000000-0000-4000-8000-000000000001",
        version_no: 1,
        status: "open" as const,
        servings: s.servings,
        current_step: s.current_step,
        device_id: "web-browser",
        state: { timers: [], checked_ingredients: [], notes: "" },
        recipe_snapshot: includeHistory ? toRecipeSummary(r) : null,
        started_at: new Date().toISOString(),
        completed_at: null,
        abandoned_at: null,
        updated_at: new Date().toISOString(),
      };
    });

    if (!includeHistory) {
      return HttpResponse.json({ data: openRows, next_cursor: null });
    }

    const rCompleted = MOCK_RECIPES[0]!;
    const rAbandoned = MOCK_RECIPES[1]!;
    const historyRows = [
      ...openRows,
      {
        id: "40000000-0000-4000-8000-000000000901",
        user_id: user.id,
        recipe_id: rCompleted.id,
        version_id: rCompleted.current_version_id,
        version_no: rCompleted.version_no ?? 1,
        status: "completed" as const,
        servings: 4,
        current_step: rCompleted.steps.length,
        device_id: "web-browser",
        state: { timers: [], checked_ingredients: [], notes: "" },
        recipe_snapshot: toRecipeSummary(rCompleted),
        started_at: "2026-12-06T16:00:00.000Z",
        completed_at: "2026-12-06T16:35:00.000Z",
        abandoned_at: null,
        updated_at: "2026-12-06T16:35:00.000Z",
      },
      {
        id: "40000000-0000-4000-8000-000000000902",
        user_id: user.id,
        recipe_id: rAbandoned.id,
        version_id: rAbandoned.current_version_id,
        version_no: rAbandoned.version_no ?? 1,
        status: "abandoned" as const,
        servings: 2,
        current_step: 1,
        device_id: "web-browser",
        state: { timers: [], checked_ingredients: [], notes: "" },
        recipe_snapshot: toRecipeSummary(rAbandoned),
        started_at: "2026-12-05T11:00:00.000Z",
        completed_at: null,
        abandoned_at: "2026-12-05T11:05:00.000Z",
        updated_at: "2026-12-05T11:05:00.000Z",
      },
    ];
    return HttpResponse.json({ data: historyRows, next_cursor: null });
  }),

  http.post("*/v1/cooking-sessions", async ({ request }) => {
    const user = getAuthenticatedUser(request);
    if (!user) {
      return problemJson(401, "UNAUTHORIZED", "Authentication required", "Log in to continue.");
    }
    const body = (await request.json()) as {
      recipe_id: string;
      version_id?: string;
      servings?: number;
      device_id: string;
    };
    const existing = mockOpenCookingSessions.find((s) => s.recipe_id === body.recipe_id);
    const id = existing?.session_id ?? `40000000-0000-4000-8000-${String(Date.now()).slice(-12).padStart(12, "0")}`;
    if (!existing) {
      mockOpenCookingSessions.push({
        session_id: id,
        recipe_id: body.recipe_id,
        current_step: 1,
        servings: body.servings ?? 4,
      });
    }
    return HttpResponse.json(
      {
        id,
        user_id: user.id,
        recipe_id: body.recipe_id,
        version_id: body.version_id ?? "80000000-0000-4000-8000-000000000001",
        version_no: 1,
        status: "open" as const,
        servings: body.servings ?? existing?.servings ?? 4,
        current_step: existing?.current_step ?? 1,
        device_id: body.device_id,
        state: { timers: [], checked_ingredients: [], notes: "" },
        recipe_snapshot: null,
        started_at: new Date().toISOString(),
        completed_at: null,
        abandoned_at: null,
        updated_at: new Date().toISOString(),
      },
      { status: 201 },
    );
  }),

  http.get("*/v1/cooking-sessions/:id", ({ params, request }) => {
    const user = getAuthenticatedUser(request);
    if (!user) {
      return problemJson(401, "UNAUTHORIZED", "Authentication required", "Log in to continue.");
    }
    const id = String(params.id ?? "");
    const existing = mockOpenCookingSessions.find((s) => s.session_id === id);
    if (!existing) {
      return problemJson(404, "NOT_FOUND", "Session not found", "Cooking session not found.");
    }
    return HttpResponse.json({
      id: existing.session_id,
      user_id: user.id,
      recipe_id: existing.recipe_id,
      version_id: "80000000-0000-4000-8000-000000000001",
      version_no: 1,
      status: "open" as const,
      servings: existing.servings,
      current_step: existing.current_step,
      device_id: "web-browser",
      state: { timers: [], checked_ingredients: [], notes: "" },
      recipe_snapshot: null,
      started_at: new Date().toISOString(),
      completed_at: null,
      abandoned_at: null,
      updated_at: new Date().toISOString(),
    });
  }),

  http.put("*/v1/cooking-sessions/:id", async ({ params, request }) => {
    const user = getAuthenticatedUser(request);
    if (!user) {
      return problemJson(401, "UNAUTHORIZED", "Authentication required", "Log in to continue.");
    }
    const id = String(params.id ?? "");
    const body = (await request.json()) as {
      recipe_id?: string;
      current_step?: number;
      servings?: number;
      device_id?: string;
      abandon?: boolean;
      state?: {
        timers?: Array<{ id: string; label: string; duration_seconds: number; started_at: string; paused_at?: string }>;
        checked_ingredients?: string[];
        notes?: string;
      };
    };
    const existing = mockOpenCookingSessions.find((s) => s.session_id === id);
    if (existing) {
      if (body.current_step !== undefined) existing.current_step = body.current_step;
      if (body.servings !== undefined) existing.servings = body.servings;
      if (body.abandon) {
        mockOpenCookingSessions = mockOpenCookingSessions.filter((s) => s.session_id !== id);
      }
    }
    return HttpResponse.json({
      id,
      user_id: user.id,
      recipe_id: body.recipe_id ?? existing?.recipe_id ?? MOCK_RECIPES[0]!.id,
      version_id: "80000000-0000-4000-8000-000000000001",
      version_no: 1,
      status: body.abandon ? ("abandoned" as const) : ("open" as const),
      servings: body.servings ?? existing?.servings ?? 4,
      current_step: body.current_step ?? existing?.current_step ?? 1,
      device_id: body.device_id ?? "web-browser",
      state: {
        timers: body.state?.timers ?? [],
        checked_ingredients: body.state?.checked_ingredients ?? [],
        notes: body.state?.notes ?? "",
      },
      recipe_snapshot: null,
      started_at: new Date().toISOString(),
      completed_at: null,
      abandoned_at: body.abandon ? new Date().toISOString() : null,
      updated_at: new Date().toISOString(),
    });
  }),

  http.post("*/v1/cooking-sessions/:id/complete", async ({ params, request }) => {
    const user = getAuthenticatedUser(request);
    if (!user) {
      return problemJson(401, "UNAUTHORIZED", "Authentication required", "Log in to continue.");
    }
    const id = String(params.id ?? "");
    const existing = mockOpenCookingSessions.find((s) => s.session_id === id);
    mockOpenCookingSessions = mockOpenCookingSessions.filter((s) => s.session_id !== id);
    return HttpResponse.json({
      id,
      user_id: user.id,
      recipe_id: existing?.recipe_id ?? MOCK_RECIPES[0]!.id,
      version_id: "80000000-0000-4000-8000-000000000001",
      version_no: 1,
      status: "completed" as const,
      servings: existing?.servings ?? 4,
      current_step: existing?.current_step ?? 1,
      device_id: "web-browser",
      state: { timers: [], checked_ingredients: [], notes: "" },
      recipe_snapshot: null,
      started_at: new Date().toISOString(),
      completed_at: new Date().toISOString(),
      abandoned_at: null,
      updated_at: new Date().toISOString(),
    });
  }),

  http.get("*/v1/recipes/:idOrSlug/transcript", ({ params }) => {
    const key = String(params.idOrSlug ?? "");
    const found = MOCK_RECIPES.find((r) => r.id === key || r.slug === key || r.short_id === key);
    return HttpResponse.json({
      id: "81000000-0000-4000-8000-000000000001",
      media_id: found?.steps[0]?.audio_media_id ?? "82000000-0000-4000-8000-000000000001",
      recipe_id: found?.id ?? null,
      language: "en",
      raw_text: "Listen closely as each step develops aroma and texture in the pan.",
      display_text: "Listen closely as each step develops aroma and texture in the pan.",
      words: [
        { w: "Listen", start_ms: 0, end_ms: 400, conf: 0.99 },
        { w: "closely", start_ms: 400, end_ms: 900, conf: 0.99 },
        { w: "as", start_ms: 900, end_ms: 1200, conf: 0.99 },
        { w: "each", start_ms: 1200, end_ms: 1600, conf: 0.99 },
        { w: "step", start_ms: 1600, end_ms: 2100, conf: 0.99 },
      ],
      provider: "mock",
      model: "mock-stt-v1",
      version: 1,
      created_at: new Date().toISOString(),
    });
  }),

  http.post("*/v1/reports", async ({ request }) => {
    const user = getAuthenticatedUser(request);
    if (!user) {
      return problemJson(401, "UNAUTHORIZED", "Authentication required", "Log in to continue.");
    }
    const body = (await request.json()) as { target_kind: "recipe"; target_id: string; reason: string };
    return HttpResponse.json(
      {
        id: "79000000-0000-4000-8000-000000000001",
        target_kind: body.target_kind,
        target_id: body.target_id,
        reporter_id: user.id,
        source: "user_report" as const,
        reason: body.reason,
        categories: [],
        confidence_score: 0.5,
        verdict: "pending" as const,
        resolution_note: "",
        resolved_by: null,
        resolved_at: null,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
      { status: 201 },
    );
  }),

  http.get("*/v1/recipes/:idOrSlug/offline-pack", ({ params, request }) => {
    const key = String(params.idOrSlug ?? "");
    const found = MOCK_RECIPES.find((r) => r.id === key || r.slug === key || r.short_id === key);
    if (!found) {
      return problemJson(404, "NOT_FOUND", "Recipe not found", "Could not build offline pack.");
    }
    const url = new URL(request.url);
    const tier = url.searchParams.get("tier") === "lite" ? "lite" : "standard";
    const versionOverride = mockLatestVersionOverrides.get(found.id);
    const versionNo = versionOverride?.versionNo ?? found.version_no ?? 1;
    const corrupt = url.searchParams.get("corrupt") === "1" || mockOfflineCorruptOnce;
    if (mockOfflineCorruptOnce) {
      mockOfflineCorruptOnce = false;
    }

    return HttpResponse.json({
      recipe_id: found.id,
      version_id: found.current_version_id ?? "80000000-0000-4000-8000-000000000001",
      version_no: versionNo,
      etag: `"offline-${found.id}-v${versionNo}-${tier}"`,
      schema_version: 1,
      tier,
      total_bytes: tier === "lite" ? STEP_SAMPLE_WAV_BYTES : STEP_SAMPLE_WAV_BYTES * 2,
      cache_hit: false,
      data: {
        recipe_id: found.id,
        title: found.title,
        ingredients: found.ingredients,
        steps: found.steps,
        cues: found.steps.flatMap((s) => s.cues ?? []),
        timings: {
          active_min: found.active_min,
          total_min: found.total_min,
        },
        faq: [],
        rescue_tips: [],
        recipe_detail: found,
      },
      assets: [
        {
          id: "85000000-0000-4000-8000-000000000001",
          role: "step_audio",
          kind: "audio" as const,
          url: "/fixtures/step-sample.wav",
          bytes: STEP_SAMPLE_WAV_BYTES,
          sha256: corrupt ? "0".repeat(64) : STEP_SAMPLE_WAV_SHA256,
          mime: "audio/wav",
        },
      ],
    });
  }),

  http.post("*/v1/offline/check", async ({ request }) => {
    const items = (await request.json().catch(() => [])) as Array<{
      recipe_id: string;
      version_no: number;
    }>;
    const updates: Array<{
      recipe_id: string;
      downloaded_version_no: number;
      latest_version_no: number;
      latest_version_id: string;
      changelog: string;
      changelogs: Array<{ version_no: number; changelog: string; created_at: string }>;
      updated_at: string;
    }> = [];
    const up_to_date: string[] = [];

    for (const item of items) {
      const found = MOCK_RECIPES.find((r) => r.id === item.recipe_id);
      const override = mockLatestVersionOverrides.get(item.recipe_id);
      const latestVersion = override?.versionNo ?? found?.version_no ?? 1;
      if (latestVersion > item.version_no) {
        const changelog = override?.changelog ?? "Updated step cues and timing hints.";
        updates.push({
          recipe_id: item.recipe_id,
          downloaded_version_no: item.version_no,
          latest_version_no: latestVersion,
          latest_version_id: found?.current_version_id ?? "80000000-0000-4000-8000-000000000099",
          changelog,
          changelogs: [
            {
              version_no: latestVersion,
              changelog,
              created_at: new Date().toISOString(),
            },
          ],
          updated_at: new Date().toISOString(),
        });
      } else {
        up_to_date.push(item.recipe_id);
      }
    }
    return HttpResponse.json({ updates, up_to_date });
  }),

  http.get("*/v1/offline/downloads", () =>
    HttpResponse.json({ data: mockOfflineDownloads }),
  ),

  http.post("*/v1/offline/downloads", async ({ request }) => {
    const body = (await request.json().catch(() => ({}))) as {
      recipe_id?: string;
      version_id?: string;
      tier?: "lite" | "standard";
      device_id?: string;
    };
    const record = {
      id: `86000000-0000-4000-8000-${Date.now().toString().slice(-12)}`,
      recipe_id: body.recipe_id ?? MOCK_RECIPES[0]!.id,
      version_id: body.version_id ?? "80000000-0000-4000-8000-000000000001",
      tier: (body.tier === "lite" ? "lite" : "standard") as "lite" | "standard",
      device_id: body.device_id ?? "web-browser",
      downloaded_at: new Date().toISOString(),
    };
    mockOfflineDownloads = [
      record,
      ...mockOfflineDownloads.filter((d) => d.recipe_id !== record.recipe_id),
    ];
    return HttpResponse.json(
      { ...record, total_downloads: mockOfflineDownloads.length },
      { status: 201 },
    );
  }),

  http.delete("*/v1/offline/downloads/:id", ({ params }) => {
    const id = String(params.id ?? "");
    mockOfflineDownloads = mockOfflineDownloads.filter((d) => d.id !== id && d.recipe_id !== id);
    return HttpResponse.json({ deleted: true, id });
  }),

  http.post("*/v1/offline/events", async ({ request }) => {
    const body = (await request.json().catch(() => ({}))) as {
      events?: Array<{
        id: string;
        session_id: string;
        recipe_id: string;
        type: string;
        current_step?: number;
        servings?: number;
      }>;
    };
    const events = body.events ?? [];
    const accepted: string[] = [];
    const syncedSessions = new Set<string>();
    for (const ev of events) {
      accepted.push(ev.id);
      syncedSessions.add(ev.session_id);
      const existing = mockOpenCookingSessions.find((s) => s.session_id === ev.session_id);
      if (existing) {
        if (ev.current_step !== undefined) existing.current_step = ev.current_step;
        if (ev.servings !== undefined) existing.servings = ev.servings;
      } else {
        mockOpenCookingSessions.push({
          session_id: ev.session_id,
          recipe_id: ev.recipe_id,
          current_step: ev.current_step ?? 1,
          servings: ev.servings ?? 4,
        });
      }
    }
    return HttpResponse.json({
      accepted_count: accepted.length,
      rejected_count: 0,
      accepted,
      rejected: [],
      synced_session_ids: Array.from(syncedSessions),
    });
  }),

  http.post("*/v1/ai/estimate", async ({ request }) => {
    const user = getAuthenticatedUser(request);
    if (!user) {
      return problemJson(401, "UNAUTHORIZED", "Authentication required", "Log in to continue.");
    }
    const body = (await request.json().catch(() => ({}))) as {
      duration_ms?: number;
      include_structure?: boolean;
      include_images?: boolean;
      include_sfx?: boolean;
      estimated_images?: number;
    };
    const transcribe = Math.max(1, Math.round((body.duration_ms ?? 60_000) / 60_000));
    const structure = body.include_structure === false ? 0 : 2;
    const images = body.include_images === false ? 0 : (body.estimated_images ?? 2) * 2;
    const sfx = body.include_sfx === false ? 0 : 1;
    const estimated_credits = transcribe + structure + images + sfx;
    const balance = user.role === "creator" || user.role === "admin" ? mockCreatorProfile.ai_credits_balance : 15;
    const sufficient = getScenarioMode(request) !== "quota" && balance >= estimated_credits;

    return HttpResponse.json({
      estimated_credits,
      estimated_cost_usd: Number((estimated_credits * 0.0025).toFixed(4)),
      breakdown: { transcribe, structure, images, sfx },
      balance,
      sufficient,
      daily_budget_remaining_usd: 4.88,
      budget_ok: true,
    });
  }),

  http.post("*/v1/recipes/:idOrSlug/ai/build", async ({ params, request }) => {
    const user = getAuthenticatedUser(request);
    if (!user || (user.role !== "creator" && user.role !== "admin")) {
      return problemJson(403, "FORBIDDEN", "Creator account required", "Creator access required.");
    }
    const key = String(params.idOrSlug ?? "");
    const found = mockRecipesStore.find((r) => r.id === key || r.slug === key || r.short_id === key);
    if (!found || found.status === "removed") {
      return problemJson(404, "RECIPE_NOT_FOUND", "Recipe not found", "Recipe does not exist.");
    }
    const body = (await request.json().catch(() => ({}))) as {
      audio_media_id?: string;
      steps?: AiStageKind[];
      duration_ms?: number;
      estimated_images?: number;
      cache_key?: string;
    };
    const requestedStages: AiStageKind[] =
      Array.isArray(body.steps) && body.steps.length > 0 ? body.steps : DEFAULT_AI_STAGES;
    const costCredits = Math.max(2, requestedStages.length);
    if (getScenarioMode(request) === "quota" || mockCreatorProfile.ai_credits_balance < costCredits) {
      return problemJson(402, "QUOTA_EXCEEDED", "Credits exhausted", "Out of monthly AI credits.");
    }

    mockCreatorProfile.ai_credits_balance = Math.max(0, mockCreatorProfile.ai_credits_balance - costCredits);
    const jobId = `90000000-0000-4000-8000-${String(Date.now()).slice(-12).padStart(12, "0")}`;
    const nowIso = new Date().toISOString();
    mockAiLedger.unshift({
      id: `89000000-0000-4000-8000-${String(Date.now()).slice(-12).padStart(12, "0")}`,
      job_id: jobId,
      credits: -costCredits,
      cost_micro_usd: costCredits * 2500,
      reason: `AI build — ${found.title}`,
      created_at: nowIso,
    });

    const job: MockAiJobRecord = {
      id: jobId,
      recipe_id: found.id,
      owner_id: user.id,
      kind: "build",
      status: "queued",
      progress: 0,
      parent_job_id: null,
      input: body,
      output: null,
      error: null,
      attempts: 1,
      cost_micro_usd: costCredits * 2500,
      credits_charged: costCredits,
      provider: "mock",
      model: "mock-studio-v1",
      cache_key: body.cache_key ?? null,
      started_at: nowIso,
      finished_at: null,
      created_at: nowIso,
      updated_at: nowIso,
      pollCount: 0,
      simulatePartialFail: body.cache_key === "partial-fail",
      children: requestedStages.map((stage, idx) => ({
        id: `${jobId.slice(0, 34)}${String(idx + 1).padStart(2, "0")}`,
        recipe_id: found.id,
        owner_id: user.id,
        kind: stage,
        status: "queued",
        progress: 0,
        parent_job_id: jobId,
        input: {},
        output: null,
        error: null,
        attempts: 1,
        cost_micro_usd: 2500,
        credits_charged: 1,
        provider: "mock",
        model: "mock-studio-v1",
        cache_key: null,
        started_at: null,
        finished_at: null,
        created_at: nowIso,
        updated_at: nowIso,
      })),
    };
    mockAiJobs.set(jobId, job);
    return HttpResponse.json(job, { status: 202 });
  }),

  http.get("*/v1/recipes/:idOrSlug/ai/jobs", ({ params }) => {
    const key = String(params.idOrSlug ?? "");
    const found = mockRecipesStore.find((r) => r.id === key || r.slug === key || r.short_id === key);
    const list = Array.from(mockAiJobs.values()).filter(
      (j) => j.recipe_id === (found?.id ?? key),
    );
    return HttpResponse.json({ data: list });
  }),

  http.get("*/v1/ai/jobs/:id", ({ params }) => {
    const job = mockAiJobs.get(String(params.id ?? ""));
    if (!job) {
      return problemJson(404, "JOB_NOT_FOUND", "Job not found", "AI job does not exist.");
    }
    if (job.status === "queued" || job.status === "running") {
      job.pollCount += 1;
      if (job.pollCount === 1) {
        job.status = "running";
        job.progress = 50;
        const half = Math.max(1, Math.floor(job.children.length / 2));
        job.children.forEach((ch, idx) => {
          ch.status = idx < half ? "succeeded" : "running";
          ch.progress = idx < half ? 100 : 40;
        });
      } else if (job.simulatePartialFail) {
        job.simulatePartialFail = false;
        job.status = "failed";
        job.progress = 75;
        job.error = { code: "PARTIAL_STAGE_FAIL", message: "Image generation timed out." };
        job.children.forEach((ch) => {
          if (ch.kind === "gen_images") {
            ch.status = "failed";
            ch.progress = 30;
            ch.error = { code: "IMAGE_TIMEOUT", message: "Image generation failed once." };
          } else {
            ch.status = "succeeded";
            ch.progress = 100;
          }
        });
      } else {
        job.status = "succeeded";
        job.progress = 100;
        job.finished_at = new Date().toISOString();
        job.children.forEach((ch) => {
          ch.status = "succeeded";
          ch.progress = 100;
          ch.error = null;
          ch.finished_at = job.finished_at;
        });
        const recipe = mockRecipesStore.find((r) => r.id === job.recipe_id);
        if (recipe && recipe.steps[0]) {
          const step0 = recipe.steps[0];
          if (!step0.media.some((m) => m.source === "ai")) {
            const smId = `20000000-0000-4000-8000-${String(Date.now()).slice(-12).padStart(12, "0")}`;
            const mediaId = `92000000-0000-4000-8000-${String(Date.now()).slice(-12).padStart(12, "0")}`;
            step0.media.push({
              id: smId,
              media_id: mediaId,
              position: step0.media.length + 1,
              show_at_ms: 1500,
              hide_at_ms: null,
              source: "ai",
              alt_text: `AI generated visual for ${step0.title}`,
              approved: mockCreatorProfile.auto_approve_ai_images,
              media: {
                id: mediaId,
                kind: "image",
                status: "ready",
                mime: "image/png",
                blurhash: null,
                width: 1024,
                height: 768,
                duration_ms: null,
                ai_generated: true,
                ai_model: "mock-vision-v1",
                ai_prompt_hash: "sha256:mock-v1",
                variants: [],
              },
            });
          }
          if (!step0.cues.some((c) => c.source === "ai")) {
            step0.cues.push({
              id: `86000000-0000-4000-8000-${String(Date.now()).slice(-12).padStart(12, "0")}`,
              step_id: step0.id,
              kind: "sound",
              text: "Gentle ghee crackle when spices bloom",
              at_ms: 2500,
              sfx_id: "84000000-0000-4000-8000-000000000002",
              recorded_media_id: null,
              source: "ai",
              audio_mix: { gain_db: -3, duck_db: -5 },
              approved: false,
            });
          }
          recipe.updated_at = new Date(
            Math.max(Date.now(), Date.parse(recipe.updated_at || "0") + 1),
          ).toISOString();
        }
      }
      job.updated_at = new Date().toISOString();
    }
    return HttpResponse.json(job);
  }),

  http.post("*/v1/ai/jobs/:id/retry", ({ params }) => {
    const job = mockAiJobs.get(String(params.id ?? ""));
    if (!job) {
      return problemJson(404, "JOB_NOT_FOUND", "Job not found", "AI job does not exist.");
    }
    job.status = "running";
    job.error = null;
    job.attempts += 1;
    job.simulatePartialFail = false;
    job.children.forEach((ch) => {
      if (ch.status === "failed") {
        ch.status = "running";
        ch.error = null;
      }
    });
    return HttpResponse.json(job);
  }),

  http.post("*/v1/ai/jobs/:id/cancel", ({ params }) => {
    const job = mockAiJobs.get(String(params.id ?? ""));
    if (!job) {
      return problemJson(404, "JOB_NOT_FOUND", "Job not found", "AI job does not exist.");
    }
    job.status = "cancelled";
    job.children.forEach((ch) => {
      if (ch.status === "queued" || ch.status === "running") {
        ch.status = "cancelled";
      }
    });
    return HttpResponse.json(job);
  }),

  http.get("*/v1/recipes/:idOrSlug/ai/review", ({ params }) => {
    const key = String(params.idOrSlug ?? "");
    const found = mockRecipesStore.find((r) => r.id === key || r.slug === key || r.short_id === key);
    if (!found) {
      return problemJson(404, "RECIPE_NOT_FOUND", "Recipe not found", "Recipe does not exist.");
    }
    let imagesPending = 0;
    let cuesPending = 0;
    const steps = found.steps.map((s) => {
      const media = s.media.map((m) => {
        if (m.source === "ai" && !m.approved) imagesPending += 1;
        return {
          id: m.id,
          step_id: s.id,
          media_id: m.media_id,
          position: m.position,
          show_at_ms: m.show_at_ms,
          hide_at_ms: m.hide_at_ms,
          source: m.source,
          alt_text: m.alt_text,
          approved: m.approved,
          ai_generated: m.source === "ai" || Boolean(m.media?.ai_generated),
          ai_model: m.media?.ai_model ?? null,
          ai_prompt_hash: m.media?.ai_prompt_hash ?? null,
        };
      });
      const cues = s.cues.map((c) => {
        if (c.source === "ai" && !c.approved) cuesPending += 1;
        return {
          ...c,
          needs_recording: c.kind === "sound" && !c.sfx_id && !c.recorded_media_id,
          suggestion_message: c.source === "ai" ? "Suggested from audio cues" : null,
        };
      });
      return {
        step_id: s.id,
        position: s.position,
        title: s.title,
        media,
        cues,
      };
    });

    return HttpResponse.json({
      recipe_id: found.id,
      status: found.status,
      title: found.title,
      auto_approve_ai_images: mockCreatorProfile.auto_approve_ai_images,
      images_pending: imagesPending,
      cues_pending: cuesPending,
      readiness: {
        ready_to_publish: imagesPending === 0,
        blockers:
          imagesPending > 0
            ? [
                {
                  code: "UNAPPROVED_AI_MEDIA",
                  path: "steps",
                  message: `${imagesPending} AI image(s) still need review.`,
                },
              ]
            : [],
      },
      steps,
    });
  }),

  http.post("*/v1/step-media/:id/approve", ({ params }) => {
    const id = String(params.id ?? "");
    for (const r of mockRecipesStore) {
      for (const s of r.steps) {
        const m = s.media.find((x) => x.id === id);
        if (m) {
          m.approved = true;
          r.updated_at = new Date(
            Math.max(Date.now(), Date.parse(r.updated_at || "0") + 1),
          ).toISOString();
          return HttpResponse.json({
            id: m.id,
            step_id: s.id,
            media_id: m.media_id,
            position: m.position,
            show_at_ms: m.show_at_ms,
            hide_at_ms: m.hide_at_ms,
            source: m.source,
            alt_text: m.alt_text,
            approved: true,
            ai_generated: m.source === "ai",
            ai_model: m.media?.ai_model ?? null,
            ai_prompt_hash: m.media?.ai_prompt_hash ?? null,
          });
        }
      }
    }
    return problemJson(404, "NOT_FOUND", "Step media not found", "Step media does not exist.");
  }),

  http.post("*/v1/step-media/:id/reject", ({ params }) => {
    const id = String(params.id ?? "");
    for (const r of mockRecipesStore) {
      for (const s of r.steps) {
        const before = s.media.length;
        s.media = s.media.filter((x) => x.id !== id);
        if (s.media.length !== before) {
          r.updated_at = new Date(
            Math.max(Date.now(), Date.parse(r.updated_at || "0") + 1),
          ).toISOString();
          return HttpResponse.json({ deleted: true, id });
        }
      }
    }
    return problemJson(404, "NOT_FOUND", "Step media not found", "Step media does not exist.");
  }),

  http.post("*/v1/step-media/:id/regenerate", async ({ params, request }) => {
    const id = String(params.id ?? "");
    if (mockCreatorProfile.ai_credits_balance < 2) {
      return problemJson(402, "QUOTA_EXCEEDED", "Insufficient credits", "Need 2 credits to regenerate.");
    }
    const body = (await request.json().catch(() => ({}))) as { prompt_override?: string };
    for (const r of mockRecipesStore) {
      for (const s of r.steps) {
        const m = s.media.find((x) => x.id === id);
        if (m) {
          mockCreatorProfile.ai_credits_balance -= 2;
          mockAiLedger.unshift({
            id: `89000000-0000-4000-8000-${String(Date.now()).slice(-12).padStart(12, "0")}`,
            job_id: null,
            credits: -2,
            cost_micro_usd: 5000,
            reason: `Regenerate step image (${s.title})`,
            created_at: new Date().toISOString(),
          });
          m.approved = mockCreatorProfile.auto_approve_ai_images;
          if (m.media) {
            m.media.ai_prompt_hash = `sha256:regen-${Date.now().toString(36)}`;
          }
          if (body.prompt_override?.trim()) {
            m.alt_text = `AI generated visual: ${body.prompt_override.trim()}`;
          }
          r.updated_at = new Date(
            Math.max(Date.now(), Date.parse(r.updated_at || "0") + 1),
          ).toISOString();
          return HttpResponse.json({
            id: m.id,
            step_id: s.id,
            media_id: m.media_id,
            position: m.position,
            show_at_ms: m.show_at_ms,
            hide_at_ms: m.hide_at_ms,
            source: m.source,
            alt_text: m.alt_text,
            approved: m.approved,
            ai_generated: true,
            ai_model: m.media?.ai_model ?? "mock-vision-v1",
            ai_prompt_hash: m.media?.ai_prompt_hash ?? "sha256:regen",
          });
        }
      }
    }
    return problemJson(404, "NOT_FOUND", "Step media not found", "Step media does not exist.");
  }),

  http.post("*/v1/step-media/:id/swap", async ({ params, request }) => {
    const id = String(params.id ?? "");
    const body = (await request.json().catch(() => ({}))) as { media_id?: string; alt_text?: string };
    for (const r of mockRecipesStore) {
      for (const s of r.steps) {
        const m = s.media.find((x) => x.id === id);
        if (m) {
          m.source = "creator";
          m.approved = true;
          m.media_id = body.media_id ?? m.media_id;
          if (body.alt_text) m.alt_text = body.alt_text;
          if (m.media) {
            m.media.ai_generated = false;
            m.media.ai_model = null;
            m.media.ai_prompt_hash = null;
          }
          // Real photo always wins: drop any remaining unapproved AI proposals for this step
          s.media = s.media.filter((x) => x.id === id || !(x.source === "ai" && !x.approved));
          r.updated_at = new Date(
            Math.max(Date.now(), Date.parse(r.updated_at || "0") + 1),
          ).toISOString();
          return HttpResponse.json({
            id: m.id,
            step_id: s.id,
            media_id: m.media_id,
            position: m.position,
            show_at_ms: m.show_at_ms,
            hide_at_ms: m.hide_at_ms,
            source: "creator",
            alt_text: m.alt_text,
            approved: true,
            ai_generated: false,
            ai_model: null,
            ai_prompt_hash: null,
          });
        }
      }
    }
    return problemJson(404, "NOT_FOUND", "Step media not found", "Step media does not exist.");
  }),

  http.post("*/v1/cues/:id/approve", ({ params }) => {
    const id = String(params.id ?? "");
    for (const r of mockRecipesStore) {
      for (const s of r.steps) {
        const c = s.cues.find((x) => x.id === id);
        if (c) {
          c.approved = true;
          r.updated_at = new Date(
            Math.max(Date.now(), Date.parse(r.updated_at || "0") + 1),
          ).toISOString();
          return HttpResponse.json(c);
        }
      }
    }
    return problemJson(404, "NOT_FOUND", "Cue not found", "Cue does not exist.");
  }),

  http.delete("*/v1/cues/:id", ({ params }) => {
    const id = String(params.id ?? "");
    for (const r of mockRecipesStore) {
      for (const s of r.steps) {
        const before = s.cues.length;
        s.cues = s.cues.filter((x) => x.id !== id);
        if (s.cues.length !== before) {
          r.updated_at = new Date(
            Math.max(Date.now(), Date.parse(r.updated_at || "0") + 1),
          ).toISOString();
          return HttpResponse.json({ deleted: true, id });
        }
      }
    }
    return problemJson(404, "NOT_FOUND", "Cue not found", "Cue does not exist.");
  }),

  http.post("*/v1/events", async ({ request }) => {
    const body = (await request.json().catch(() => ({}))) as { events?: unknown[] };
    const count = Array.isArray(body.events) ? body.events.length : 0;
    return HttpResponse.json(
      { accepted: count, filtered_bots: 0, daily_rows_updated: count },
      { status: 202 },
    );
  }),

  http.get("*/v1/notifications", ({ request }) => {
    const user = getAuthenticatedUser(request);
    if (!user) {
      return problemJson(401, "UNAUTHORIZED", "Authentication required", "Log in to continue.");
    }
    const url = new URL(request.url);
    const unreadOnly = url.searchParams.get("unread_only") === "true";
    const items = unreadOnly ? mockNotifications.filter((n) => !n.read_at) : mockNotifications;
    const unreadCount = mockNotifications.filter((n) => !n.read_at).length;
    return HttpResponse.json({
      data: items,
      next_cursor: null,
      unread_count: unreadCount,
    });
  }),

  http.post("*/v1/notifications/read-all", ({ request }) => {
    const user = getAuthenticatedUser(request);
    if (!user) {
      return problemJson(401, "UNAUTHORIZED", "Authentication required", "Log in to continue.");
    }
    const now = new Date().toISOString();
    let marked = 0;
    mockNotifications = mockNotifications.map((n) => {
      if (!n.read_at) marked += 1;
      return n.read_at ? n : { ...n, read_at: now };
    });
    return HttpResponse.json({ marked_read: marked });
  }),

  http.post("*/v1/notifications/:notificationId/read", ({ params, request }) => {
    const user = getAuthenticatedUser(request);
    if (!user) {
      return problemJson(401, "UNAUTHORIZED", "Authentication required", "Log in to continue.");
    }
    const id = String(params.notificationId ?? "");
    const now = new Date().toISOString();
    let updated: MockNotificationRecord | null = null;
    mockNotifications = mockNotifications.map((n) => {
      if (n.id === id) {
        updated = { ...n, read_at: n.read_at ?? now };
        return updated;
      }
      return n;
    });
    if (!updated) {
      return problemJson(404, "NOT_FOUND", "Notification not found", "No notification matched.");
    }
    return HttpResponse.json(updated);
  }),

  http.get("*/v1/notifications/preferences", ({ request }) => {
    const user = getAuthenticatedUser(request);
    if (!user) {
      return problemJson(401, "UNAUTHORIZED", "Authentication required", "Log in to continue.");
    }
    return HttpResponse.json(mockNotificationPrefs);
  }),

  http.put("*/v1/notifications/preferences", async ({ request }) => {
    const user = getAuthenticatedUser(request);
    if (!user) {
      return problemJson(401, "UNAUTHORIZED", "Authentication required", "Log in to continue.");
    }
    const body = (await request.json().catch(() => ({}))) as Partial<typeof mockNotificationPrefs>;
    mockNotificationPrefs = { ...mockNotificationPrefs, ...body };
    return HttpResponse.json(mockNotificationPrefs);
  }),

  http.get("*/v1/notifications/push-subscriptions", ({ request }) => {
    const user = getAuthenticatedUser(request);
    if (!user) {
      return problemJson(401, "UNAUTHORIZED", "Authentication required", "Log in to continue.");
    }
    return HttpResponse.json({ data: mockPushSubscriptions });
  }),

  http.post("*/v1/notifications/push-subscriptions", async ({ request }) => {
    const user = getAuthenticatedUser(request);
    if (!user) {
      return problemJson(401, "UNAUTHORIZED", "Authentication required", "Log in to continue.");
    }
    const body = (await request.json().catch(() => ({}))) as { endpoint?: string; device_label?: string };
    const sub = {
      id: `75000000-0000-4000-8000-${String(mockPushSubscriptions.length + 1).padStart(12, "0")}`,
      endpoint: body.endpoint ?? "https://push.cookalong.test/sub",
      device_label: body.device_label ?? "web",
      created_at: new Date().toISOString(),
    };
    mockPushSubscriptions = [sub, ...mockPushSubscriptions];
    return HttpResponse.json(sub, { status: 201 });
  }),

  http.delete("*/v1/notifications/push-subscriptions/:subscriptionId", ({ params, request }) => {
    const user = getAuthenticatedUser(request);
    if (!user) {
      return problemJson(401, "UNAUTHORIZED", "Authentication required", "Log in to continue.");
    }
    const id = String(params.subscriptionId ?? "");
    mockPushSubscriptions = mockPushSubscriptions.filter((s) => s.id !== id);
    return HttpResponse.json({ deleted: true, id });
  }),

  http.post("*/v1/notifications/test", ({ request }) => {
    const user = getAuthenticatedUser(request);
    if (!user) {
      return problemJson(401, "UNAUTHORIZED", "Authentication required", "Log in to continue.");
    }
    const testNotif: MockNotificationRecord = {
      id: `70000000-0000-4000-8000-${String(Date.now()).slice(-12).padStart(12, "0")}`,
      kind: "system",
      title: "Test notification delivered",
      body: "Push and in-app delivery check succeeded.",
      link: "/notifications",
      actor_id: user.id,
      recipe_id: null,
      data: {},
      read_at: null,
      created_at: new Date().toISOString(),
    };
    mockNotifications = [testNotif, ...mockNotifications];
    return HttpResponse.json(testNotif, { status: 201 });
  }),

  http.get("*/v1/stream", ({ request }) => {
    const user = getAuthenticatedUser(request);
    if (!user) {
      return problemJson(401, "UNAUTHORIZED", "Authentication required", "Log in to continue.");
    }
    const lastId = request.headers.get("Last-Event-ID");
    const payload = lastId
      ? ""
      : `id: evt-1\nevent: notification\ndata: ${JSON.stringify(mockNotifications[0] ?? { id: "evt-1" })}\n\n`;
    return new HttpResponse(payload, {
      status: 200,
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
      },
    });
  }),

  http.get("*/v1/me/ai/credits", ({ request }) => {
    const user = getAuthenticatedUser(request);
    if (!user) {
      return problemJson(401, "UNAUTHORIZED", "Authentication required", "Log in to continue.");
    }
    return HttpResponse.json({
      balance:
        user.role === "creator" || user.role === "admin"
          ? mockCreatorProfile.ai_credits_balance
          : 15,
      tier: mockCreatorProfile.tier,
      reset_at: null,
      daily_spend_usd: 0.12,
      daily_budget_usd: 5,
      ledger: mockAiLedger,
    });
  }),

  http.get("*/v1/search/suggest", ({ request }) => {
    const q = new URL(request.url).searchParams.get("q")?.toLowerCase().trim() ?? "";
    const limit = Number(new URL(request.url).searchParams.get("limit") ?? 6);
    const matches = publicPublished().filter(
      (r) =>
        !q ||
        r.title.toLowerCase().includes(q) ||
        (r.cuisine?.name ?? "").toLowerCase().includes(q) ||
        r.tags.some((t) =>
          (typeof t === "string" ? t : t?.name ?? "").toLowerCase().includes(q),
        ),
    );
    const suggestions = matches
      .slice(0, Math.max(1, limit))
      .map((r) => ({ type: "recipe" as const, text: r.title, slug: r.slug, id: r.id }));
    return HttpResponse.json({ suggestions });
  }),

  http.get("*/v1/search", ({ request }) => {
    const url = new URL(request.url);
    const rawQ = (url.searchParams.get("q") ?? "").trim();
    const typoMap: Record<string, string> = {
      karahii: "karahi",
      chiken: "chicken",
      biriyani: "biryani",
      massala: "masala",
      lassii: "lassi",
    };
    const lowerQ = rawQ.toLowerCase();
    const corrected = typoMap[lowerQ] ?? (lowerQ.endsWith("ii") ? lowerQ.slice(0, -1) : null);
    const effectiveQ = corrected ?? lowerQ;

    const cuisine = url.searchParams.get("cuisine")?.trim().toLowerCase() ?? "";
    const cuisineList = cuisine ? cuisine.split(",").filter(Boolean) : [];
    const diet = url.searchParams.get("diet")?.trim().toLowerCase() ?? "";
    const dietList = diet ? diet.split(",").filter(Boolean) : [];
    const difficulty = url.searchParams.get("difficulty")?.trim().toLowerCase() ?? "";
    const creator = url.searchParams.get("creator")?.trim().toLowerCase() ?? "";
    const maxTimeRaw = Number(url.searchParams.get("max_time") ?? "0");
    const respectProfile = url.searchParams.get("respect_profile") !== "false";
    const explicitAvoid = (url.searchParams.get("avoid_allergens") ?? "")
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    const activeAvoid = Array.from(
      new Set([
        ...explicitAvoid,
        ...(respectProfile ? mockAvoidAllergens.map((a) => a.toLowerCase()) : []),
      ]),
    );
    const sort = url.searchParams.get("sort") ?? "relevance";
    const offset = Number(url.searchParams.get("cursor") ?? "0") || 0;
    const limit = Math.max(1, Math.min(24, Number(url.searchParams.get("limit") ?? "12") || 12));

    let items = publicPublished().filter((r) => {
      if (activeAvoid.length > 0 && r.allergens.some((a) => activeAvoid.includes(a.toLowerCase()))) {
        return false;
      }
      if (cuisineList.length > 0 && !cuisineList.includes((r.cuisine?.slug ?? "").toLowerCase())) {
        return false;
      }
      if (dietList.length > 0 && !dietList.every((d) => r.diets.some((rd) => rd.toLowerCase() === d))) {
        return false;
      }
      if (difficulty && r.difficulty.toLowerCase() !== difficulty) {
        return false;
      }
      if (creator && !r.creator.handle.toLowerCase().includes(creator.replace(/^@/, ""))) {
        return false;
      }
      if (maxTimeRaw > 0 && r.total_min > maxTimeRaw) {
        return false;
      }
      if (effectiveQ) {
        const hay = `${r.title} ${r.summary} ${r.cuisine?.name ?? ""} ${r.creator.handle} ${r.ingredients
          .map((i) => i.raw_text)
          .join(" ")}`.toLowerCase();
        return hay.includes(effectiveQ);
      }
      return true;
    });

    if (sort === "newest") {
      items = [...items].reverse();
    } else if (sort === "top_rated" || sort === "trending") {
      items = [...items].sort((a, b) => a.total_min - b.total_min);
    }

    const slice = items.slice(offset, offset + limit);
    return HttpResponse.json({
      data: slice.map((r, idx) => ({
        recipe: toRecipeSummary(r),
        score: Number((0.95 - idx * 0.05).toFixed(2)),
        match_reasons: corrected ? ["trigram_typo"] : ["keyword"],
        matched_on: {
          keyword: corrected ? 0 : 1,
          trigram: corrected ? 0.88 : 0.4,
          semantic: 0.72,
        },
      })),
      next_cursor: offset + limit < items.length ? String(offset + limit) : null,
      corrected_query: corrected && slice.length > 0 ? corrected : null,
      applied_filters: {
        avoid_allergens: activeAvoid,
        diets: dietList,
        cuisine: cuisine || null,
        tag: url.searchParams.get("tag") || null,
        difficulty: difficulty || null,
        max_time: maxTimeRaw > 0 ? maxTimeRaw : null,
      },
    });
  }),

  http.get("*/v1/taxonomy/cuisines", () => {
    return HttpResponse.json({
      data: [
        { id: "c-1", slug: "pakistani", name: "Pakistani" },
        { id: "c-2", slug: "indian", name: "Indian" },
        { id: "c-3", slug: "fusion", name: "Everyday" },
      ],
    });
  }),

  http.get("*/v1/taxonomy/diets", () => {
    return HttpResponse.json({
      data: [
        { id: "d-1", slug: "halal", name: "Halal" },
        { id: "d-2", slug: "vegetarian", name: "Vegetarian" },
        { id: "d-3", slug: "gluten-free", name: "Gluten-free" },
        { id: "d-4", slug: "dairy-free", name: "Dairy-free" },
      ],
    });
  }),

  http.get("*/v1/taxonomy/ingredients", ({ request }) => {
    const q = (new URL(request.url).searchParams.get("q") ?? "").toLowerCase().trim();
    const limit = Math.max(1, Math.min(20, Number(new URL(request.url).searchParams.get("limit") ?? "8") || 8));
    const catalog = [
      { id: "ing-chicken", name: "chicken", category: "protein", aliases: ["chicken breast", "thighs"], allergens: [] },
      { id: "ing-tomato", name: "tomato", category: "produce", aliases: ["tomatoes"], allergens: [] },
      { id: "ing-ginger", name: "ginger", category: "produce", aliases: ["fresh ginger"], allergens: [] },
      { id: "ing-garlic", name: "garlic", category: "produce", aliases: ["garlic cloves"], allergens: [] },
      { id: "ing-cardamom", name: "cardamom", category: "spice", aliases: ["green cardamom"], allergens: [] },
      { id: "ing-milk", name: "milk", category: "dairy", aliases: ["whole milk"], allergens: ["dairy"] },
      { id: "ing-mango", name: "mango", category: "produce", aliases: ["ripened mango"], allergens: [] },
      { id: "ing-yogurt", name: "yogurt", category: "dairy", aliases: ["dahi"], allergens: ["dairy"] },
      { id: "ing-rice", name: "basmati rice", category: "grain", aliases: ["rice"], allergens: [] },
      { id: "ing-chana", name: "chana dal", category: "legume", aliases: ["split chickpea"], allergens: [] },
      { id: "ing-peanut", name: "peanut", category: "nut", aliases: ["peanuts"], allergens: ["peanut"] },
    ];
    const filtered = catalog.filter(
      (i) => !q || i.name.includes(q) || i.aliases.some((a) => a.includes(q)),
    );
    return HttpResponse.json({ data: filtered.slice(0, limit) });
  }),

  http.post("*/v1/search/fridge", async ({ request }) => {
    const body = (await request.json().catch(() => ({}))) as {
      ingredients?: string[];
      pantry_staples?: string[];
      diet?: string;
      max_time?: number;
      avoid_allergens?: string[];
      respect_profile?: boolean;
    };
    const have = (body.ingredients ?? []).map((s) => s.toLowerCase().trim()).filter(Boolean);
    const pantry = (body.pantry_staples ?? mockPantryStaples).map((s) => s.toLowerCase().trim());
    const available = new Set([...have, ...pantry]);
    const avoid = Array.from(
      new Set([
        ...(body.avoid_allergens ?? []).map((a) => a.toLowerCase()),
        ...(body.respect_profile !== false ? mockAvoidAllergens.map((a) => a.toLowerCase()) : []),
      ]),
    );

    const results = publicPublished()
      .filter((r) => {
        if (avoid.length > 0 && r.allergens.some((a) => avoid.includes(a.toLowerCase()))) return false;
        if (body.diet && !r.diets.some((d) => d.toLowerCase() === body.diet!.toLowerCase())) return false;
        if (body.max_time && body.max_time > 0 && r.total_min > body.max_time) return false;
        return true;
      })
      .map((r) => {
        const required = r.ingredients.map((i) => ({
          raw_text: i.raw_text,
          canonical_name: i.canonical_name ?? i.raw_text.replace(/^[\d.\s/]+(g|kg|tbsp|tsp|cup|cups|ml|oz)?\s*/i, "").trim(),
        }));
        let matched = 0;
        const missing: Array<{ raw_text: string; canonical_name: string | null }> = [];
        const substitutions: Array<{
          needed: string;
          use_from_fridge: string;
          ratio: string;
          note: string;
          quality: number;
        }> = [];
        for (const item of required) {
          const canon = (item.canonical_name ?? item.raw_text).toLowerCase();
          const hasDirect = Array.from(available).some((a) => canon.includes(a) || a.includes(canon));
          if (hasDirect) {
            matched += 1;
          } else if (canon.includes("cream") && available.has("yogurt")) {
            matched += 1;
            substitutions.push({
              needed: item.raw_text,
              use_from_fridge: "yogurt",
              ratio: "1:1",
              note: "Whisk yogurt smoothly off heat.",
              quality: 0.85,
            });
          } else if (canon.includes("butter") && available.has("oil")) {
            matched += 1;
            substitutions.push({
              needed: item.raw_text,
              use_from_fridge: "oil",
              ratio: "3:4",
              note: "Use neutral cooking oil with a pinch of salt.",
              quality: 0.8,
            });
          } else {
            missing.push(item);
          }
        }
        return {
          recipe: toRecipeSummary(r),
          matched_count: matched,
          direct_match_count: matched - substitutions.length,
          substituted_count: substitutions.length,
          missing_count: missing.length,
          total_required: required.length,
          coverage_pct: required.length > 0 ? Math.round((matched / required.length) * 100) : 100,
          missing_ingredients: missing,
          substitutions_used: substitutions,
        };
      })
      .sort((a, b) => a.missing_count - b.missing_count || b.coverage_pct - a.coverage_pct);

    return HttpResponse.json({
      data: results,
      applied_filters: {
        avoid_allergens: avoid,
        diets: body.diet ? [body.diet] : [],
      },
    });
  }),

  http.get("*/v1/saved-searches", ({ request }) => {
    const user = getAuthenticatedUser(request);
    if (!user) {
      return problemJson(401, "UNAUTHORIZED", "Authentication required", "Log in to continue.");
    }
    return HttpResponse.json({ data: mockSavedSearches });
  }),

  http.post("*/v1/saved-searches", async ({ request }) => {
    const user = getAuthenticatedUser(request);
    if (!user) {
      return problemJson(401, "UNAUTHORIZED", "Authentication required", "Log in to continue.");
    }
    const body = (await request.json().catch(() => ({}))) as { label?: string; query_string?: string };
    const entry = {
      id: `ss-${Date.now()}-${mockSavedSearches.length + 1}`,
      label: body.label?.trim() || "Saved search",
      query_string: body.query_string ?? "",
      created_at: new Date().toISOString(),
    };
    mockSavedSearches = [entry, ...mockSavedSearches.filter((s) => s.query_string !== entry.query_string)];
    return HttpResponse.json(entry, { status: 201 });
  }),

  http.delete("*/v1/saved-searches/:id", ({ params, request }) => {
    const user = getAuthenticatedUser(request);
    if (!user) {
      return problemJson(401, "UNAUTHORIZED", "Authentication required", "Log in to continue.");
    }
    const id = String(params.id ?? "");
    mockSavedSearches = mockSavedSearches.filter((s) => s.id !== id);
    return HttpResponse.json({ deleted: true });
  }),

  http.get("*/v1/recipes/:idOrSlug/analytics", ({ params, request }) => {
    const user = getAuthenticatedUser(request);
    if (!user || (user.role !== "creator" && user.role !== "admin")) {
      return problemJson(403, "FORBIDDEN", "Creator account required", "Creator access required.");
    }
    const key = String(params.idOrSlug ?? "");
    const found = mockRecipesStore.find((r) => r.id === key || r.slug === key || r.short_id === key);
    const url = new URL(request.url);
    const days = Number(url.searchParams.get("days") ?? "28");
    const isEmpty = url.searchParams.get("empty") === "1";
    const scale = days === 7 ? 0.3 : days === 90 ? 2.4 : 1;

    return HttpResponse.json({
      recipe_id: found?.id ?? key,
      days,
      totals: isEmpty
        ? {
            views: 0,
            unique_viewers: 0,
            audio_plays: 0,
            listen_seconds: 0,
            cooks_started: 0,
            cooks_completed: 0,
            cook_through_rate: 0,
          }
        : {
            views: Math.round(1450 * scale),
            unique_viewers: Math.round(1120 * scale),
            audio_plays: Math.round(980 * scale),
            listen_seconds: Math.round(48_200 * scale),
            cooks_started: Math.round(410 * scale),
            cooks_completed: Math.round(312 * scale),
            cook_through_rate: 76.1,
          },
      traffic_sources: isEmpty
        ? {}
        : {
            search: Math.round(540 * scale),
            feed: Math.round(420 * scale),
            direct: Math.round(280 * scale),
            cookbook: Math.round(130 * scale),
            external: Math.round(80 * scale),
          },
      daily: isEmpty
        ? []
        : Array.from({ length: 7 }, (_, i) => ({
            day: `2026-12-0${i + 1}`,
            version_no: found?.version_no ?? 1,
            views: Math.round((160 + i * 24) * scale),
            unique_viewers: Math.round((120 + i * 18) * scale),
            audio_plays: Math.round((105 + i * 16) * scale),
            listen_seconds: Math.round((5200 + i * 640) * scale),
            cooks_started: Math.round((48 + i * 7) * scale),
            cooks_completed: Math.round((36 + i * 5) * scale),
            avg_completion_pct: 74 + i,
          })),
    });
  }),

  http.get("*/v1/recipes/:idOrSlug/analytics/retention", ({ params, request }) => {
    const key = String(params.idOrSlug ?? "");
    const found = mockRecipesStore.find((r) => r.id === key || r.slug === key || r.short_id === key);
    const isEmpty = new URL(request.url).searchParams.get("empty") === "1";
    if (isEmpty) {
      return HttpResponse.json({
        recipe_id: found?.id ?? key,
        total_duration_ms: 0,
        total_listeners: 0,
        total_listen_seconds: 0,
        avg_retention_pct: 0,
        buckets: [],
        drop_off_points: [],
      });
    }
    const pcts = [100, 94, 88, 72, 68, 65, 62, 58];
    return HttpResponse.json({
      recipe_id: found?.id ?? key,
      total_duration_ms: 48_000,
      total_listeners: 980,
      total_listen_seconds: 48_200,
      avg_retention_pct: 75.8,
      buckets: pcts.map((pct, index) => ({
        index,
        start_ms: index * 6000,
        end_ms: (index + 1) * 6000,
        pct_of_total: Math.round(((index + 1) / pcts.length) * 100),
        listeners: Math.round((980 * pct) / 100),
        retention_pct: pct,
        step_position: Math.min(found?.steps.length ?? 4, Math.floor(index / 2) + 1),
        step_title: found?.steps[Math.min((found?.steps.length ?? 4) - 1, Math.floor(index / 2))]?.title ?? `Step ${index + 1}`,
      })),
      drop_off_points: [
        {
          bucket_index: 3,
          at_ms: 18_000,
          pct_of_total: 50,
          drop_pct: 16,
          step_position: 3,
          step_title: found?.steps[2]?.title ?? "Step 3",
        },
      ],
    });
  }),

  http.get("*/v1/recipes/:idOrSlug/analytics/steps", ({ params, request }) => {
    const key = String(params.idOrSlug ?? "");
    const found = mockRecipesStore.find((r) => r.id === key || r.slug === key || r.short_id === key);
    const isEmpty = new URL(request.url).searchParams.get("empty") === "1";
    const stepsList = found?.steps ?? [];
    if (isEmpty || stepsList.length === 0) {
      return HttpResponse.json({
        recipe_id: found?.id ?? key,
        steps: [],
        weakest_step: null,
        insights: [],
      });
    }
    const steps = stepsList.map((s) => {
      const isWeak = s.position === 3 || (stepsList.length === 1 && s.position === 1);
      const insight = isWeak
        ? {
            step_id: s.id,
            step_position: s.position,
            step_title: s.title,
            code: "high_drop_off" as const,
            severity: "high" as const,
            message: `${isWeak ? "18%" : "6%"} drop-off during ${s.title}`,
            recommendation: "Add a 5-second audio clarification or high-heat cue marker.",
          }
        : null;
      return {
        step_id: s.id,
        position: s.position,
        title: s.title,
        views: 420 - s.position * 25,
        completions: 380 - s.position * 32,
        drop_off_count: isWeak ? 68 : 18,
        drop_off_pct: isWeak ? 18 : 6,
        completion_rate: isWeak ? 82 : 94,
        seeks_and_replays: isWeak ? 94 : 21,
        rescue_opens: isWeak ? 32 : 4,
        question_count: isWeak ? 6 : 1,
        unanswered_questions: isWeak ? 2 : 0,
        heat_score: isWeak ? 88 : 24,
        insight,
      };
    });
    const insights = steps.flatMap((s) => (s.insight ? [s.insight] : []));
    const weakest = steps.find((s) => s.insight) ?? steps[0]!;
    return HttpResponse.json({
      recipe_id: found?.id ?? key,
      steps,
      weakest_step: weakest
        ? {
            step_id: weakest.step_id,
            position: weakest.position,
            title: weakest.title,
            heat_score: weakest.heat_score,
            drop_off_pct: weakest.drop_off_pct,
            reason: weakest.insight?.message ?? "Highest replay and rescue frequency.",
          }
        : null,
      insights,
    });
  }),

  http.get("*/v1/recipes/:idOrSlug/analytics/audience", ({ params, request }) => {
    const key = String(params.idOrSlug ?? "");
    const found = mockRecipesStore.find((r) => r.id === key || r.slug === key || r.short_id === key);
    const url = new URL(request.url);
    const days = Number(url.searchParams.get("days") ?? "28");
    const isEmpty = url.searchParams.get("empty") === "1";
    return HttpResponse.json({
      recipe_id: found?.id ?? key,
      days,
      total_events: isEmpty ? 0 : 2840,
      unique_sessions: isEmpty ? 0 : 940,
      logged_in_share: isEmpty ? 0 : 0.68,
      device_breakdown: isEmpty
        ? []
        : [
            { device_type: "mobile", count: 710, pct: 75.5 },
            { device_type: "desktop", count: 190, pct: 20.2 },
            { device_type: "tablet", count: 40, pct: 4.3 },
          ],
      source_breakdown: isEmpty
        ? []
        : [
            { source: "search", count: 540, pct: 37.2 },
            { source: "feed", count: 420, pct: 29.0 },
            { source: "direct", count: 280, pct: 19.3 },
          ],
      time_of_day: isEmpty
        ? []
        : Array.from({ length: 24 }, (_, hour_utc) => ({
            hour_utc,
            events_count: hour_utc >= 12 && hour_utc <= 20 ? 180 + (hour_utc - 12) * 15 : 35,
          })),
      viewer_diets: isEmpty
        ? []
        : [
            { diet: "halal", count: 420 },
            { diet: "gluten_free", count: 95 },
            { diet: "vegetarian", count: 64 },
          ],
    });
  }),

  http.get("*/v1/recipes/:idOrSlug/analytics/versions", ({ params, request }) => {
    const key = String(params.idOrSlug ?? "");
    const found = mockRecipesStore.find((r) => r.id === key || r.slug === key || r.short_id === key);
    const isEmpty = new URL(request.url).searchParams.get("empty") === "1";
    if (isEmpty) {
      return HttpResponse.json({
        recipe_id: found?.id ?? key,
        versions: [],
        comparison: null,
      });
    }
    return HttpResponse.json({
      recipe_id: found?.id ?? key,
      versions: [
        {
          version_id: "80000000-0000-4000-8000-000000000001",
          version_no: 1,
          published_at: "2026-12-01T10:00:00.000Z",
          changelog: "Initial voice-guided recipe published.",
          views: 620,
          unique_viewers: 480,
          audio_plays: 410,
          listen_seconds: 18_400,
          cooks_started: 180,
          cooks_completed: 122,
          cook_through_rate: 67.8,
          avg_retention_pct: 69.2,
          rescue_opens: 24,
          ratings_count: 19,
          avg_rating: 4.5,
        },
        {
          version_id: "80000000-0000-4000-8000-000000000002",
          version_no: 2,
          published_at: "2026-12-05T10:00:00.000Z",
          changelog: "Clarified Step 3 heat cue and added photo marker.",
          views: 830,
          unique_viewers: 640,
          audio_plays: 570,
          listen_seconds: 29_800,
          cooks_started: 230,
          cooks_completed: 190,
          cook_through_rate: 82.6,
          avg_retention_pct: 80.1,
          rescue_opens: 9,
          ratings_count: 28,
          avg_rating: 4.9,
        },
      ],
      comparison: {
        from_version_no: 1,
        to_version_no: 2,
        diff: null,
        deltas: {
          views_delta: 210,
          cook_through_rate_delta: 14.8,
          avg_retention_pct_delta: 10.9,
          rescue_opens_delta: -15,
          avg_rating_delta: 0.4,
        },
        verdict: "improved",
        summary: "v2 increased cook-through rate by +14.8 pts and cut rescue opens by 15.",
      },
    });
  }),

  http.get("*/v1/studio/inbox", ({ request }) => {
    const user = getAuthenticatedUser(request);
    if (!user || (user.role !== "creator" && user.role !== "admin")) {
      return problemJson(403, "FORBIDDEN", "Creator account required", "Creator access required.");
    }
    const url = new URL(request.url);
    const status = url.searchParams.get("status") ?? "all";
    const kind = url.searchParams.get("kind") ?? "";
    const isEmpty = url.searchParams.get("empty") === "1";
    const filtered = isEmpty
      ? []
      : mockStudioInbox.filter(
          (item) =>
            (status === "all" || item.status === status) && (!kind || item.kind === kind),
        );
    return HttpResponse.json({
      unread_count: mockStudioInbox.filter((i) => i.status === "unread").length,
      items: filtered,
    });
  }),

  http.patch("*/v1/studio/inbox/:itemId", async ({ params, request }) => {
    const user = getAuthenticatedUser(request);
    if (!user || (user.role !== "creator" && user.role !== "admin")) {
      return problemJson(403, "FORBIDDEN", "Creator account required", "Creator access required.");
    }
    const itemId = String(params.itemId ?? "");
    const body = (await request.json().catch(() => ({}))) as {
      status?: "unread" | "read" | "dismissed";
    };
    const item = mockStudioInbox.find((i) => i.id === itemId);
    if (!item) {
      return problemJson(404, "NOT_FOUND", "Inbox item not found", "Inbox item does not exist.");
    }
    if (body.status) {
      item.status = body.status;
    }
    return HttpResponse.json({
      item_id: item.id,
      status: item.status,
      updated_at: new Date().toISOString(),
    });
  }),

  http.get("*/v1/studio/export.csv", ({ request }) => {
    const user = getAuthenticatedUser(request);
    if (!user || (user.role !== "creator" && user.role !== "admin")) {
      return problemJson(403, "FORBIDDEN", "Creator account required", "Creator access required.");
    }
    const csv = [
      "recipe_slug,title,views,cook_through_rate",
      "lahori-chicken-karahi,Lahori Chicken Karahi,1450,76.1",
      "one-pot-cardamom-masala-chai,One-Pot Cardamom Masala Chai,980,82.0",
    ].join("\n");
    return new HttpResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="cookalong-studio-export.csv"',
      },
    });
  }),

  http.get("*/v1/studio/ai-usage", ({ request }) => {
    const user = getAuthenticatedUser(request);
    if (!user || (user.role !== "creator" && user.role !== "admin")) {
      return problemJson(403, "FORBIDDEN", "Creator account required", "Creator access required.");
    }
    const spent = mockAiLedger
      .filter((e) => e.credits < 0)
      .reduce((sum, e) => sum + Math.abs(e.credits), 0);
    const totalMicroUsd = mockAiLedger.reduce((sum, e) => sum + e.cost_micro_usd, 0);
    return HttpResponse.json({
      creator_id: user.id,
      tier: mockCreatorProfile.tier,
      credits_balance: mockCreatorProfile.ai_credits_balance,
      credits_spent_total: spent,
      total_cost_usd: Number((totalMicroUsd / 1_000_000).toFixed(4)),
      ledger: mockAiLedger.map((e) => ({
        id: e.id,
        job_id: e.job_id,
        credits: e.credits,
        cost_usd: Number((e.cost_micro_usd / 1_000_000).toFixed(4)),
        reason: e.reason,
        created_at: e.created_at,
      })),
    });
  }),

  http.post("*/v1/dawat/plan", async ({ request }) => {
    const user = getAuthenticatedUser(request);
    if (!user) {
      return problemJson(401, "UNAUTHORIZED", "Sign in required", "Please sign in to plan a dawat.");
    }
    const body = (await request.json().catch(() => ({}))) as {
      title?: string;
      serve_at?: string;
      cooks?: number;
      burners?: number;
      ovens?: number;
      recipes?: Array<{ recipe_id: string; servings?: number; serve_temp?: "hot" | "warm" | "cold" }>;
    };
    if (!body.recipes || body.recipes.length === 0) {
      return problemJson(422, "VALIDATION_ERROR", "Dishes required", "Add at least one dish.");
    }
    const schedule = buildDawatSchedule({
      title: body.title,
      serve_at: body.serve_at ?? new Date(Date.now() + 90 * 60_000).toISOString(),
      cooks: body.cooks,
      burners: body.burners,
      ovens: body.ovens,
      recipes: body.recipes,
    });
    return HttpResponse.json(schedule);
  }),

  http.get("*/v1/dawat/plans", ({ request }) => {
    const user = getAuthenticatedUser(request);
    if (!user) {
      return problemJson(401, "UNAUTHORIZED", "Sign in required", "Please sign in to view your dawat plans.");
    }
    return HttpResponse.json({ plans: mockDawatPlans });
  }),

  http.post("*/v1/dawat/plans", async ({ request }) => {
    const user = getAuthenticatedUser(request);
    if (!user) {
      return problemJson(401, "UNAUTHORIZED", "Sign in required", "Please sign in to save a dawat plan.");
    }
    const body = (await request.json().catch(() => ({}))) as {
      title?: string;
      serve_at?: string;
      cooks?: number;
      burners?: number;
      ovens?: number;
      recipes?: Array<{ recipe_id: string; servings?: number; serve_temp?: "hot" | "warm" | "cold" }>;
    };
    if (!body.recipes || body.recipes.length === 0) {
      return problemJson(422, "VALIDATION_ERROR", "Dishes required", "Add at least one dish.");
    }
    const title = body.title?.trim() || "Sunday Dawat";
    const schedule = buildDawatSchedule({
      title,
      serve_at: body.serve_at ?? new Date(Date.now() + 90 * 60_000).toISOString(),
      cooks: body.cooks,
      burners: body.burners,
      ovens: body.ovens,
      recipes: body.recipes,
    });
    const record: MockDawatPlanRecord = {
      id: `d0000000-0000-4000-8000-${String(mockDawatPlans.length + 1).padStart(12, "0")}`,
      title,
      ...schedule,
      cooks: Math.max(1, Math.min(3, body.cooks ?? 1)),
      burners: Math.max(1, body.burners ?? 2),
      ovens: Math.max(0, body.ovens ?? 1),
      dishes: body.recipes.map((r) => ({ recipe_id: r.recipe_id, servings: r.servings ?? 4 })),
      created_at: new Date().toISOString(),
    };
    mockDawatPlans = [record, ...mockDawatPlans];
    return HttpResponse.json(record, { status: 201 });
  }),

  http.get("*/v1/dawat/plans/:id", ({ params, request }) => {
    const user = getAuthenticatedUser(request);
    if (!user) {
      return problemJson(401, "UNAUTHORIZED", "Sign in required", "Please sign in to open this dawat plan.");
    }
    const id = String(params.id ?? "");
    const found = mockDawatPlans.find((p) => p.id === id);
    if (!found) {
      return problemJson(404, "NOT_FOUND", "Dawat plan not found", "This dawat plan could not be found.");
    }
    return HttpResponse.json(found);
  }),

  http.get("*/v1/vaults", ({ request }) => {
    const user = getAuthenticatedUser(request);
    if (!user) {
      return problemJson(401, "UNAUTHORIZED", "Sign in required", "Please sign in to view your family vaults.");
    }
    const vaults = mockVaults
      .map((v) => {
        const role = getVaultMemberRole(v, user.id);
        return role ? toVaultSummary(v, role) : null;
      })
      .filter((v): v is NonNullable<typeof v> => v !== null);
    return HttpResponse.json({ vaults });
  }),

  http.post("*/v1/vaults", async ({ request }) => {
    const user = getAuthenticatedUser(request);
    if (!user) {
      return problemJson(401, "UNAUTHORIZED", "Sign in required", "Please sign in to create a family vault.");
    }
    const body = (await request.json().catch(() => ({}))) as { name?: string };
    const name = body.name?.trim();
    if (!name) {
      return problemJson(422, "VALIDATION_ERROR", "Vault name required", "Enter a name for the vault.");
    }
    const now = new Date().toISOString();
    const record: MockVaultRecord = {
      id: `v0000000-0000-4000-8000-${String(mockVaults.length + 10).padStart(12, "0")}`,
      owner_id: user.id,
      name,
      created_at: now,
      updated_at: now,
      members: [
        {
          user_id: user.id,
          role: "owner",
          handle: user.handle,
          display_name: user.display_name,
          joined_at: now,
        },
      ],
      pending_invites: [],
      recipe_ids: [],
    };
    mockVaults = [record, ...mockVaults];
    return HttpResponse.json(toVaultSummary(record, "owner"), { status: 201 });
  }),

  http.get("*/v1/vaults/:id", ({ params, request }) => {
    const user = getAuthenticatedUser(request);
    if (!user) {
      return problemJson(401, "UNAUTHORIZED", "Sign in required", "Please sign in to view this vault.");
    }
    const id = String(params.id ?? "");
    const vault = mockVaults.find((v) => v.id === id);
    const role = vault ? getVaultMemberRole(vault, user.id) : null;
    if (!vault || !role) {
      // Never reveal existence of private vaults to non-members
      return problemJson(404, "VAULT_NOT_FOUND", "Vault not found", "This family vault does not exist.");
    }
    const recipes = vault.recipe_ids
      .map((rid) => mockRecipesStore.find((r) => r.id === rid))
      .filter((r): r is MockRecipeDetail => Boolean(r))
      .map((r) => ({
        id: r.id,
        slug: r.slug,
        title: r.title,
        status: r.status,
        heirloom: r.heirloom ?? null,
      }));
    return HttpResponse.json({
      ...toVaultSummary(vault, role),
      members: vault.members,
      pending_invites: vault.pending_invites,
      recipes,
    });
  }),

  http.patch("*/v1/vaults/:id", async ({ params, request }) => {
    const user = getAuthenticatedUser(request);
    if (!user) {
      return problemJson(401, "UNAUTHORIZED", "Sign in required", "Please sign in.");
    }
    const id = String(params.id ?? "");
    const vault = mockVaults.find((v) => v.id === id);
    const role = vault ? getVaultMemberRole(vault, user.id) : null;
    if (!vault || !role) {
      return problemJson(404, "VAULT_NOT_FOUND", "Vault not found", "This family vault does not exist.");
    }
    if (role !== "owner") {
      return problemJson(403, "FORBIDDEN", "Owner required", "Only the vault owner can rename this vault.");
    }
    const body = (await request.json().catch(() => ({}))) as { name?: string };
    const name = body.name?.trim();
    if (!name) {
      return problemJson(422, "VALIDATION_ERROR", "Vault name required", "Vault name cannot be empty.");
    }
    vault.name = name;
    vault.updated_at = new Date().toISOString();
    return HttpResponse.json(toVaultSummary(vault, role));
  }),

  http.delete("*/v1/vaults/:id", ({ params, request }) => {
    const user = getAuthenticatedUser(request);
    if (!user) {
      return problemJson(401, "UNAUTHORIZED", "Sign in required", "Please sign in.");
    }
    const id = String(params.id ?? "");
    const vault = mockVaults.find((v) => v.id === id);
    const role = vault ? getVaultMemberRole(vault, user.id) : null;
    if (!vault || !role) {
      return problemJson(404, "VAULT_NOT_FOUND", "Vault not found", "This family vault does not exist.");
    }
    if (role !== "owner") {
      return problemJson(403, "FORBIDDEN", "Owner required", "Only the vault owner can delete this vault.");
    }
    mockVaults = mockVaults.filter((v) => v.id !== id);
    return HttpResponse.json({ deleted: true as const, id });
  }),

  http.post("*/v1/vaults/:id/invite", async ({ params, request }) => {
    const user = getAuthenticatedUser(request);
    if (!user) {
      return problemJson(401, "UNAUTHORIZED", "Sign in required", "Please sign in.");
    }
    const id = String(params.id ?? "");
    const vault = mockVaults.find((v) => v.id === id);
    const memberRole = vault ? getVaultMemberRole(vault, user.id) : null;
    if (!vault || !memberRole) {
      return problemJson(404, "VAULT_NOT_FOUND", "Vault not found", "This family vault does not exist.");
    }
    if (memberRole !== "owner") {
      return problemJson(403, "FORBIDDEN", "Owner required", "Only owners can invite family members.");
    }
    const body = (await request.json().catch(() => ({}))) as {
      email?: string;
      role?: "contributor" | "viewer";
    };
    const email = body.email?.trim().toLowerCase() ?? "";
    if (!email || !email.includes("@")) {
      return problemJson(422, "VALIDATION_ERROR", "Valid email required", "Enter a valid email address.");
    }
    const role: "contributor" | "viewer" = body.role === "viewer" ? "viewer" : "contributor";
    const inviteId = `vi000000-0000-4000-8000-${String(vault.pending_invites.length + 10).padStart(12, "0")}`;
    const expiresAt = new Date(Date.now() + 7 * 86_400_000).toISOString();
    vault.pending_invites.push({ id: inviteId, email, role, expires_at: expiresAt });
    return HttpResponse.json(
      { invite_id: inviteId, email, role, expires_at: expiresAt },
      { status: 201 },
    );
  }),

  http.get("*/v1/vault-invites/:token", ({ params, request }) => {
    const user = getAuthenticatedUser(request);
    if (!user) {
      return problemJson(401, "UNAUTHORIZED", "Sign in required", "Please sign in.");
    }
    const token = String(params.token ?? "");
    const invite = mockVaultInvites.get(token);
    if (!invite) {
      return problemJson(404, "INVITE_NOT_FOUND", "Invite not found", "This invitation has expired or is invalid.");
    }
    return HttpResponse.json(invite);
  }),

  http.post("*/v1/vault-invites/:token/accept", ({ params, request }) => {
    const user = getAuthenticatedUser(request);
    if (!user) {
      return problemJson(401, "UNAUTHORIZED", "Sign in required", "Please sign in.");
    }
    const token = String(params.token ?? "");
    const invite = mockVaultInvites.get(token);
    if (!invite) {
      return problemJson(404, "INVITE_NOT_FOUND", "Invite not found", "This invitation has expired or is invalid.");
    }
    const vault = mockVaults.find((v) => v.id === invite.vault_id);
    if (!vault) {
      return problemJson(404, "VAULT_NOT_FOUND", "Vault not found", "Vault no longer exists.");
    }
    if (!vault.members.some((m) => m.user_id === user.id)) {
      vault.members.push({
        user_id: user.id,
        role: invite.role,
        handle: user.handle,
        display_name: user.display_name,
        joined_at: new Date().toISOString(),
      });
    }
    return HttpResponse.json({
      vault_id: vault.id,
      vault_name: vault.name,
      role: invite.role,
    });
  }),

  http.post("*/v1/vaults/:id/export-book", ({ params, request }) => {
    const user = getAuthenticatedUser(request);
    if (!user) {
      return problemJson(401, "UNAUTHORIZED", "Sign in required", "Please sign in.");
    }
    const id = String(params.id ?? "");
    const vault = mockVaults.find((v) => v.id === id);
    const role = vault ? getVaultMemberRole(vault, user.id) : null;
    if (!vault || !role) {
      return problemJson(404, "VAULT_NOT_FOUND", "Vault not found", "This family vault does not exist.");
    }
    const exportId = `exp00000-0000-4000-8000-${String(mockVaultExports.size + 1).padStart(12, "0")}`;
    const record: MockExportRecord = {
      export_id: exportId,
      kind: "vault_book_pdf",
      status: "processing",
      bytes: 24576,
      download_url: `/api/v1/exports/${exportId}/download`,
      signed_url: `/api/v1/exports/${exportId}/download`,
      meta: { vault_id: vault.id, vault_name: vault.name },
      created_at: new Date().toISOString(),
      poll_count: 0,
      vault_name: vault.name,
    };
    mockVaultExports.set(exportId, record);
    return HttpResponse.json(record, { status: 201 });
  }),

  http.get("*/v1/exports/:id", ({ params, request }) => {
    const user = getAuthenticatedUser(request);
    if (!user) {
      return problemJson(401, "UNAUTHORIZED", "Sign in required", "Please sign in.");
    }
    const id = String(params.id ?? "");
    const record = mockVaultExports.get(id);
    if (!record) {
      return problemJson(404, "NOT_FOUND", "Export not found", "Export job not found.");
    }
    record.poll_count += 1;
    if (record.poll_count >= 1) {
      record.status = "ready";
    }
    return HttpResponse.json(record);
  }),

  http.get("*/v1/exports/:id/download", ({ params, request }) => {
    const user = getAuthenticatedUser(request);
    if (!user) {
      return problemJson(401, "UNAUTHORIZED", "Sign in required", "Please sign in.");
    }
    const id = String(params.id ?? "");
    const record = mockVaultExports.get(id);
    if (!record) {
      return problemJson(404, "NOT_FOUND", "Export not found", "Export file not found.");
    }
    const pdfContent = `%PDF-1.4\n% ${record.vault_name} Family Recipe Book\n`;
    return new HttpResponse(pdfContent, {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${record.vault_name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-book.pdf"`,
      },
    });
  }),

  http.get("*/v1/moderation/queue", ({ request }) => {
    const user = getAuthenticatedUser(request);
    if (!user || (user.role !== "moderator" && user.role !== "admin")) {
      return problemJson(403, "FORBIDDEN", "Moderator access required", "Moderator role required.");
    }
    const url = new URL(request.url);
    const verdict = url.searchParams.get("verdict");
    const targetKind = url.searchParams.get("target_kind");
    const source = url.searchParams.get("source");
    const data = mockModerationReports.filter((item) => {
      if (verdict && item.verdict !== verdict) return false;
      if (targetKind && item.target_kind !== targetKind) return false;
      if (source && item.source !== source) return false;
      return true;
    });
    return HttpResponse.json({ data, next_cursor: null });
  }),

  http.post("*/v1/moderation/reports/:reportId/resolve", async ({ params, request }) => {
    const user = getAuthenticatedUser(request);
    if (!user || (user.role !== "moderator" && user.role !== "admin")) {
      return problemJson(403, "FORBIDDEN", "Moderator access required", "Moderator role required.");
    }
    const reportId = String(params.reportId ?? "");
    const report = mockModerationReports.find((r) => r.id === reportId);
    if (!report) {
      return problemJson(404, "NOT_FOUND", "Report not found", "Moderation report not found.");
    }
    const body = (await request.json().catch(() => ({}))) as {
      action?: "approve" | "dismiss" | "remove" | "warn_and_remove";
      note?: string;
      strike?: { user_id: string; points?: number; severity?: number; reason: string };
    };
    const actionMap: Record<string, MockModerationReportRecord["verdict"]> = {
      approve: "approved",
      dismiss: "dismissed",
      remove: "removed",
      warn_and_remove: "removed",
    };
    const now = new Date().toISOString();
    report.verdict = actionMap[body.action ?? "approve"] ?? "approved";
    report.resolution_note = body.note ?? report.resolution_note;
    report.resolved_by = user.id;
    report.resolved_at = now;
    report.updated_at = now;

    let strikeIssued: MockUserStrikeRecord | null = null;
    let userSuspended = false;
    if (body.strike) {
      strikeIssued = {
        id: `str00000-0000-4000-8000-${String(mockUserStrikes.length + 10).padStart(12, "0")}`,
        user_id: body.strike.user_id,
        report_id: report.id,
        issued_by: user.id,
        severity: body.strike.severity ?? 1,
        points: body.strike.points ?? 1,
        reason: body.strike.reason,
        expires_at: "2027-06-01T00:00:00.000Z",
        created_at: now,
      };
      mockUserStrikes.push(strikeIssued);
      const totalPts = mockUserStrikes
        .filter((s) => s.user_id === body.strike!.user_id)
        .reduce((acc, s) => acc + s.points, 0);
      userSuspended = totalPts >= 5;
    }

    return HttpResponse.json({
      report,
      strike_issued: strikeIssued,
      user_suspended: userSuspended,
    });
  }),

  http.get("*/v1/moderation/copy-matches", ({ request }) => {
    const user = getAuthenticatedUser(request);
    if (!user || (user.role !== "moderator" && user.role !== "admin")) {
      return problemJson(403, "FORBIDDEN", "Moderator access required", "Moderator role required.");
    }
    const url = new URL(request.url);
    const recipeId = url.searchParams.get("recipe_id");
    const data = recipeId
      ? mockCopyMatches.filter((m) => m.recipe_id === recipeId || m.matched_recipe_id === recipeId)
      : mockCopyMatches;
    return HttpResponse.json({ data });
  }),

  http.get("*/v1/moderation/users/:id/strikes", ({ params, request }) => {
    const user = getAuthenticatedUser(request);
    if (!user || (user.role !== "moderator" && user.role !== "admin")) {
      return problemJson(403, "FORBIDDEN", "Moderator access required", "Moderator role required.");
    }
    const targetUserId = String(params.id ?? "");
    const strikes = mockUserStrikes.filter((s) => s.user_id === targetUserId);
    const activePoints = strikes.reduce((acc, s) => acc + s.points, 0);
    return HttpResponse.json({
      user_id: targetUserId,
      active_points: activePoints,
      suspend_threshold: 5,
      data: strikes,
    });
  }),

  http.get("*/v1/admin/flags", ({ request }) => {
    const user = getAuthenticatedUser(request);
    if (!user || user.role !== "admin") {
      return problemJson(403, "FORBIDDEN", "Admin access required", "Admin role required.");
    }
    return HttpResponse.json({ flags: mockAdminFlags });
  }),

  http.put("*/v1/admin/flags/:key", async ({ params, request }) => {
    const user = getAuthenticatedUser(request);
    if (!user || user.role !== "admin") {
      return problemJson(403, "FORBIDDEN", "Admin access required", "Admin role required.");
    }
    const key = String(params.key ?? "");
    const body = (await request.json().catch(() => ({}))) as {
      enabled: boolean;
      rollout_pct?: number;
      payload?: Record<string, unknown>;
    };
    const now = new Date().toISOString();
    const existing = mockAdminFlags.find((f) => f.key === key);
    if (existing) {
      existing.enabled = Boolean(body.enabled);
      if (typeof body.rollout_pct === "number") {
        existing.rollout_pct = Math.max(0, Math.min(100, body.rollout_pct));
      }
      if (body.payload && typeof body.payload === "object") {
        existing.payload = body.payload;
      }
      existing.updated_at = now;
      return HttpResponse.json(existing);
    }
    const created: MockAdminFlagRecord = {
      key,
      enabled: Boolean(body.enabled),
      rollout_pct: typeof body.rollout_pct === "number" ? body.rollout_pct : 100,
      payload: body.payload ?? {},
      updated_at: now,
    };
    mockAdminFlags.push(created);
    return HttpResponse.json(created);
  }),

  http.get("*/v1/admin/costs", ({ request }) => {
    const user = getAuthenticatedUser(request);
    if (!user || user.role !== "admin") {
      return problemJson(403, "FORBIDDEN", "Admin access required", "Admin role required.");
    }
    return HttpResponse.json({
      daily_budget_usd: 50,
      total_spent_usd: 14.82,
      by_day: [
        { day: "2026-12-05", cost_usd: 4.1, credits_spent: 42, events: 18 },
        { day: "2026-12-06", cost_usd: 5.9, credits_spent: 61, events: 24 },
        { day: "2026-12-07", cost_usd: 4.82, credits_spent: 50, events: 21 },
      ],
      by_creator: [
        { user_id: MOCK_USERS.creator.id, cost_usd: 11.4, credits_spent: 118 },
        { user_id: MOCK_USERS.admin.id, cost_usd: 3.42, credits_spent: 35 },
      ],
      by_job_kind: [
        { kind: "recipe_images", jobs: 14, cost_usd: 8.2, credits_charged: 84 },
        { kind: "transcribe_structure", jobs: 21, cost_usd: 4.9, credits_charged: 51 },
        { kind: "sfx_match", jobs: 12, cost_usd: 1.72, credits_charged: 18 },
      ],
    });
  }),

  http.get("*/v1/admin/metrics", ({ request }) => {
    const user = getAuthenticatedUser(request);
    if (!user || user.role !== "admin") {
      return problemJson(403, "FORBIDDEN", "Admin access required", "Admin role required.");
    }
    return HttpResponse.json({
      status: "healthy" as const,
      ai_mode: "mock" as const,
      probes: { db: true, redis: true, storage: true },
      users: { active_users: 428 },
      moderation: {
        pending_reports: mockModerationReports.filter((r) => r.verdict === "pending").length,
        held_reports: mockModerationReports.filter((r) => r.verdict === "held").length,
      },
      ai: {
        daily_budget_usd: 50,
        daily_spent_usd: 4.82,
        remaining_budget_usd: 45.18,
        jobs_by_status: { queued: 1, processing: 1, succeeded: 38, failed: 2 },
      },
      flags: mockAdminFlags,
    });
  }),
];
