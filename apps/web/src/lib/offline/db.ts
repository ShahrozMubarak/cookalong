import Dexie, { type EntityTable } from "dexie";
import type { MockRecipeDetail } from "@/mocks/fixtures/recipes";

export type OfflinePackStatus =
  | "downloading"
  | "ready"
  | "updating"
  | "update_available"
  | "failed";

export interface OfflinePackRecord {
  recipeId: string;
  slug: string;
  title: string;
  versionId: string;
  versionNo: number;
  latestVersionNo: number | null;
  changelog: string | null;
  tier: "lite" | "standard";
  status: OfflinePackStatus;
  bytesDownloaded: number;
  totalBytes: number;
  assetUrls: string[];
  downloadedAssetUrls: string[];
  recipeData: MockRecipeDetail | null;
  errorCode: "quota" | "integrity" | "network" | "cancelled" | null;
  errorMessage: string | null;
  updatedAt: number;
}

export interface OfflineOutboxRecord {
  id?: number;
  kind: "session_event" | "like" | "save" | "shopping_list";
  idempotencyKey: string;
  endpoint: string;
  method: "POST" | "PUT" | "DELETE";
  payload: unknown;
  createdAt: number;
  attempts: number;
}

class CookalongOfflineDb extends Dexie {
  packs!: EntityTable<OfflinePackRecord, "recipeId">;
  outbox!: EntityTable<OfflineOutboxRecord, "id">;

  constructor() {
    super("cookalong_offline");
    this.version(1).stores({
      packs: "recipeId, slug, status, updatedAt",
      outbox: "++id, kind, idempotencyKey, createdAt",
    });
  }
}

export interface OfflineStoreAdapter {
  getPack(recipeId: string): Promise<OfflinePackRecord | undefined>;
  getPackByIdOrSlug(idOrSlug: string): Promise<OfflinePackRecord | undefined>;
  listPacks(): Promise<OfflinePackRecord[]>;
  putPack(record: OfflinePackRecord): Promise<void>;
  deletePack(recipeId: string): Promise<void>;
  clearPacks(): Promise<void>;
  enqueueOutbox(entry: Omit<OfflineOutboxRecord, "id">): Promise<number>;
  listOutbox(): Promise<OfflineOutboxRecord[]>;
  deleteOutboxIds(ids: number[]): Promise<void>;
}

let dbInstance: CookalongOfflineDb | null = null;

function getDexieDb(): CookalongOfflineDb | null {
  if (typeof indexedDB === "undefined") return null;
  if (!dbInstance) {
    dbInstance = new CookalongOfflineDb();
  }
  return dbInstance;
}

export function createDexieOfflineStore(): OfflineStoreAdapter {
  const memPacks = new Map<string, OfflinePackRecord>();
  const memOutbox: OfflineOutboxRecord[] = [];
  let nextId = 1;

  return {
    async getPack(recipeId) {
      const db = getDexieDb();
      if (!db) return memPacks.get(recipeId);
      return db.packs.get(recipeId);
    },
    async getPackByIdOrSlug(idOrSlug) {
      const db = getDexieDb();
      if (!db) {
        return Array.from(memPacks.values()).find(
          (p) => p.recipeId === idOrSlug || p.slug === idOrSlug,
        );
      }
      const byId = await db.packs.get(idOrSlug);
      if (byId) return byId;
      return db.packs.where("slug").equals(idOrSlug).first();
    },
    async listPacks() {
      const db = getDexieDb();
      if (!db) return Array.from(memPacks.values()).sort((a, b) => b.updatedAt - a.updatedAt);
      return db.packs.orderBy("updatedAt").reverse().toArray();
    },
    async putPack(record) {
      const db = getDexieDb();
      if (!db) {
        memPacks.set(record.recipeId, record);
        return;
      }
      await db.packs.put(record);
    },
    async deletePack(recipeId) {
      const db = getDexieDb();
      if (!db) {
        memPacks.delete(recipeId);
        return;
      }
      await db.packs.delete(recipeId);
    },
    async clearPacks() {
      const db = getDexieDb();
      if (!db) {
        memPacks.clear();
        return;
      }
      await db.packs.clear();
    },
    async enqueueOutbox(entry) {
      const db = getDexieDb();
      if (!db) {
        const id = nextId++;
        memOutbox.push({ ...entry, id });
        return id;
      }
      return (await db.outbox.add(entry)) ?? 0;
    },
    async listOutbox() {
      const db = getDexieDb();
      if (!db) return [...memOutbox].sort((a, b) => a.createdAt - b.createdAt);
      return db.outbox.orderBy("createdAt").toArray();
    },
    async deleteOutboxIds(ids) {
      if (ids.length === 0) return;
      const db = getDexieDb();
      if (!db) {
        const set = new Set(ids);
        for (let i = memOutbox.length - 1; i >= 0; i--) {
          if (set.has(memOutbox[i]!.id!)) memOutbox.splice(i, 1);
        }
        return;
      }
      await db.outbox.bulkDelete(ids);
    },
  };
}
