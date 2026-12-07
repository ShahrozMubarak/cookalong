import { delay, http, HttpResponse } from "msw";
import { DEFAULT_FEATURE_FLAGS } from "@cookalong/config";
import { MOCK_RECIPES, toRecipeSummary } from "./fixtures/recipes";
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
const savedRecipeIds = new Set<string>();

export function resetMockState() {
  activeMockScenario = "normal";
  mockCurrentUser = null;
  failedAttemptsByEmail.clear();
  savedRecipeIds.clear();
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

function getAuthenticatedUser(request: Request): MockUserProfile | null {
  if (mockCurrentUser) return mockCurrentUser;
  const cookieHeader = request.headers.get("cookie") ?? "";
  if (cookieHeader.includes("rv_session=")) return MOCK_USERS.viewer;
  if (typeof document !== "undefined" && document.cookie.includes("rv_session=mock-")) {
    return MOCK_USERS.viewer;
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
  MOCK_RECIPES.filter((r) => r.status === "published" && r.visibility === "public");

export const handlers = [
  http.get("*/v1/flags", () => HttpResponse.json({ flags: DEFAULT_FEATURE_FLAGS })),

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
    const user = getAuthenticatedUser(request);
    if (!user) {
      return problemJson(401, "UNAUTHORIZED", "Authentication required", "Log in to continue.");
    }
    return HttpResponse.json(user);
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
    const found = MOCK_RECIPES.find((r) => r.id === key || r.slug === key || r.short_id === key);
    if (!found || found.status === "removed" || found.visibility === "private") {
      return problemJson(404, "RECIPE_NOT_FOUND", "Recipe not found", "Recipe does not exist.");
    }
    return HttpResponse.json(found);
  }),

  http.post("*/v1/recipes/:idOrSlug/save", ({ params, request }) => {
    const user = getAuthenticatedUser(request);
    if (!user) {
      return problemJson(401, "UNAUTHORIZED", "Authentication required", "Log in to continue.");
    }
    const id = String(params.idOrSlug ?? "");
    savedRecipeIds.add(id);
    return HttpResponse.json({ recipe_id: id, saved: true, saves_count: savedRecipeIds.size });
  }),

  http.post("*/v1/recipes/:idOrSlug/ai/build", ({ request }) => {
    if (getScenarioMode(request) === "quota") {
      return problemJson(402, "QUOTA_EXCEEDED", "Credits exhausted", "Out of monthly AI credits.");
    }
    return HttpResponse.json(
      {
        id: "90000000-0000-4000-8000-000000000001",
        status: "queued",
        kind: "build",
        progress: 0,
      },
      { status: 202 },
    );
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
    return HttpResponse.json({
      data: [
        {
          id: "70000000-0000-4000-8000-000000000001",
          kind: "answer",
          title: "Chef replied to your step question",
          body: "Simmer uncovered for the last 5 minutes.",
          link: "/r/chicken-biryani",
          actor_id: MOCK_USERS.creator.id,
          recipe_id: MOCK_RECIPES[0]?.id ?? null,
          data: {},
          read_at: null,
          created_at: new Date().toISOString(),
        },
      ],
      next_cursor: null,
      unread_count: 2,
    });
  }),

  http.get("*/v1/me/ai/credits", ({ request }) => {
    const user = getAuthenticatedUser(request);
    if (!user) {
      return problemJson(401, "UNAUTHORIZED", "Authentication required", "Log in to continue.");
    }
    return HttpResponse.json({
      balance: user.role === "creator" || user.role === "admin" ? 85 : 15,
      tier: "free",
      reset_at: null,
      daily_spend_usd: 0.12,
      daily_budget_usd: 5,
      ledger: [],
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
];
