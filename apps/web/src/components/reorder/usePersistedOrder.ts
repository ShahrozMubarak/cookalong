"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

export function reconcileOrder(
  defaultIds: readonly string[],
  savedIds: readonly string[] | null | undefined,
): string[] {
  const valid = new Set(defaultIds);
  const seen = new Set<string>();
  const ordered: string[] = [];

  if (savedIds) {
    for (const id of savedIds) {
      if (valid.has(id) && !seen.has(id)) {
        seen.add(id);
        ordered.push(id);
      }
    }
  }

  for (const id of defaultIds) {
    if (!seen.has(id)) {
      seen.add(id);
      ordered.push(id);
    }
  }

  return ordered;
}

export function moveItem<T>(items: readonly T[], fromIndex: number, toIndex: number): T[] {
  if (
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= items.length ||
    toIndex >= items.length ||
    fromIndex === toIndex
  ) {
    return [...items];
  }
  const next = [...items];
  const [moved] = next.splice(fromIndex, 1);
  if (moved !== undefined) {
    next.splice(toIndex, 0, moved);
  }
  return next;
}

export function readStoredOrder(storageKey: string): string[] | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return null;
    return parsed.filter((v): v is string => typeof v === "string");
  } catch {
    return null;
  }
}

export function writeStoredOrder(storageKey: string, ids: readonly string[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(storageKey, JSON.stringify(ids));
  } catch {
    // Ignore storage quota or private-mode restrictions.
  }
}

export function usePersistedOrder(storageKey: string, defaultIds: readonly string[]) {
  const defaultKey = defaultIds.join("\u0000");
  const stableDefaultIds = useMemo(
    () => (defaultKey ? defaultKey.split("\u0000") : []),
    [defaultKey],
  );
  const [savedIds, setSavedIds] = useState<string[] | null>(null);

  useEffect(() => {
    setSavedIds(readStoredOrder(storageKey));
  }, [storageKey]);

  const orderedIds = useMemo(
    () => reconcileOrder(stableDefaultIds, savedIds),
    [stableDefaultIds, savedIds],
  );

  const setOrder = useCallback(
    (nextIds: readonly string[]) => {
      const normalized = reconcileOrder(stableDefaultIds, nextIds);
      setSavedIds(normalized);
      writeStoredOrder(storageKey, normalized);
    },
    [stableDefaultIds, storageKey],
  );

  return { orderedIds, setOrder };
}
