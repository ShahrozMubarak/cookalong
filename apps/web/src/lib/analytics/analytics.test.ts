import { beforeEach, describe, expect, it, vi } from "vitest";
import { AnalyticsClient } from "./client";
import { createMemoryAnalyticsStorage } from "./db";

const RECIPE_UUID = "10000000-0000-4000-8000-000000000001";

describe("Stage 5: Analytics client", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
  });

  it("batches up to batchSize and clears flushed rows", async () => {
    const storage = createMemoryAnalyticsStorage();
    let clock = 1_700_000_000_000;
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ accepted: 2 }), { status: 202 }));

    const client = new AnalyticsClient({
      storage,
      batchSize: 2,
      dedupeWindowMs: 500,
      now: () => clock,
      fetchImpl: fetchMock as unknown as typeof fetch,
    });

    await client.track({ kind: "view", recipeId: RECIPE_UUID, source: "feed" });
    expect(fetchMock).not.toHaveBeenCalled();

    clock += 1000;
    await client.track({ kind: "step_enter", recipeId: RECIPE_UUID, stepPosition: 1 });
    await vi.waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    const body = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body));
    expect(body.events).toHaveLength(2);
    expect(body.events[0].kind).toBe("recipe_view");
    expect(body.events[1].kind).toBe("step_view");
    expect(await storage.list(10)).toHaveLength(0);
  });

  it("deduplicates rapid navigation bursts within dedupeWindowMs", async () => {
    const storage = createMemoryAnalyticsStorage();
    const client = new AnalyticsClient({
      storage,
      dedupeWindowMs: 1500,
      now: () => 1_700_000_000_000,
    });

    const first = await client.track({ kind: "view", recipeId: RECIPE_UUID, source: "feed" });
    const duplicate = await client.track({ kind: "view", recipeId: RECIPE_UUID, source: "feed" });

    expect(first).toBe(true);
    expect(duplicate).toBe(false);
    expect(await storage.list(10)).toHaveLength(1);
  });

  it("drops events older than 7 days before flushing", async () => {
    const storage = createMemoryAnalyticsStorage();
    const eightDaysMs = 8 * 24 * 60 * 60 * 1000;
    let clock = 1_700_000_000_000;
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ accepted: 1 }), { status: 202 }));

    const client = new AnalyticsClient({
      storage,
      now: () => clock,
      fetchImpl: fetchMock as unknown as typeof fetch,
    });

    await client.track({ kind: "view", recipeId: RECIPE_UUID });
    clock += eightDaysMs;
    await client.track({ kind: "cook_start", recipeId: RECIPE_UUID });

    const res = await client.flush();
    expect(res.droppedStale).toBe(1);
    expect(res.sent).toBe(1);
  });

  it("sends queued batch via sendBeacon on pagehide", async () => {
    const storage = createMemoryAnalyticsStorage();
    const beaconMock = vi.fn().mockReturnValue(true);

    const client = new AnalyticsClient({
      storage,
      sendBeaconImpl: beaconMock,
      now: () => 1_700_000_000_000,
    });

    await client.track({ kind: "cook_abandon", recipeId: RECIPE_UUID });
    const sent = await client.flushOnPageHide();

    expect(sent).toBe(true);
    expect(beaconMock).toHaveBeenCalledTimes(1);
    expect(beaconMock.mock.calls[0]?.[0]).toBe("/api/v1/events");
    expect(await storage.list(10)).toHaveLength(0);
  });

  it("honors consent revocation and keeps failed batches persisted", async () => {
    const storage = createMemoryAnalyticsStorage();
    const failFetch = vi.fn().mockRejectedValue(new Error("offline"));

    const client = new AnalyticsClient({
      storage,
      fetchImpl: failFetch as unknown as typeof fetch,
      now: () => 1_700_000_000_000,
    });

    await client.track({ kind: "view", recipeId: RECIPE_UUID });
    const failed = await client.flush();
    expect(failed.sent).toBe(0);
    expect(await storage.list(10)).toHaveLength(1);

    await client.setConsent(false);
    expect(client.hasConsent()).toBe(false);
    expect(await storage.list(10)).toHaveLength(0);

    const trackedWhileRevoked = await client.track({ kind: "cook_start", recipeId: RECIPE_UUID });
    expect(trackedWhileRevoked).toBe(false);
  });
});
