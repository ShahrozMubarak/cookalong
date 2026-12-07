"use client";

import {
  createDefaultAnalyticsStorage,
  type AnalyticsStorageAdapter,
  type StoredAnalyticsEvent,
} from "./db";

export type AnalyticsEventName =
  | "impression"
  | "view"
  | "step_enter"
  | "step_complete"
  | "step_replay"
  | "audio_progress"
  | "cook_start"
  | "cook_complete"
  | "cook_abandon"
  | "save"
  | "like"
  | "download"
  | "share"
  | "question"
  | "rescue_open"
  | "sfx_play"
  | "search"
  | "search_click";

export interface TrackEventInput {
  kind: AnalyticsEventName;
  recipeId?: string;
  versionNo?: number;
  stepId?: string | null;
  stepPosition?: number;
  positionMs?: number | null;
  durationMs?: number | null;
  source?: string;
  /** Optional navigation/card identity used only locally for rapid-nav deduplication. */
  dedupeKey?: string;
}

export interface AnalyticsClientOptions {
  storage?: AnalyticsStorageAdapter;
  endpoint?: string;
  flushIntervalMs?: number;
  batchSize?: number;
  maxAgeMs?: number;
  dedupeWindowMs?: number;
  now?: () => number;
  fetchImpl?: typeof fetch;
  sendBeaconImpl?: (url: string, data: BodyInit) => boolean;
}

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
const ANON_STORAGE_KEY = "cookalong.anon_id";
const SESSION_STORAGE_KEY = "cookalong.session_id";
const CONSENT_STORAGE_KEY = "cookalong.analytics_consent";

type ApiEventKind =
  | "recipe_view"
  | "audio_play"
  | "audio_heartbeat"
  | "audio_pause"
  | "audio_seek"
  | "audio_complete"
  | "step_view"
  | "step_complete"
  | "cook_start"
  | "cook_complete"
  | "cook_abandon"
  | "rescue_open"
  | "offline_download";

const KIND_TO_API: Record<AnalyticsEventName, ApiEventKind | null> = {
  impression: null,
  view: "recipe_view",
  step_enter: "step_view",
  step_complete: "step_complete",
  step_replay: "audio_seek",
  audio_progress: "audio_heartbeat",
  cook_start: "cook_start",
  cook_complete: "cook_complete",
  cook_abandon: "cook_abandon",
  save: null,
  like: null,
  download: "offline_download",
  share: null,
  question: null,
  rescue_open: "rescue_open",
  sfx_play: null,
  search: null,
  search_click: null,
};

function generateId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `ca-${Math.random().toString(36).slice(2)}-${Date.now().toString(36)}`;
}

