import { beforeEach, describe, expect, it, vi } from "vitest";
import { createDexieOfflineStore } from "./db";
import { sha256Hex } from "./hash";
import { OfflineDownloadManager } from "./manager";
import { createRangeResponse, parseByteRange } from "./range";

function createMemoryCacheStorage(): {
  cacheStorage: CacheStorage;
  stores: Map<string, Map<string, Response>>;
  quotaOnPut: { fail: boolean };
} {
  const stores = new Map<string, Map<string, Response>>();
  const quotaOnPut = { fail: false };

  const makeCache = (name: string): Cache => {
    if (!stores.has(name)) stores.set(name, new Map());
    const map = stores.get(name)!;
    return {
      async match(req: RequestInfo | URL) {
        const key = typeof req === "string" ? req : req instanceof URL ? req.toString() : req.url;
        const found = map.get(key);
        return found ? found.clone() : undefined;
      },
      async put(req: RequestInfo | URL, res: Response) {
        if (quotaOnPut.fail) {
          throw new DOMException("Storage quota exceeded", "QuotaExceededError");
        }
        const key = typeof req === "string" ? req : req instanceof URL ? req.toString() : req.url;
        map.set(key, res.clone());
      },
      async delete(req: RequestInfo | URL) {
        const key = typeof req === "string" ? req : req instanceof URL ? req.toString() : req.url;
        return map.delete(key);
      },
      async keys() {
        return [];
      },
      async add() {},
      async addAll() {},
      async matchAll() {
        return [];
      },
    } as unknown as Cache;
  };

  return {
    stores,
    quotaOnPut,
    cacheStorage: {
      async open(name: string) {
        return makeCache(name);
      },
      async delete(name: string) {
        return stores.delete(name);
      },
      async has(name: string) {
        return stores.has(name);
      },
      async keys() {
        return Array.from(stores.keys());
      },
      async match() {
        return undefined;
      },
    } as unknown as CacheStorage,
  };
}

