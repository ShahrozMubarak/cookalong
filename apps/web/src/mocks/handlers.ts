import { delay, http, HttpResponse } from "msw";
import { DEFAULT_FEATURE_FLAGS } from "@cookalong/config";
import { MOCK_RECIPES, toRecipeSummary } from "./fixtures/recipes";
import { MOCK_USERS } from "./fixtures/users";

let activeMockScenario: "normal" | "slow" | "offline" | "errors" | "quota" = "normal";

export function setMockScenario(mode: typeof activeMockScenario) {
  activeMockScenario = mode;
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

  http.get("*/v1/me", ({ request }) => {
    const auth = request.headers.get("authorization");
    if (!auth) {
      return problemJson(401, "UNAUTHORIZED", "Authentication required", "Log in to continue.");
    }
    return HttpResponse.json(MOCK_USERS.viewer);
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

  http.post("*/v1/events", () =>
    HttpResponse.json({ accepted: 1, filtered_bots: 0, daily_rows_updated: 1 }, { status: 202 }),
  ),

  http.get("*/v1/search/suggest", ({ request }) => {
    const q = new URL(request.url).searchParams.get("q")?.toLowerCase() ?? "";
    const suggestions = publicPublished()
      .filter((r) => !q || r.title.toLowerCase().includes(q))
      .slice(0, 6)
      .map((r) => ({ type: "recipe", text: r.title, slug: r.slug, id: r.id }));
    return HttpResponse.json({ suggestions });
  }),
];
