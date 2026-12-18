"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Loader2 } from "lucide-react";
import { copy, ROUTES } from "@cookalong/config";
import { ErrorState } from "@cookalong/ui";
import { getApiClient } from "@/lib/api";
import { getApiErrorResult } from "@/lib/errors";
import { sanitizeReturnTo } from "@/lib/intent";
import { syncMockSessionCookie } from "@/lib/mock-session-cookie";
import { useSession, type SessionUser } from "@/lib/session";
import { useIntentReplay } from "../hooks/useIntentReplay";
import { GoogleMark, OAUTH_RETURN_TO_STORAGE_KEY } from "./LoginForm";

function consumeStoredReturnTo(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(OAUTH_RETURN_TO_STORAGE_KEY);
    if (!raw) return null;
    window.sessionStorage.removeItem(OAUTH_RETURN_TO_STORAGE_KEY);
    return sanitizeReturnTo(raw, ROUTES.feed);
  } catch {
    return null;
  }
}

export function GoogleCallbackView() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const session = useSession();
  const replayIntent = useIntentReplay();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const sessionRef = useRef(session);
  const replayIntentRef = useRef(replayIntent);
  const routerRef = useRef(router);
  sessionRef.current = session;
  replayIntentRef.current = replayIntent;
  routerRef.current = router;

  useEffect(() => {
    const code = searchParams.get("code");
    const state = searchParams.get("state") ?? "mock";
    const oauthErr = searchParams.get("error");

    if (oauthErr === "access_denied" || !code) {
      setErrorMsg("Google sign-in was cancelled.");
      return;
    }

    let cancelled = false;
    const api = getApiClient();
    api
      .GET("/v1/auth/google/callback", {
        params: { query: { code, state } },
      })
      .then(async (res) => {
        if (cancelled) return;
        const mapped = getApiErrorResult(res as { error?: unknown; response?: Response });
        if (mapped) {
          if (mapped.kind === "conflict") {
            setErrorMsg(
              "An account with this email already exists. Please sign in with your linked Google account.",
            );
          } else if (mapped.kind === "forbidden") {
            setErrorMsg("Your Google account email is not verified.");
          } else {
            setErrorMsg(mapped.message);
          }
          return;
        }
        const callbackUser = (res.data as { user?: SessionUser } | undefined)?.user ?? null;
        const role = callbackUser?.role ?? "viewer";
        syncMockSessionCookie(role);
        if (callbackUser) {
          sessionRef.current.setSessionUser?.(callbackUser);
        }
        await sessionRef.current.refetch();
        if (cancelled) return;
        const intentDest = await replayIntentRef.current();
        const storedReturnTo = consumeStoredReturnTo();
        if (cancelled) return;
        const dest = sanitizeReturnTo(intentDest ?? storedReturnTo, ROUTES.feed);
        (routerRef.current as { refresh?: () => void }).refresh?.();
        routerRef.current.replace(dest);
      })
      .catch(() => {
        if (!cancelled) setErrorMsg(copy.errors.offline);
      });

    return () => {
      cancelled = true;
    };
  }, [searchParams]);

  return (
    <main className="mx-auto flex min-h-[calc(100vh-14rem)] w-full max-w-[440px] flex-col items-center justify-center py-8">
      <section className="w-full rounded-[32px] border-[1.5px] border-[var(--border)] bg-[var(--surface)] p-7 shadow-[var(--shadow-float)] space-y-5">
        <div className="flex items-center gap-3">
          <span className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border)] bg-white">
            <GoogleMark size={20} />
          </span>
          <h1 className="text-xl font-extrabold tracking-[-0.03em] text-[color:var(--ink,var(--text))]">
            {copy.auth.googleCta}
          </h1>
        </div>

        {errorMsg ? (
          <div className="space-y-4">
            <ErrorState message={errorMsg} />
            <Link
              href={ROUTES.login}
              className="inline-flex min-h-[44px] w-full items-center justify-center rounded-full bg-[var(--ink)] px-5 py-2.5 text-sm font-bold text-[color:var(--ink-inverse,var(--text-inverse))] transition-opacity hover:opacity-90"
            >
              Back to sign in
            </Link>
          </div>
        ) : (
          <div
            role="status"
            className="flex items-center gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface-2)] px-4 py-3.5 text-sm font-semibold text-[color:var(--ink,var(--text))]"
          >
            <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin text-[var(--accent)]" />
            <span>{copy.common.loading}</span>
          </div>
        )}
      </section>
    </main>
  );
}