describe("Stage 10: Range SW helper, SHA-256, OfflineDownloadManager & Outbox", () => {
  const sampleBytes = new TextEncoder().encode("0123456789abcdef");

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("parses byte ranges and builds 206 Partial Content / 416 / 200 responses", async () => {
    expect(parseByteRange("bytes=0-3", 16)).toEqual({ start: 0, end: 3 });
    expect(parseByteRange("bytes=10-", 16)).toEqual({ start: 10, end: 15 });
    expect(parseByteRange("bytes=-4", 16)).toEqual({ start: 12, end: 15 });
    expect(parseByteRange("bytes=99-100", 16)).toBeNull();

    const fullRes = new Response(sampleBytes, {
      status: 200,
      headers: { "Content-Type": "audio/wav" },
    });
    const partial = await createRangeResponse(fullRes.clone(), "bytes=2-5");
    expect(partial.status).toBe(206);
    expect(partial.headers.get("Content-Range")).toBe("bytes 2-5/16");
    expect(await partial.text()).toBe("2345");

    const unsat = await createRangeResponse(fullRes.clone(), "bytes=100-200");
    expect(unsat.status).toBe(416);

    const whole = await createRangeResponse(fullRes.clone(), null);
    expect(whole.status).toBe(200);
    expect(await whole.text()).toBe("0123456789abcdef");
  });

  it("downloads with progress, verifies SHA-256, retries corrupted assets, and resumes interrupted downloads", async () => {
    const validSha = await sha256Hex(sampleBytes.buffer);
    const { cacheStorage } = createMemoryCacheStorage();
    const store = createDexieOfflineStore();
    const persistMock = vi.fn().mockResolvedValue(true);

    let assetCalls = 0;
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/offline-pack")) {
        return new Response(
          JSON.stringify({
            recipe_id: "rec-1",
            version_id: "ver-1",
            version_no: 1,
            etag: "v1",
            schema_version: 1,
            tier: "standard",
            total_bytes: 32,
            data: { recipe_id: "rec-1", title: "Test Biryani" },
            assets: [
              { id: "a1", role: "step_1", kind: "audio", url: "/audio/1.wav", bytes: 16, sha256: validSha, mime: "audio/wav" },
              { id: "a2", role: "step_2", kind: "audio", url: "/audio/2.wav", bytes: 16, sha256: validSha, mime: "audio/wav" },
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (url.startsWith("/audio/")) {
        assetCalls += 1;
        // First fetch for asset 1 is corrupt -> triggers delete & retry automatically
        if (assetCalls === 1) {
          return new Response(new TextEncoder().encode("CORRUPTED_BYTES!"), { status: 200 });
        }
        return new Response(sampleBytes, { status: 200, headers: { "Content-Type": "audio/wav" } });
      }
      return new Response(JSON.stringify({ ok: true }), { status: 201 });
    });

    const mgr = new OfflineDownloadManager({
      store,
      cacheStorage,
      fetchImpl: fetchMock as unknown as typeof fetch,
      storageManager: {
        persist: persistMock,
        persisted: async () => true,
        estimate: async () => ({ usage: 32, quota: 1_000_000 }),
      } as unknown as StorageManager,
    });

    const progressValues: number[] = [];
    const pack = await mgr.downloadRecipe("rec-1", "standard", {
      onProgress: (p) => progressValues.push(p),
    });

    expect(persistMock).toHaveBeenCalledTimes(1);
    expect(pack.status).toBe("ready");
    expect(progressValues).toEqual([50, 100, 100]);
    expect(assetCalls).toBe(3); // 1 corrupt + 1 valid retry + 1 valid second asset

    // Re-downloading same version skips already cached assets (resume contract)
    assetCalls = 0;
    const resumed = await mgr.downloadRecipe("rec-1", "standard");
    expect(resumed.status).toBe("ready");
    expect(assetCalls).toBe(0);
  });

  it("handles QuotaExceededError cleanly and preserves existing ready version if update fails", async () => {
    const validSha = await sha256Hex(sampleBytes.buffer);
    const { cacheStorage, quotaOnPut } = createMemoryCacheStorage();
    const store = createDexieOfflineStore();

    let serverVersion = 1;
    let failV2Asset = false;

    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/offline-pack")) {
        return new Response(
          JSON.stringify({
            recipe_id: "rec-2",
            version_id: `ver-${serverVersion}`,
            version_no: serverVersion,
            etag: `v${serverVersion}`,
            schema_version: 1,
            tier: "lite",
            total_bytes: 16,
            data: { recipe_id: "rec-2", title: `Chai v${serverVersion}` },
            assets: [
              { id: "a1", role: "step_1", kind: "audio", url: "/audio/chai.wav", bytes: 16, sha256: validSha, mime: "audio/wav" },
            ],
          }),
          { status: 200 },
        );
      }
      if (url.includes("/offline/check")) {
        return new Response(
          JSON.stringify({
            updates: [
              {
                recipe_id: "rec-2",
                downloaded_version_no: 1,
                latest_version_no: 2,
                latest_version_id: "ver-2",
                changelog: "Added cardamom crush timing",
                changelogs: [],
                updated_at: new Date().toISOString(),
              },
            ],
            up_to_date: [],
          }),
          { status: 200 },
        );
      }
      if (url.includes("/audio/")) {
        if (failV2Asset) return new Response(null, { status: 500 });
        return new Response(sampleBytes, { status: 200 });
      }
      return new Response("{}", { status: 200 });
    });

    const mgr = new OfflineDownloadManager({
      store,
      cacheStorage,
      fetchImpl: fetchMock as unknown as typeof fetch,
      storageManager: null,
    });

    // Quota failure marks failed with errorCode=quota
    quotaOnPut.fail = true;
    await expect(mgr.downloadRecipe("rec-2", "lite")).rejects.toThrow(/quota/i);
    expect((await mgr.getPack("rec-2"))?.errorCode).toBe("quota");

    // Recover space -> download v1 ready
    quotaOnPut.fail = false;
    await mgr.downloadRecipe("rec-2", "lite");
    await mgr.checkForUpdates();
    expect((await mgr.getPack("rec-2"))?.status).toBe("update_available");

    // Failed update keeps old v1 data intact
    serverVersion = 2;
    failV2Asset = true;
    await expect(mgr.updateRecipe("rec-2")).rejects.toThrow();
    const kept = await mgr.getPack("rec-2");
    expect(kept?.versionNo).toBe(1);
    expect(kept?.status).toBe("update_available");
  });

  it("flushes offline outbox events to /v1/offline/events and drops events older than 7 days", async () => {
    const store = createDexieOfflineStore();
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ accepted_count: 1 }), { status: 200 }));
    const mgr = new OfflineDownloadManager({
      store,
      cacheStorage: null,
      fetchImpl: fetchMock as unknown as typeof fetch,
      storageManager: null,
    });

    // Add 1 fresh event + 1 stale (8 days old) event directly in store
    const now = Date.now();
    await store.enqueueOutbox({
      kind: "session_event",
      idempotencyKey: "k-old",
      endpoint: "/api/v1/offline/events",
      method: "POST",
      payload: { id: "e-old", type: "step_change", current_step: 1 },
      createdAt: now - 8 * 24 * 60 * 60 * 1000,
      attempts: 0,
    });
    await mgr.enqueueOutboxMutation({
      kind: "session_event",
      endpoint: "/api/v1/offline/events",
      method: "POST",
      payload: { id: "e-new", type: "step_change", current_step: 2 },
    });

    const result = await mgr.flushOutbox(now);
    expect(result).toEqual({ sent: 1, dropped: 1 });
    expect(await mgr.listOutbox()).toHaveLength(0);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
