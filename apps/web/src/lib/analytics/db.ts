import { Dexie, type EntityTable } from "dexie";

export interface StoredAnalyticsEvent {
  id?: number;
  kind: string;
  recipe_id?: string;
  version_no?: number;
  step_id?: string | null;
  step_position?: number;
  position_ms?: number | null;
  duration_ms?: number | null;
  source: string;
  device: string;
  anon_id: string;
  session_id: string;
  occurred_at: string;
  createdAt: number;
}

export interface AnalyticsStorageAdapter {
  add: (event: Omit<StoredAnalyticsEvent, "id">) => Promise<number>;
  list: (limit: number) => Promise<StoredAnalyticsEvent[]>;
  bulkDelete: (ids: number[]) => Promise<void>;
  deleteOlderThan: (cutoffMs: number) => Promise<number>;
  clear: () => Promise<void>;
}

class AnalyticsDexieDb extends Dexie {
  events!: EntityTable<StoredAnalyticsEvent, "id">;

  constructor() {
    super("cookalong_analytics");
    this.version(1).stores({
      events: "++id, createdAt",
    });
  }
}

export function createMemoryAnalyticsStorage(): AnalyticsStorageAdapter {
  let seq = 1;
  const rows: StoredAnalyticsEvent[] = [];

  return {
    async add(event) {
      const id = seq++;
      rows.push({ ...event, id });
      return id;
    },
    async list(limit) {
      return rows.slice(0, limit);
    },
    async bulkDelete(ids) {
      const idSet = new Set(ids);
      for (let i = rows.length - 1; i >= 0; i--) {
        const id = rows[i]?.id;
        if (id !== undefined && idSet.has(id)) {
          rows.splice(i, 1);
        }
      }
    },
    async deleteOlderThan(cutoffMs) {
      let deleted = 0;
      for (let i = rows.length - 1; i >= 0; i--) {
        if ((rows[i]?.createdAt ?? 0) < cutoffMs) {
          rows.splice(i, 1);
          deleted++;
        }
      }
      return deleted;
    },
    async clear() {
      rows.length = 0;
    },
  };
}

let dbInstance: AnalyticsDexieDb | null = null;

function getDb(): AnalyticsDexieDb {
  if (!dbInstance) {
    dbInstance = new AnalyticsDexieDb();
  }
  return dbInstance;
}

export function createDefaultAnalyticsStorage(): AnalyticsStorageAdapter {
  if (typeof indexedDB === "undefined") {
    return createMemoryAnalyticsStorage();
  }

  return {
    async add(event) {
      return Number(await getDb().events.add(event));
    },
    async list(limit) {
      return getDb().events.orderBy("id").limit(limit).toArray();
    },
    async bulkDelete(ids) {
      await getDb().events.bulkDelete(ids);
    },
    async deleteOlderThan(cutoffMs) {
      return getDb().events.where("createdAt").below(cutoffMs).delete();
    },
    async clear() {
      await getDb().events.clear();
    },
  };
}
