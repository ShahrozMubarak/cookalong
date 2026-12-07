const INTENT_STORAGE_KEY = "cookalong.pendingIntent.v1";

export type IntentAction = "save" | "like" | "follow" | "ask" | "create" | "download";

export interface SavedIntent {
  action: IntentAction;
  payload?: Record<string, unknown>;
  returnTo: string;
  createdAt: number;
}

/**
 * Allows only internal relative paths starting with a single slash.
 * Rejects protocol-relative URLs (//), full URLs, backslash tricks, or script URIs.
 */
export function sanitizeReturnTo(raw?: string | null, fallback = "/feed"): string {
  if (!raw) return fallback;
  const trimmed = raw.trim();
  if (
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.startsWith("/\\") ||
    /^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(trimmed)
  ) {
    return fallback;
  }
  return trimmed;
}

export function saveIntent(intent: Omit<SavedIntent, "createdAt">): void {
  if (typeof window === "undefined") return;
  try {
    const safe: SavedIntent = {
      ...intent,
      returnTo: sanitizeReturnTo(intent.returnTo, "/feed"),
      createdAt: Date.now(),
    };
    window.sessionStorage.setItem(INTENT_STORAGE_KEY, JSON.stringify(safe));
  } catch {
    // Ignore storage quota / private mode failures
  }
}

export function peekIntent(): SavedIntent | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(INTENT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SavedIntent;
    if (Date.now() - parsed.createdAt > 30 * 60 * 1000) {
      window.sessionStorage.removeItem(INTENT_STORAGE_KEY);
      return null;
    }
    return {
      ...parsed,
      returnTo: sanitizeReturnTo(parsed.returnTo, "/feed"),
    };
  } catch {
    return null;
  }
}

export function consumeIntent(): SavedIntent | null {
  const item = peekIntent();
  if (item && typeof window !== "undefined") {
    try {
      window.sessionStorage.removeItem(INTENT_STORAGE_KEY);
    } catch {
      // ignore
    }
  }
  return item;
}
