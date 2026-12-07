import { beforeEach, describe, expect, it } from "vitest";
import { copy } from "@cookalong/config";
import { mapApiError, type MapApiErrorInput, type MappedErrorKind } from "./errors";
import { clearIdempotencyKey, getOrCreateIdempotencyKey } from "./idempotency";
import { consumeIntent, sanitizeReturnTo, saveIntent } from "./intent";
import { useCookingStore } from "@/stores/cookingStore";
import { useOfflineStore } from "@/stores/offlineStore";
import { usePlayerStore } from "@/stores/playerStore";
import { useRecorderStore } from "@/stores/recorderStore";
import { useUiStore } from "@/stores/uiStore";

describe("mapApiError table-driven coverage", () => {
  const cases: Array<{
    name: string;
    input: MapApiErrorInput;
    kind: MappedErrorKind;
    message: string;
    retryAfter?: number;
    hasFieldErrors?: boolean;
  }> = [
    {
      name: "400 validation with errors array",
      input: {
        status: 400,
        problem: {
          code: "VALIDATION_ERROR",
          detail: "INTERNAL_SQL_SECRET_LEAK",
          errors: [{ field: "title", message: "Too short" }],
          request_id: "req-400",
        },
      },
      kind: "validation",
      message: copy.errors.validation,
      hasFieldErrors: true,
    },
    {
      name: "422 validation with fieldErrors map",
      input: {
        status: 422,
        problem: { fieldErrors: { email: "Invalid email" } },
      },
      kind: "validation",
      message: copy.errors.validation,
      hasFieldErrors: true,
    },
    {
      name: "401 unauthorized",
      input: { status: 401, problem: { detail: "Bad token stack trace" } },
      kind: "unauthorized",
      message: copy.errors.unauthorized,
    },
    {
      name: "403 forbidden",
      input: { status: 403 },
      kind: "forbidden",
      message: copy.errors.forbidden,
    },
    {
      name: "404 not found",
      input: { status: 404, problem: { code: "RECIPE_NOT_FOUND" } },
      kind: "not_found",
      message: copy.errors.notFound,
    },
    {
      name: "409 conflict",
      input: { status: 409 },
      kind: "conflict",
      message: copy.errors.conflict,
    },
    {
      name: "413 payload too large",
      input: { status: 413 },
      kind: "payload_too_large",
      message: copy.errors.payloadTooLarge,
    },
    {
      name: "429 rate limited with Retry-After header",
      input: { status: 429, retryAfterHeader: "12" },
      kind: "rate_limited",
      message: copy.errors.rateLimited,
      retryAfter: 12,
    },
    {
      name: "QUOTA_EXCEEDED",
      input: { status: 402, problem: { code: "QUOTA_EXCEEDED" } },
      kind: "quota_exceeded",
      message: copy.errors.quotaExceeded,
    },
    {
      name: "503 unavailable",
      input: { status: 503, retryAfterHeader: "60" },
      kind: "unavailable",
      message: copy.errors.unavailable,
      retryAfter: 60,
    },
    {
      name: "offline navigator",
      input: { isOnline: false, status: 503 },
      kind: "offline",
      message: copy.errors.offline,
    },
    {
      name: "network TypeError",
      input: { error: new TypeError("Failed to fetch") },
      kind: "offline",
      message: copy.errors.offline,
    },
    {
      name: "500 fallback never leaks internal detail",
      input: { status: 500, problem: { detail: "pg password fail", request_id: "req-500" } },
      kind: "unknown",
      message: copy.errors.unknown,
    },
  ];

  it.each(cases)("$name", (c) => {
    const mapped = mapApiError({ isOnline: true, ...c.input });
    expect(mapped.kind).toBe(c.kind);
    expect(mapped.message).toBe(c.message);
    if (c.retryAfter !== undefined) {
      expect(mapped.retryAfter).toBe(c.retryAfter);
    }
    if (c.hasFieldErrors) {
      expect(mapped.fieldErrors).toBeDefined();
    }
    expect(mapped.message).not.toContain("INTERNAL_SQL_SECRET_LEAK");
    expect(mapped.message).not.toContain("pg password");
  });
});

describe("idempotency, intent preservation & Zustand stores", () => {
  beforeEach(() => {
    window.sessionStorage.clear();
  });

  it("reuses idempotency key across retries and resets after clear", () => {
    const k1 = getOrCreateIdempotencyKey("publish:r1");
    const k2 = getOrCreateIdempotencyKey("publish:r1");
    expect(k1).toBe(k2);
    clearIdempotencyKey("publish:r1");
    const k3 = getOrCreateIdempotencyKey("publish:r1");
    expect(k3).not.toBe(k1);
  });

  it("blocks open-redirect returnTo values and replays safe intent", () => {
    expect(sanitizeReturnTo("https://evil.com/phish")).toBe("/feed");
    expect(sanitizeReturnTo("//evil.com")).toBe("/feed");
    expect(sanitizeReturnTo("javascript:alert(1)")).toBe("/feed");
    expect(sanitizeReturnTo("/r/lahori-chicken-karahi?step=2")).toBe(
      "/r/lahori-chicken-karahi?step=2",
    );

    saveIntent({
      action: "save",
      payload: { recipeId: "r1" },
      returnTo: "//evil.com",
    });
    const consumed = consumeIntent();
    expect(consumed?.action).toBe("save");
    expect(consumed?.returnTo).toBe("/feed");
    expect(consumeIntent()).toBeNull();
  });

  it("updates player, cooking, offline, ui and recorder stores cleanly", () => {
    usePlayerStore.getState().loadRecipe({
      recipeId: "r1",
      recipeSlug: "karahi",
      recipeTitle: "Karahi",
      totalSteps: 4,
    });
    expect(usePlayerStore.getState().recipeId).toBe("r1");

    useCookingStore.getState().startSession({ sessionId: "s1", recipeId: "r1", servings: 6 });
    useCookingStore.getState().toggleIngredient("ing-1");
    expect(useCookingStore.getState().checkedIngredients).toEqual(["ing-1"]);

    useOfflineStore.getState().setSwUpdateWaiting(true);
    expect(useOfflineStore.getState().swUpdateWaiting).toBe(true);

    useUiStore.getState().setTextSize("large");
    expect(useUiStore.getState().textSize).toBe("large");

    useRecorderStore.getState().setStatus("recording");
    expect(useRecorderStore.getState().status).toBe("recording");
  });
});
