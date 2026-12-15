"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { GlowBowlLoader } from "@/components/GlowBowlLoader";
import { scheduleIdleWarmup } from "@/lib/prefetch";
import { setMockScenario } from "@/mocks/handlers";

export function MockProvider({
  enabled,
  children,
}: {
  enabled: boolean;
  children: ReactNode;
}) {
  const queryClient = useQueryClient();
  const [ready, setReady] = useState(!enabled);

  useEffect(() => {
    if (!ready) return;
    scheduleIdleWarmup(queryClient);
  }, [queryClient, ready]);

  useEffect(() => {
    if (!enabled) {
      setReady(true);
      return;
    }

    const params = new URLSearchParams(window.location.search);
    if (params.get("pwa") === "1" || window.localStorage.getItem("cookalong.enable_sw_in_mock") === "1") {
      setReady(true);
      return;
    }
    const mockParam = params.get("mock");
    if (
      mockParam === "slow" ||
      mockParam === "offline" ||
      mockParam === "errors" ||
      mockParam === "quota"
    ) {
      setMockScenario(mockParam);
    }

    let cancelled = false;
    import("@/mocks/browser")
      .then(async ({ worker }) => {
        await worker.start({
          onUnhandledRequest: "bypass",
          serviceWorker: { url: "/mockServiceWorker.js" },
        });
        if (!cancelled) setReady(true);
      })
      .catch(() => {
        if (!cancelled) setReady(true);
      });

    return () => {
      cancelled = true;
    };
  }, [enabled]);

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--canvas)]">
        <GlowBowlLoader size={64} state="loading" />
      </div>
    );
  }

  return <>{children}</>;
}
