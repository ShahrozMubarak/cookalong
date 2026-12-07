"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export function useOptimisticSocialToggle({
  initialActive,
  initialCount = 0,
  onMutateRequest,
  onSuccessRefresh,
  onErrorNotify,
}: {
  initialActive: boolean;
  initialCount?: number;
  onMutateRequest: (nextActive: boolean) => Promise<{ active?: boolean; count?: number } | void>;
  onSuccessRefresh?: () => Promise<void> | void;
  onErrorNotify?: (message: string) => void;
}) {
  const [active, setActive] = useState(initialActive);
  const [count, setCount] = useState(initialCount);
  const [pending, setPending] = useState(false);
  const inFlightRef = useRef(false);

  useEffect(() => {
    if (!inFlightRef.current) {
      setActive(initialActive);
      setCount(initialCount);
    }
  }, [initialActive, initialCount]);

  const toggle = useCallback(async () => {
    if (inFlightRef.current) return false;
    inFlightRef.current = true;
    setPending(true);

    const prevActive = active;
    const prevCount = count;
    const nextActive = !prevActive;
    const nextCount = Math.max(0, prevCount + (nextActive ? 1 : -1));

    setActive(nextActive);
    setCount(nextCount);

    try {
      const result = await onMutateRequest(nextActive);
      if (result && typeof result.active === "boolean") {
        setActive(result.active);
      }
      if (result && typeof result.count === "number") {
        setCount(result.count);
      }
      await onSuccessRefresh?.();
      return true;
    } catch (err) {
      setActive(prevActive);
      setCount(prevCount);
      onErrorNotify?.(err instanceof Error ? err.message : "Action failed");
      return false;
    } finally {
      inFlightRef.current = false;
      setPending(false);
    }
  }, [active, count, onMutateRequest, onSuccessRefresh, onErrorNotify]);

  return {
    active,
    count,
    pending,
    toggle,
  };
}
