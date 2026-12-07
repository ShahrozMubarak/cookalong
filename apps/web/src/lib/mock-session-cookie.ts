"use client";

import { getClientEnv } from "./env";

/**
 * In mock mode, MSW runs inside a Service Worker where `document` is unavailable
 * and browsers ignore synthetic `Set-Cookie` headers per the Fetch spec.
 * Mirror the mock role hint into `document.cookie` solely for Next middleware
 * route gating (contains zero tokens or secrets).
 */
export function syncMockSessionCookie(role: string | null): void {
  if (typeof document === "undefined") return;
  if (getClientEnv().NEXT_PUBLIC_API_MODE !== "mock") return;

  if (role) {
    document.cookie = `rv_session=mock-${role}; path=/; SameSite=Lax`;
  } else {
    document.cookie = "rv_session=; path=/; max-age=0";
  }
}
