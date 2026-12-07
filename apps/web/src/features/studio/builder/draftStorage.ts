export interface LocalDraftPayload {
  recipeId: string;
  updatedAt: string;
  patch: Record<string, unknown>;
}

const DRAFT_KEY_PREFIX = "cookalong:draft:";

export function saveLocalDraft(recipeId: string, patch: Record<string, unknown>): void {
  if (typeof window === "undefined") return;
  try {
    const payload: LocalDraftPayload = {
      recipeId,
      updatedAt: new Date().toISOString(),
      patch,
    };
    window.localStorage.setItem(`${DRAFT_KEY_PREFIX}${recipeId}`, JSON.stringify(payload));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadLocalDraft(recipeId: string): LocalDraftPayload | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(`${DRAFT_KEY_PREFIX}${recipeId}`);
    if (!raw) return null;
    return JSON.parse(raw) as LocalDraftPayload;
  } catch {
    return null;
  }
}

export function clearLocalDraft(recipeId: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(`${DRAFT_KEY_PREFIX}${recipeId}`);
  } catch {
    // Ignore storage errors
  }
}
