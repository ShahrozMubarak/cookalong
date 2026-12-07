"use client";

import { useEffect, useState, type ReactNode } from "react";
import { setMockScenario } from "@/mocks/handlers";

export function MockProvider({
  enabled,
  children,
}: {
  enabled: boolean;
  children: ReactNode;
}) {
  const [ready, setReady] = useState(!enabled);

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
      <div className="p-6 text-sm" role="status" aria-live="polite">
        Loading workspace...
      </div>
    );
  }

  return <>{children}</>;
}
