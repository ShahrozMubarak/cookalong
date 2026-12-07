import type { MockRecipeDetail } from "@/mocks/fixtures/recipes";
import { getOrCreateDeviceId } from "@/lib/cooking";
import { generateUuid } from "@/lib/idempotency";
import { useOfflineStore } from "@/stores/offlineStore";
import {
  createDexieOfflineStore,
  type OfflineOutboxRecord,
  type OfflinePackRecord,
  type OfflineStoreAdapter,
} from "./db";
import { sha256Hex } from "./hash";
import { OFFLINE_MEDIA_CACHE, OFFLINE_PAGES_CACHE } from "./range";

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

export interface OfflineManifestResponse {
  recipe_id: string;
  version_id: string;
  version_no: number;
  etag: string;
  schema_version: number;
  tier: "lite" | "standard";
  total_bytes: number;
  data: {
    recipe_id: string;
    title: string;
    ingredients?: unknown[];
    steps?: unknown[];
    recipe_detail?: MockRecipeDetail;
  };
  assets: Array<{
    id: string;
    role: string;
    kind: "audio" | "image" | "video" | "sfx";
    url: string;
    bytes: number;
    sha256: string;
    mime: string;
  }>;
}

export interface StorageEstimateInfo {
  usage: number;
  quota: number;
  persisted: boolean;
}

function isQuotaError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const name = (err as { name?: string }).name ?? "";
  const msg = String((err as { message?: string }).message ?? "").toLowerCase();
  return (
    name === "QuotaExceededError" ||
    name === "NS_ERROR_DOM_QUOTA_REACHED" ||
    msg.includes("quota")
  );
}

function isAbortError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  return (err as { name?: string }).name === "AbortError";
}

export function isIosNonStandalone(): boolean {
  if (typeof navigator === "undefined" || typeof window === "undefined") return false;
  const ua = navigator.userAgent || "";
  const isIos = /iPad|iPhone|iPod/.test(ua);
  const standalone =
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true ||
    window.matchMedia?.("(display-mode: standalone)")?.matches === true;
  return isIos && !standalone;
}

export class OfflineDownloadManager {
  private store: OfflineStoreAdapter;
  private fetchImpl: typeof fetch;
  private cachesObj: CacheStorage | null;
  private storageObj: StorageManager | null;
  private controllers = new Map<string, AbortController>();

  constructor(options?: {
    store?: OfflineStoreAdapter;
    fetchImpl?: typeof fetch;
    cacheStorage?: CacheStorage | null;
    storageManager?: StorageManager | null;
  }) {
    this.store = options?.store ?? createDexieOfflineStore();
    this.fetchImpl = options?.fetchImpl ?? ((...args) => fetch(...args));
    this.cachesObj =
      options?.cacheStorage !== undefined
        ? options.cacheStorage
        : typeof caches !== "undefined"
          ? caches
          : null;
    this.storageObj =
      options?.storageManager !== undefined
        ? options.storageManager
        : typeof navigator !== "undefined" && navigator.storage
          ? navigator.storage
          : null;
  }

  private syncStoreBadge(record: OfflinePackRecord, progressPct?: number): void {
    const storeState = useOfflineStore.getState();
    const mappedStatus =
      record.status === "update_available"
        ? "update_available"
        : record.status === "updating"
          ? "downloading"
          : record.status;
    const progress =
      progressPct ??
      (record.totalBytes > 0
        ? Math.min(100, Math.round((record.bytesDownloaded / record.totalBytes) * 100))
        : record.status === "ready"
          ? 100
          : 0);
    storeState.upsertDownload({
      recipeId: record.recipeId,
      title: record.title,
      tier: record.tier,
      bytes: record.totalBytes,
      progress,
      status: mappedStatus,
      versionNo: record.versionNo,
      error: record.errorMessage ?? undefined,
    });
  }

