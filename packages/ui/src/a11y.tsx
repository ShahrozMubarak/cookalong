"use client";

import { useEffect, useState, type ReactNode } from "react";

export function SkipLink({ href = "#main", label = "Skip to content" }: { href?: string; label?: string }) {
  return (
    <a href={href} className="ui-skip-link">
      {label}
    </a>
  );
}

export function VisuallyHidden({ children }: { children: ReactNode }) {
  return <span className="ui-sr-only">{children}</span>;
}

export function LiveRegion({
  children,
  politeness = "polite",
}: {
  children: ReactNode;
  politeness?: "polite" | "assertive";
}) {
  return (
    <div aria-live={politeness} aria-atomic="true" className="ui-sr-only">
      {children}
    </div>
  );
}

export function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return;
    }
    const mql = window.matchMedia(query);
    setMatches(mql.matches);
    const onChange = (event: MediaQueryListEvent) => setMatches(event.matches);
    mql.addEventListener("change", onChange);
    return () => mql.removeEventListener("change", onChange);
  }, [query]);

  return matches;
}

export function useReducedMotion(override?: boolean | null): boolean {
  const systemReduced = useMediaQuery("(prefers-reduced-motion: reduce)");
  if (override !== null && override !== undefined) return override;
  return systemReduced;
}