function safeStorageGet(storage: Storage | undefined, key: string): string | null {
  try {
    return storage?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

function safeStorageSet(storage: Storage | undefined, key: string, value: string): void {
  try {
    storage?.setItem(key, value);
  } catch {
    // Ignore storage quota / private mode failures.
  }
}

function detectDevice(): string {
  if (typeof window === "undefined") return "web";
  return window.innerWidth < 768 ? "mobile-web" : "desktop-web";
}

function toApiPayload(rows: StoredAnalyticsEvent[]) {
  return {
    events: rows
      .filter((row): row is StoredAnalyticsEvent & { recipe_id: string } => Boolean(row.recipe_id))
      .map((row) => {
        const mappedKind = KIND_TO_API[row.kind as AnalyticsEventName];
        if (!mappedKind) return null;
        return {
          recipe_id: row.recipe_id,
          ...(row.version_no !== undefined ? { version_no: row.version_no } : {}),
          ...(row.step_id !== undefined ? { step_id: row.step_id } : {}),
          session_key: `${row.anon_id}:${row.session_id}`,
          kind: mappedKind,
          ...(row.position_ms !== undefined ? { position_ms: row.position_ms } : {}),
          ...(row.duration_ms !== undefined ? { duration_ms: row.duration_ms } : {}),
          source: row.source,
          device_type: row.device,
          occurred_at: row.occurred_at,
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null),
  };
}

export class AnalyticsClient {
  private readonly storage: AnalyticsStorageAdapter;
  private readonly endpoint: string;
  private readonly flushIntervalMs: number;
  private readonly batchSize: number;
  private readonly maxAgeMs: number;
  private readonly dedupeWindowMs: number;
  private readonly now: () => number;
  private readonly fetchImpl?: typeof fetch;
  private readonly sendBeaconImpl?: (url: string, data: BodyInit) => boolean;

  private timer: ReturnType<typeof setInterval> | null = null;
  private flushing = false;
  private pendingCount = 0;
  private memoryAnonId: string | null = null;
  private memorySessionId: string | null = null;
  private memoryConsent = true;
  private recentKeys = new Map<string, number>();

  constructor(options: AnalyticsClientOptions = {}) {
    this.storage = options.storage ?? createDefaultAnalyticsStorage();
    this.endpoint = options.endpoint ?? "/api/v1/events";
    this.flushIntervalMs = options.flushIntervalMs ?? 10_000;
    this.batchSize = options.batchSize ?? 20;
    this.maxAgeMs = options.maxAgeMs ?? SEVEN_DAYS_MS;
    this.dedupeWindowMs = options.dedupeWindowMs ?? 1_500;
    this.now = options.now ?? (() => Date.now());
    this.fetchImpl = options.fetchImpl;
    this.sendBeaconImpl = options.sendBeaconImpl;
  }

  getAnonId(): string {
    if (this.memoryAnonId) return this.memoryAnonId;
    const local = typeof localStorage !== "undefined" ? localStorage : undefined;
    const stored = safeStorageGet(local, ANON_STORAGE_KEY);
    const id = stored || generateId();
    this.memoryAnonId = id;
    if (!stored) {
      safeStorageSet(local, ANON_STORAGE_KEY, id);
    }
    return id;
  }

  getSessionId(): string {
    if (this.memorySessionId) return this.memorySessionId;
    const session = typeof sessionStorage !== "undefined" ? sessionStorage : undefined;
    const stored = safeStorageGet(session, SESSION_STORAGE_KEY);
    const id = stored || generateId();
    this.memorySessionId = id;
    if (!stored) {
      safeStorageSet(session, SESSION_STORAGE_KEY, id);
    }
    return id;
  }

  hasConsent(): boolean {
    if (typeof localStorage === "undefined") return this.memoryConsent;
    const raw = safeStorageGet(localStorage, CONSENT_STORAGE_KEY);
    if (raw === null) return this.memoryConsent;
    return raw === "true";
  }

  async setConsent(granted: boolean): Promise<void> {
    this.memoryConsent = granted;
    if (typeof localStorage !== "undefined") {
      safeStorageSet(localStorage, CONSENT_STORAGE_KEY, String(granted));
    }
    if (!granted) {
      this.pendingCount = 0;
      this.recentKeys.clear();
      await this.storage.clear().catch(() => undefined);
    }
  }

  async pruneStale(): Promise<number> {
    const cutoff = this.now() - this.maxAgeMs;
    return this.storage.deleteOlderThan(cutoff).catch(() => 0);
  }

  async track(input: TrackEventInput): Promise<boolean> {
    if (!this.hasConsent()) return false;

    const timestamp = this.now();
    const dedupeToken =
      input.dedupeKey ??
      `${input.kind}:${input.recipeId ?? "none"}:${input.stepId ?? input.stepPosition ?? "none"}`;

    const lastSeen = this.recentKeys.get(dedupeToken);
    if (lastSeen !== undefined && timestamp - lastSeen < this.dedupeWindowMs) {
      return false;
    }
    this.recentKeys.set(dedupeToken, timestamp);
    if (this.recentKeys.size > 200) {
      for (const [k, t] of this.recentKeys.entries()) {
        if (timestamp - t >= this.dedupeWindowMs) this.recentKeys.delete(k);
      }
    }

    const row: Omit<StoredAnalyticsEvent, "id"> = {
      kind: input.kind,
      ...(input.recipeId ? { recipe_id: input.recipeId } : {}),
      ...(input.versionNo !== undefined ? { version_no: input.versionNo } : {}),
      ...(input.stepId !== undefined ? { step_id: input.stepId } : {}),
      ...(input.stepPosition !== undefined ? { step_position: input.stepPosition } : {}),
      ...(input.positionMs !== undefined ? { position_ms: input.positionMs } : {}),
      ...(input.durationMs !== undefined ? { duration_ms: input.durationMs } : {}),
      source: input.source ?? "direct",
      device: detectDevice(),
      anon_id: this.getAnonId(),
      session_id: this.getSessionId(),
      occurred_at: new Date(timestamp).toISOString(),
      createdAt: timestamp,
    };

    try {
      await this.storage.add(row);
      this.pendingCount += 1;
      if (this.pendingCount >= this.batchSize) {
        void this.flush();
      }
      return true;
    } catch {
      return false;
    }
  }

  async flush(): Promise<{ sent: number; droppedStale: number }> {
    if (!this.hasConsent() || this.flushing) {
      return { sent: 0, droppedStale: 0 };
    }
    this.flushing = true;
    try {
      const droppedStale = await this.pruneStale();
      const queued = await this.storage.list(this.batchSize);
      if (queued.length === 0) {
        this.pendingCount = 0;
        return { sent: 0, droppedStale };
      }

      const payload = toApiPayload(queued);
      const ids = queued.map((q) => q.id).filter((id): id is number => typeof id === "number");

      if (payload.events.length === 0) {
        await this.storage.bulkDelete(ids);
        this.pendingCount = Math.max(0, this.pendingCount - ids.length);
        return { sent: 0, droppedStale };
      }

      const fetchFn = this.fetchImpl ?? (typeof fetch !== "undefined" ? fetch : undefined);
      if (!fetchFn) return { sent: 0, droppedStale };

      const response = await fetchFn(this.endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        credentials: "include",
        keepalive: true,
      });

      if (response.ok) {
        await this.storage.bulkDelete(ids);
        this.pendingCount = Math.max(0, this.pendingCount - ids.length);
        return { sent: payload.events.length, droppedStale };
      }
      return { sent: 0, droppedStale };
    } catch {
      return { sent: 0, droppedStale: 0 };
    } finally {
      this.flushing = false;
    }
  }

  async flushOnPageHide(): Promise<boolean> {
    if (!this.hasConsent()) return false;
    await this.pruneStale();
    const queued = await this.storage.list(this.batchSize).catch(() => []);
    if (queued.length === 0) return false;

    const payload = toApiPayload(queued);
    const ids = queued.map((q) => q.id).filter((id): id is number => typeof id === "number");
    if (payload.events.length === 0) {
      await this.storage.bulkDelete(ids).catch(() => undefined);
      return false;
    }

    const body = new Blob([JSON.stringify(payload)], { type: "application/json" });
    const beacon =
      this.sendBeaconImpl ??
      (typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function"
        ? navigator.sendBeacon.bind(navigator)
        : undefined);

    if (beacon) {
      const ok = beacon(this.endpoint, body);
      if (ok) {
        await this.storage.bulkDelete(ids).catch(() => undefined);
        this.pendingCount = Math.max(0, this.pendingCount - ids.length);
      }
      return ok;
    }

    const res = await this.flush();
    return res.sent > 0;
  }

  start(): () => void {
    if (typeof window === "undefined") return () => undefined;
    if (!this.timer) {
      this.timer = setInterval(() => {
        void this.flush();
      }, this.flushIntervalMs);
    }

    const onPageHide = () => {
      void this.flushOnPageHide();
    };
    window.addEventListener("pagehide", onPageHide);

    return () => {
      window.removeEventListener("pagehide", onPageHide);
      if (this.timer) {
        clearInterval(this.timer);
        this.timer = null;
      }
    };
  }
}

export const analyticsClient = new AnalyticsClient();
