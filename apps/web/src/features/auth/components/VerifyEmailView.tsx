"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { copy, ROUTES } from "@cookalong/config";
import { Button, Input, useToast } from "@cookalong/ui";
import { getApiClient } from "@/lib/api";
import { getApiErrorResult } from "@/lib/errors";
import { island } from "@/lib/island";
import { syncMockSessionCookie } from "@/lib/mock-session-cookie";
import { useSession } from "@/lib/session";
import { OnboardingMoment } from "./OnboardingMoment";

export function VerifyEmailView() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const session = useSession();
  const { notify } = useToast();
  const tokenFromUrl = searchParams.get("token") ?? "";
  const onboardingMode = searchParams.get("onboarding") === "1";
  const [token, setToken] = useState(tokenFromUrl);
  const [status, setStatus] = useState<"idle" | "verifying" | "verified" | "error">("idle");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [resending, setResending] = useState(false);

  const submitToken = useCallback(
    async (value: string) => {
      setStatus("verifying");
      setErrorMsg(null);
      const api = getApiClient();
      const res = await api.POST("/v1/auth/verify-email", { body: { token: value } });
      const mapped = getApiErrorResult(res as { error?: unknown; response?: Response });
      if (mapped) {
        setStatus("error");
        setErrorMsg(mapped.message);
        return;
      }
      setStatus("verified");
      syncMockSessionCookie("viewer");
      session.refetch();
      island.show({
        id: "email-verified",
        kind: "toast",
        data: { title: copy.onboarding.verifiedStamp, tone: "success", autoDismissMs: 3600 },
      });
      if (typeof window !== "undefined") {
        window.sessionStorage.setItem("cookalong.welcome_onboarding", "1");
      }
      notify({ title: "Email verified", tone: "success" });
      if (!onboardingMode) {
        router.replace(ROUTES.feed);
      }
    },
    [notify, onboardingMode, router, session],
  );

  useEffect(() => {
    if (tokenFromUrl) {
      void submitToken(tokenFromUrl);
    }
  }, [submitToken, tokenFromUrl]);

  async function onResend() {
    setResending(true);
    try {
      const api = getApiClient();
      await (api as unknown as {
        POST: (url: string) => Promise<{ error?: unknown }>;
      }).POST("/v1/auth/resend-verification");
      notify({ title: "Verification email resent", tone: "info" });
    } finally {
      setResending(false);
    }
  }

  return (
    <main className="mx-auto max-w-md p-6 space-y-5">
      <h1 className="text-2xl font-semibold">{copy.auth.verifyTitle}</h1>
      <p className="text-sm text-[var(--ui-muted)]">
        Check your inbox for a verification link, or paste the verification token below.
      </p>

      <div className="space-y-3">
        <Input
          label="Verification token"
          value={token}
          onChange={(e) => setToken(e.target.value)}
        />
        {errorMsg ? (
          <p role="alert" className="text-sm border border-[var(--ui-border)] p-3">
            {errorMsg}
          </p>
        ) : null}
        <div className="flex flex-wrap gap-3">
          <Button
            onClick={() => submitToken(token)}
            disabled={!token.trim() || status === "verifying"}
          >
            {status === "verifying" ? copy.common.loading : "Verify email"}
          </Button>
          <Button onClick={onResend} disabled={resending}>
            {resending ? copy.common.loading : copy.auth.resendCta}
          </Button>
        </div>
      </div>

      <Link href={ROUTES.login} className="inline-block text-sm underline">
        {copy.auth.loginTitle}
      </Link>

      {status === "verified" ? (
        <OnboardingMoment
          onSkip={() => router.replace(ROUTES.feed)}
          onComplete={() => router.replace(ROUTES.feed)}
        />
      ) : null}
    </main>
  );
}