  async hydrateStore(): Promise<OfflinePackRecord[]> {
    const packs = await this.store.listPacks();
    for (const pack of packs) {
      this.syncStoreBadge(pack);
    }
    return packs;
  }

  async getPack(idOrSlug: string): Promise<OfflinePackRecord | undefined> {
    return this.store.getPackByIdOrSlug(idOrSlug);
  }

  async listPacks(): Promise<OfflinePackRecord[]> {
    return this.store.listPacks();
  }

  cancelDownload(recipeId: string): void {
    const controller = this.controllers.get(recipeId);
    if (controller) {
      controller.abort();
      this.controllers.delete(recipeId);
    }
  }

  async requestPersistentStorage(): Promise<boolean> {
    if (!this.storageObj?.persist) return false;
    try {
      const granted = await this.storageObj.persist();
      const estimate = await this.getStorageEstimate();
      useOfflineStore.getState().setStorageStats(estimate.usage, estimate.quota, granted);
      return granted;
    } catch {
      return false;
    }
  }

  async getStorageEstimate(): Promise<StorageEstimateInfo> {
    let usage = 0;
    let quota = 0;
    let persisted = false;
    try {
      if (this.storageObj?.estimate) {
        const est = await this.storageObj.estimate();
        usage = est.usage ?? 0;
        quota = est.quota ?? 0;
      }
      if (this.storageObj?.persisted) {
        persisted = await this.storageObj.persisted();
      }
    } catch {
      // ignore unsupported storage estimate
    }
    useOfflineStore.getState().setStorageStats(usage, quota, persisted);
    return { usage, quota, persisted };
  }

