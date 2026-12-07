"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { BRAND_NAME } from "@cookalong/config";
import { mountLanding } from "../../../../landing/src/adapter.js";

export function LandingMount({ isAuthed = false }: { isAuthed?: boolean }) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const router = useRouter();

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const conn =
      typeof navigator !== "undefined" && "connection" in navigator
        ? (navigator as Navigator & { connection?: { saveData?: boolean } }).connection
        : undefined;

    const destroy = mountLanding(el, {
      brandName: BRAND_NAME,
      isAuthed,
      saveData: Boolean(conn?.saveData),
      onNavigate: (href: string) => {
        router.push(href);
      },
    });

    return () => {
      destroy();
    };
  }, [isAuthed, router]);

  return <div ref={containerRef} data-testid="landing-root" />;
}
