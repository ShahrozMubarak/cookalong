"use client";

export type DelightKind = "receipt" | "polaroid" | "spice-jar" | "sticker";

const screenClaims = new Map<string, DelightKind>();

export const delightBudget = {
  claim(screenKey: string, kind: DelightKind, options: { allowSameKind?: boolean } = {}): boolean {
    const existing = screenClaims.get(screenKey);
    if (!existing) {
      screenClaims.set(screenKey, kind);
      return true;
    }
    if (options.allowSameKind && existing === kind) {
      return true;
    }
    return false;
  },

  getClaim(screenKey: string): DelightKind | null {
    return screenClaims.get(screenKey) ?? null;
  },

  reset(screenKey?: string): void {
    if (screenKey) {
      screenClaims.delete(screenKey);
      return;
    }
    screenClaims.clear();
  },

  resetAll(): void {
    screenClaims.clear();
  },
};
