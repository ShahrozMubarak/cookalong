const activeKeys = new Map<string, string>();

export function generateUuid(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function getOrCreateIdempotencyKey(scope: string): string {
  const existing = activeKeys.get(scope);
  if (existing) return existing;
  const fresh = generateUuid();
  activeKeys.set(scope, fresh);
  return fresh;
}

export function clearIdempotencyKey(scope: string): void {
  activeKeys.delete(scope);
}