  async downloadRecipe(
    idOrSlug: string,
    tier: "lite" | "standard" = "standard",
    options?: {
      onProgress?: (pct: number) => void;
      maxIntegrityRetries?: number;
      signal?: AbortSignal;
      corruptQuery?: boolean;
      fallbackRecipe?: MockRecipeDetail;
    },
  ): Promise<OfflinePackRecord> {
    // Request persistent storage automatically on first download
    const existingPacks = await this.store.listPacks();
    if (existingPacks.length === 0) {
      void this.requestPersistentStorage();
    }

    const controller = new AbortController();
    const signal = options?.signal ?? controller.signal;

    const query = new URLSearchParams({ tier });
    if (options?.corruptQuery) query.set("corrupt", "1");

    const manifestRes = await this.fetchImpl(
      `/api/v1/recipes/${encodeURIComponent(idOrSlug)}/offline-pack?${query.toString()}`,
      { credentials: "include", signal },
    );
    if (!manifestRes.ok) {
      if (manifestRes.status === 507) {
        throw new Error("QuotaExceededError: Insufficient storage space.");
      }
      throw new Error(`Could not fetch offline pack (${manifestRes.status})`);
    }

    const manifest = (await manifestRes.json()) as OfflineManifestResponse;
    const recipeId = manifest.recipe_id;
    this.controllers.set(recipeId, controller);

    const existing = await this.store.getPack(recipeId);
    const isUpdatingExistingReady =
      Boolean(existing) &&
      (existing!.status === "update_available" || existing!.status === "ready") &&
      existing!.versionNo < manifest.version_no;

    const recipeDetail =
      manifest.data.recipe_detail ?? options?.fallbackRecipe ?? existing?.recipeData ?? null;
    const slug = recipeDetail?.slug ?? existing?.slug ?? idOrSlug;

    const previouslyDownloaded =
      existing && existing.versionNo === manifest.version_no && existing.tier === tier
        ? new Set(existing.downloadedAssetUrls)
        : new Set<string>();

    const workingRecord: OfflinePackRecord = {
      recipeId,
      slug,
      title: manifest.data.title || recipeDetail?.title || slug,
      versionId: manifest.version_id,
      versionNo: isUpdatingExistingReady ? existing!.versionNo : manifest.version_no,
      latestVersionNo: manifest.version_no,
      changelog: existing?.changelog ?? null,
      tier,
      status: isUpdatingExistingReady ? "updating" : "downloading",
      bytesDownloaded: existing?.bytesDownloaded ?? 0,
      totalBytes: manifest.total_bytes || manifest.assets.reduce((a, b) => a + b.bytes, 0),
      assetUrls: manifest.assets.map((a) => a.url),
      downloadedAssetUrls: Array.from(previouslyDownloaded),
      recipeData: isUpdatingExistingReady ? existing!.recipeData : recipeDetail,
      errorCode: null,
      errorMessage: null,
      updatedAt: Date.now(),
    };

    await this.store.putPack(workingRecord);
    this.syncStoreBadge(workingRecord, 0);

    try {
      const mediaCache = this.cachesObj ? await this.cachesObj.open(OFFLINE_MEDIA_CACHE) : null;
      const maxRetries = options?.maxIntegrityRetries ?? 2;
      let bytesSoFar = 0;

      for (const asset of manifest.assets) {
        if (signal.aborted) {
          throw new DOMException("Download cancelled", "AbortError");
        }

        // Resume: skip already-verified cached asset
        const alreadyCached =
          previouslyDownloaded.has(asset.url) &&
          (!mediaCache || Boolean(await mediaCache.match(asset.url)));
        if (alreadyCached) {
          bytesSoFar += asset.bytes;
          const pct = Math.min(100, Math.round((bytesSoFar / Math.max(1, workingRecord.totalBytes)) * 100));
          options?.onProgress?.(pct);
          this.syncStoreBadge({ ...workingRecord, bytesDownloaded: bytesSoFar }, pct);
          continue;
        }

        let verifiedBuffer: ArrayBuffer | null = null;
        let verifiedContentType = asset.mime || "application/octet-stream";

        for (let attempt = 0; attempt <= maxRetries; attempt++) {
          if (signal.aborted) {
            throw new DOMException("Download cancelled", "AbortError");
          }
          const assetRes = await this.fetchImpl(asset.url, { signal });
          if (!assetRes.ok) {
            throw new Error(`Asset fetch failed (${assetRes.status})`);
          }
          verifiedContentType = assetRes.headers.get("content-type") || verifiedContentType;
          const buf = await assetRes.arrayBuffer();
          const digest = await sha256Hex(buf);
          if (digest === asset.sha256.toLowerCase()) {
            verifiedBuffer = buf;
            break;
          }
          // Integrity mismatch: delete any stale cache entry and retry
          if (mediaCache) {
            await mediaCache.delete(asset.url).catch(() => false);
          }
        }

        if (!verifiedBuffer) {
          const err = new Error("Checksum verification failed after retry");
          (err as { code?: string }).code = "integrity";
          throw err;
        }

        if (mediaCache) {
          const cacheRes = new Response(verifiedBuffer, {
            status: 200,
            headers: {
              "Content-Type": verifiedContentType,
              "Content-Length": String(verifiedBuffer.byteLength),
              "X-Cookalong-Sha256": asset.sha256,
            },
          });
          await mediaCache.put(asset.url, cacheRes);
        }

        bytesSoFar += verifiedBuffer.byteLength || asset.bytes;
        previouslyDownloaded.add(asset.url);
        workingRecord.downloadedAssetUrls = Array.from(previouslyDownloaded);
        workingRecord.bytesDownloaded = bytesSoFar;
        await this.store.putPack(workingRecord);
        const pct = Math.min(
          100,
          Math.round((bytesSoFar / Math.max(1, workingRecord.totalBytes)) * 100),
        );
        options?.onProgress?.(pct);
        this.syncStoreBadge(workingRecord, pct);
      }

      // Cache offline cooking & downloads pages best-effort so SW serves them cleanly offline
      if (this.cachesObj) {
        try {
          const pagesCache = await this.cachesObj.open(OFFLINE_PAGES_CACHE);
          const cookPath = `/cook/${recipeId}`;
          const downloadsPath = "/downloads";
          for (const pageUrl of [cookPath, downloadsPath]) {
            const pageRes = await this.fetchImpl(pageUrl, { credentials: "include", signal }).catch(
              () => null,
            );
            if (pageRes?.ok && !pageRes.redirected) {
              const html = await pageRes.text();
              await pagesCache
                .put(
                  pageUrl,
                  new Response(html, {
                    status: 200,
                    headers: { "Content-Type": "text/html; charset=utf-8" },
                  }),
                )
                .catch(() => undefined);
            }
          }
        } catch {
          // Best-effort shell cache; never fail pack download
        }
      }

      const finalRecord: OfflinePackRecord = {
        ...workingRecord,
        versionId: manifest.version_id,
        versionNo: manifest.version_no,
        latestVersionNo: manifest.version_no,
        changelog: null,
        recipeData: recipeDetail,
        status: "ready",
        bytesDownloaded: workingRecord.totalBytes,
        errorCode: null,
        errorMessage: null,
        updatedAt: Date.now(),
      };
      await this.store.putPack(finalRecord);
      this.syncStoreBadge(finalRecord, 100);
      options?.onProgress?.(100);

      // Register download in backend / MSW best-effort
      void this.fetchImpl("/api/v1/offline/downloads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          recipe_id: recipeId,
          version_id: manifest.version_id,
          tier,
          device_id: getOrCreateDeviceId(),
        }),
      }).catch(() => undefined);

      void this.getStorageEstimate();
      return finalRecord;
    } catch (err) {
      const errorCode: OfflinePackRecord["errorCode"] = isAbortError(err)
        ? "cancelled"
        : isQuotaError(err)
          ? "quota"
          : (err as { code?: string })?.code === "integrity"
            ? "integrity"
            : "network";
      const errorMessage =
        err instanceof Error ? err.message : "Offline download interrupted.";

      if (isUpdatingExistingReady && existing) {
        const preserved: OfflinePackRecord = {
          ...existing,
          status: "update_available",
          errorCode,
          errorMessage,
          updatedAt: Date.now(),
        };
        await this.store.putPack(preserved);
        this.syncStoreBadge(preserved);
      } else {
        const failedRecord: OfflinePackRecord = {
          ...workingRecord,
          status: "failed",
          errorCode,
          errorMessage,
          updatedAt: Date.now(),
        };
        await this.store.putPack(failedRecord);
        this.syncStoreBadge(failedRecord);
      }
      throw err;
    } finally {
      this.controllers.delete(recipeId);
    }
  }

  async checkForUpdates(): Promise<OfflinePackRecord[]> {
    const packs = await this.store.listPacks();
    const readyPacks = packs.filter(
      (p) => p.status === "ready" || p.status === "update_available",
    );
    if (readyPacks.length === 0) return packs;

    try {
      const res = await this.fetchImpl("/api/v1/offline/check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(
          readyPacks.map((p) => ({
            recipe_id: p.recipeId,
            version_no: p.versionNo,
          })),
        ),
      });
      if (!res.ok) return packs;
      const json = (await res.json()) as {
        updates?: Array<{
          recipe_id: string;
          latest_version_no: number;
          changelog: string;
        }>;
      };
      const updateMap = new Map((json.updates ?? []).map((u) => [u.recipe_id, u]));
      for (const pack of readyPacks) {
        const update = updateMap.get(pack.recipeId);
        if (update && update.latest_version_no > pack.versionNo) {
          const updated: OfflinePackRecord = {
            ...pack,
            status: "update_available",
            latestVersionNo: update.latest_version_no,
            changelog: update.changelog,
          };
          await this.store.putPack(updated);
          this.syncStoreBadge(updated);
        }
      }
    } catch {
      // Offline / transient check failure should keep existing ready packs untouched
    }

    return this.store.listPacks();
  }

  async updateRecipe(recipeId: string): Promise<OfflinePackRecord> {
    const existing = await this.store.getPack(recipeId);
    const tier = existing?.tier ?? "standard";
    return this.downloadRecipe(recipeId, tier, {
      fallbackRecipe: existing?.recipeData ?? undefined,
    });
  }

  async removeRecipe(recipeId: string): Promise<void> {
    const target = await this.store.getPack(recipeId);
    await this.store.deletePack(recipeId);
    useOfflineStore.getState().removeDownload(recipeId);

    if (target && this.cachesObj) {
      const remaining = await this.store.listPacks();
      const stillUsed = new Set(remaining.flatMap((p) => p.assetUrls));
      const mediaCache = await this.cachesObj.open(OFFLINE_MEDIA_CACHE);
      for (const url of target.assetUrls) {
        if (!stillUsed.has(url)) {
          await mediaCache.delete(url).catch(() => false);
        }
      }
    }

    void this.fetchImpl(`/api/v1/offline/downloads/${encodeURIComponent(recipeId)}`, {
      method: "DELETE",
      credentials: "include",
    }).catch(() => undefined);
    void this.getStorageEstimate();
  }

  async removeAll(): Promise<void> {
    const packs = await this.store.listPacks();
    await this.store.clearPacks();
    for (const p of packs) {
      useOfflineStore.getState().removeDownload(p.recipeId);
    }
    if (this.cachesObj) {
      await this.cachesObj.delete(OFFLINE_MEDIA_CACHE).catch(() => false);
    }
    void this.getStorageEstimate();
  }

  async enqueueOutboxMutation(
    input: Omit<OfflineOutboxRecord, "id" | "idempotencyKey" | "createdAt" | "attempts">,
  ): Promise<void> {
    await this.store.enqueueOutbox({
      ...input,
      idempotencyKey: generateUuid(),
      createdAt: Date.now(),
      attempts: 0,
    });
  }

  async listOutbox(): Promise<OfflineOutboxRecord[]> {
    return this.store.listOutbox();
  }

  async flushOutbox(nowMs = Date.now()): Promise<{ sent: number; dropped: number }> {
    const entries = await this.store.listOutbox();
    if (entries.length === 0) return { sent: 0, dropped: 0 };

    const staleIds: number[] = [];
    const fresh: OfflineOutboxRecord[] = [];
    for (const item of entries) {
      if (nowMs - item.createdAt > SEVEN_DAYS_MS && item.id !== undefined) {
        staleIds.push(item.id);
      } else {
        fresh.push(item);
      }
    }
    await this.store.deleteOutboxIds(staleIds);

    let sent = 0;
    const sessionEvents = fresh.filter((e) => e.kind === "session_event");
    if (sessionEvents.length > 0) {
      try {
        const res = await this.fetchImpl("/api/v1/offline/events", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({
            device_id: getOrCreateDeviceId(),
            events: sessionEvents.map((e) => e.payload),
          }),
        });
        if (res.ok) {
          const ids = sessionEvents.map((e) => e.id).filter((id): id is number => id !== undefined);
          await this.store.deleteOutboxIds(ids);
          sent += sessionEvents.length;
        }
      } catch {
        // Stay queued for next online event
      }
    }

    const otherMutations = fresh.filter((e) => e.kind !== "session_event");
    for (const entry of otherMutations) {
      try {
        const res = await this.fetchImpl(entry.endpoint, {
          method: entry.method,
          headers: {
            "Content-Type": "application/json",
            "Idempotency-Key": entry.idempotencyKey,
          },
          credentials: "include",
          body: entry.payload !== undefined ? JSON.stringify(entry.payload) : undefined,
        });
        if (res.ok && entry.id !== undefined) {
          await this.store.deleteOutboxIds([entry.id]);
          sent += 1;
        }
      } catch {
        break;
      }
    }

    return { sent, dropped: staleIds.length };
  }
}
