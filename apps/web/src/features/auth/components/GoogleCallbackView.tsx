"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { copy, ROUTES } from "@cookalong/config";
import { ErrorState } from "@cookalong/ui";
import { getApiClient } from "@/lib/api";
import { getApiErrorResult } from "@/lib/errors";
import { sanitizeReturnTo } from "@/lib/intent";
import { syncMockSessionCookie } from "@/lib/mock-session-cookie";
import { useSession, type SessionUser } from "@/lib/session";
import { useIntentReplay } from "../hooks/useIntentReplay";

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
            setErrorMsg("An account with this email already exists. Log in with your password.");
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
        if (cancelled) return;
        (routerRef.current as { refresh?: () => void }).refresh?.();
        routerRef.current.replace(sanitizeReturnTo(intentDest, ROUTES.feed));
      })
      .catch(() => {
        if (!cancelled) setErrorMsg(copy.errors.offline);
      });

    return () => {
      cancelled = true;
    };
  }, [searchParams]);

  return (
    <main className="mx-auto max-w-md p-6 space-y-4">
      <h1 className="text-xl font-semibold">{copy.auth.googleCta}</h1>
      {errorMsg ? (
        <div className="space-y-3">
          <ErrorState message={errorMsg} />
          <Link href={ROUTES.login} className="inline-block text-sm underline">
            Back to {copy.auth.loginTitle}
          </Link>
        </div>
      ) : (
        <p role="status" className="text-sm">
          {copy.common.loading}
        </p>
      )}
    </main>
  );
}
