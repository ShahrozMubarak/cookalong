import { Dexie, type EntityTable } from "dexie";
import { generateUuid } from "@/lib/idempotency";

export interface SessionSyncPayload {
  recipe_id?: string;
  version_id?: string;
  current_step?: number;
  servings?: number;
  device_id?: string;
  client_updated_at?: string;
  abandon?: boolean;
  state?: {
    timers?: Array<{
      id: string;
      label: string;
      duration_seconds: number;
      started_at: string;
      paused_at?: string;
    }>;
    checked_ingredients?: string[];
    notes?: string;
  };
}

export interface OutboxMutation {
  id?: number;
  sessionId: string;
  payload: SessionSyncPayload;
  idempotencyKey: string;
  createdAt: number;
}

export interface SessionOutboxStorage {
  enqueue: (entry: Omit<OutboxMutation, "id">) => Promise<number>;
  list: () => Promise<OutboxMutation[]>;
  remove: (ids: number[]) => Promise<void>;
}

class SessionOutboxDb extends Dexie {
  mutations!: EntityTable<OutboxMutation, "id">;

  constructor() {
    super("cookalong_session_outbox");
    this.version(1).stores({
      mutations: "++id, sessionId, createdAt",
    });
  }
}

export function createMemoryOutboxStorage(): SessionOutboxStorage {
  let seq = 1;
  const rows: OutboxMutation[] = [];
  return {
    async enqueue(entry) {
      const id = seq++;
      rows.push({ ...entry, id });
      return id;
    },
    async list() {
      return [...rows];
    },
    async remove(ids) {
      const set = new Set(ids);
      for (let i = rows.length - 1; i >= 0; i--) {
        const id = rows[i]?.id;
        if (id !== undefined && set.has(id)) rows.splice(i, 1);
      }
    },
  };
}

let db: SessionOutboxDb | null = null;
function getDb() {
  if (!db) db = new SessionOutboxDb();
  return db;
}

export function createDefaultOutboxStorage(): SessionOutboxStorage {
  if (typeof indexedDB === "undefined") {
    return createMemoryOutboxStorage();
  }
  return {
    async enqueue(entry) {
      return Number(await getDb().mutations.add(entry));
    },
    async list() {
      return getDb().mutations.orderBy("id").toArray();
    },
    async remove(ids) {
      await getDb().mutations.bulkDelete(ids);
    },
  };
}

const DEVICE_STORAGE_KEY = "cookalong.device_id";

export function getOrCreateDeviceId(): string {
  if (typeof localStorage !== "undefined") {
    try {
      const existing = localStorage.getItem(DEVICE_STORAGE_KEY);
      if (existing) return existing;
      const fresh =
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : `web-${Date.now().toString(36)}`;
      localStorage.setItem(DEVICE_STORAGE_KEY, fresh);
      return fresh;
    } catch {
      // Ignore private browsing quota errors
    }
  }
  return "web-browser";
}

export type SyncStatus = "synced" | "pending" | "offline";

export class CookingSessionSyncClient {
  private readonly storage: SessionOutboxStorage;
  private readonly debounceMs: number;
  private readonly fetchImpl?: typeof fetch;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private latestPending: { sessionId: string; payload: SessionSyncPayload } | null = null;
  private status: SyncStatus = "synced";
  private onStatusChange?: (status: SyncStatus) => void;

  constructor(
    options: {
      storage?: SessionOutboxStorage;
      debounceMs?: number;
      fetchImpl?: typeof fetch;
      onStatusChange?: (status: SyncStatus) => void;
    } = {},
  ) {
    this.storage = options.storage ?? createDefaultOutboxStorage();
    this.debounceMs = options.debounceMs ?? 1200;
    this.fetchImpl = options.fetchImpl;
    this.onStatusChange = options.onStatusChange;
  }

  getStatus(): SyncStatus {
    return this.status;
  }

  private setStatus(status: SyncStatus) {
    this.status = status;
    this.onStatusChange?.(status);
  }

  queueUpdate(sessionId: string, payload: SessionSyncPayload): void {
    this.latestPending = { sessionId, payload };
    this.setStatus(typeof navigator !== "undefined" && !navigator.onLine ? "offline" : "pending");
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      void this.flushNow();
    }, this.debounceMs);
  }

  async flushNow(): Promise<boolean> {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }

    if (this.latestPending) {
      const { sessionId, payload } = this.latestPending;
      this.latestPending = null;
      await this.storage.enqueue({
        sessionId,
        payload,
        idempotencyKey: generateUuid(),
        createdAt: Date.now(),
      });
    }

    return this.flushOutbox();
  }

  async flushOutbox(): Promise<boolean> {
    const items = await this.storage.list();
    if (items.length === 0) {
      this.setStatus(typeof navigator !== "undefined" && !navigator.onLine ? "offline" : "synced");
      return true;
    }

    if (typeof navigator !== "undefined" && !navigator.onLine) {
      this.setStatus("offline");
      return false;
    }

    const fetchFn = this.fetchImpl ?? (typeof fetch !== "undefined" ? fetch : undefined);
    if (!fetchFn) return false;

    const completedIds: number[] = [];
    for (const item of items) {
      try {
        const res = await fetchFn(`/api/v1/cooking-sessions/${encodeURIComponent(item.sessionId)}`, {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            "Idempotency-Key": item.idempotencyKey,
          },
          credentials: "include",
          keepalive: true,
          body: JSON.stringify(item.payload),
        });
        if (res.ok && item.id !== undefined) {
          completedIds.push(item.id);
        } else if (res.status >= 400 && res.status < 500 && res.status !== 401 && item.id !== undefined) {
          // Drop malformed 4xx client payload rather than looping forever
          completedIds.push(item.id);
        } else {
          break;
        }
      } catch {
        this.setStatus("offline");
        return false;
      }
    }

    if (completedIds.length > 0) {
      await this.storage.remove(completedIds);
    }
    const remaining = await this.storage.list();
    this.setStatus(remaining.length === 0 ? "synced" : "pending");
    return remaining.length === 0;
  }

  flushOnPageHide(): void {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    if (!this.latestPending) return;
    const { sessionId, payload } = this.latestPending;
    this.latestPending = null;
    const fetchFn = this.fetchImpl ?? (typeof fetch !== "undefined" ? fetch : undefined);
    if (!fetchFn) return;
    void fetchFn(`/api/v1/cooking-sessions/${encodeURIComponent(sessionId)}`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        "Idempotency-Key": generateUuid(),
      },
      credentials: "include",
      keepalive: true,
      body: JSON.stringify(payload),
    }).catch(() => undefined);
  }

  destroy(): void {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }
}
