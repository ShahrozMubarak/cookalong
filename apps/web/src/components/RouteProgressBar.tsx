"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

/**
 * Lightweight 60fps compositor-only top navigation progress indicator.
 * Triggers immediately on any same-origin anchor click so page switches feel responsive.
 */
export function RouteProgressBar() {
  const pathname = usePathname();
  const [phase, setPhase] = useState<"idle" | "loading" | "done">("idle");
  const prevPathRef = useRef(pathname);
  const doneTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const clearDoneTimer = () => {
      if (doneTimerRef.current !== null) {
        window.clearTimeout(doneTimerRef.current);
        doneTimerRef.current = null;
      }
    };

    const handleClick = (event: MouseEvent) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return;
      }
      const target = (event.target as Element | null)?.closest("a");
      if (!target) return;
      const href = target.getAttribute("href");
      if (!href || href.startsWith("#") || href.startsWith("http") || target.target === "_blank") {
        return;
      }
      const nextPath = href.split("?")[0]?.split("#")[0];
      if (nextPath && nextPath !== prevPathRef.current) {
        clearDoneTimer();
        setPhase("loading");
      }
    };

    document.addEventListener("click", handleClick, true);
    return () => {
      clearDoneTimer();
      document.removeEventListener("click", handleClick, true);
    };
  }, []);

  useEffect(() => {
    if (prevPathRef.current === pathname) return;
    prevPathRef.current = pathname;
    if (phase === "loading") {
      setPhase("done");
      doneTimerRef.current = window.setTimeout(() => {
        setPhase("idle");
      }, 240);
    }
  }, [pathname, phase]);

  if (phase === "idle") return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed left-0 right-0 top-0 z-50 h-[2.5px] overflow-hidden"
    >
      <div
        className={`h-full w-full origin-left bg-[var(--accent)] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          phase === "done" ? "scale-x-100 opacity-0 transition-opacity duration-200" : "scale-x-75"
        }`}
      />
    </div>
  );
}
