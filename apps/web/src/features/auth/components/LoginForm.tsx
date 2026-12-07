"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { copy, ROUTES } from "@cookalong/config";
import { Button, Input } from "@cookalong/ui";
import { getApiClient } from "@/lib/api";
import { getApiErrorResult } from "@/lib/errors";
import { sanitizeReturnTo } from "@/lib/intent";
import { syncMockSessionCookie } from "@/lib/mock-session-cookie";
import { useSession } from "@/lib/session";
import { useIntentReplay } from "../hooks/useIntentReplay";
import { loginSchema, type LoginValues } from "../schemas";

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const session = useSession();
  const replayIntent = useIntentReplay();
  const [formError, setFormError] = useState<string | null>(null);
  const [lockoutSeconds, setLockoutSeconds] = useState<number | null>(null);
  const [googleBusy, setGoogleBusy] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  async function onSubmit(values: LoginValues) {
    setFormError(null);
    setLockoutSeconds(null);
    const api = getApiClient();
    const res = await api.POST("/v1/auth/login", { body: values });
    const mapped = getApiErrorResult(res as { error?: unknown; response?: Response });
    if (mapped) {
      if (mapped.kind === "rate_limited") {
        setLockoutSeconds(mapped.retryAfter ?? 30);
        setFormError(copy.auth.genericLockout);
      } else if (mapped.kind === "unauthorized") {
        // Generic message so failed login never reveals account existence
        setFormError(copy.auth.genericAuthFailure);
      } else {
        setFormError(mapped.message);
      }
      return;
    }

    const user = res.data?.user;
    syncMockSessionCookie(user?.role ?? "viewer");
    session.refetch();
    if (user?.status === "suspended") {
      router.replace(ROUTES.suspended);
      return;
    }

    const intentTarget = await replayIntent();
    const dest = sanitizeReturnTo(
      intentTarget ?? searchParams.get("returnTo"),
      ROUTES.feed,
    );
    (router as { refresh?: () => void }).refresh?.();
    router.replace(dest);
  }

  async function onGoogleStart() {
    setGoogleBusy(true);
    try {
      const api = getApiClient();
      const res = await api.GET("/v1/auth/google/start");
      const url = (res.data as { url?: string } | undefined)?.url;
      if (url) {
        router.push(sanitizeReturnTo(url, "/auth/google/callback?code=ok&state=mock"));
      }
    } finally {
      setGoogleBusy(false);
    }
  }

  return (
    <main className="mx-auto max-w-md p-6 space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold">{copy.auth.loginTitle}</h1>
        <p className="text-sm text-[var(--ui-muted)]">{copy.brandName}</p>
      </header>

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        <Input
          label="Email"
          type="email"
          autoComplete="email"
          error={errors.email?.message}
          {...register("email")}
        />
        <Input
          label="Password"
          type="password"
          autoComplete="current-password"
          error={errors.password?.message}
          {...register("password")}
        />
        {formError ? (
          <div role="alert" className="border border-[var(--ui-border)] p-3 text-sm">
            {formError}
            {lockoutSeconds ? ` (${lockoutSeconds}s)` : ""}
          </div>
        ) : null}
        <Button type="submit" disabled={isSubmitting || Boolean(lockoutSeconds)} className="w-full">
          {isSubmitting ? copy.common.loading : copy.auth.loginTitle}
        </Button>
      </form>

      <div className="space-y-3 border-t border-[var(--ui-border)] pt-4">
        <Button onClick={onGoogleStart} disabled={googleBusy} className="w-full">
          {copy.auth.googleCta}
        </Button>
        <div className="flex justify-between text-sm underline">
          <Link href={ROUTES.forgot}>{copy.auth.forgotLink}</Link>
          <Link href={ROUTES.register}>{copy.auth.registerTitle}</Link>
        </div>
      </div>
    </main>
  );
}
