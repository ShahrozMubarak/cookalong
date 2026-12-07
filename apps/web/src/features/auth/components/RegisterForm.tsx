"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { copy, ROUTES } from "@cookalong/config";
import { Button, Input } from "@cookalong/ui";
import { getApiClient } from "@/lib/api";
import { getApiErrorResult } from "@/lib/errors";
import { sanitizeReturnTo } from "@/lib/intent";
import { getPasswordStrength, registerSchema, type RegisterValues } from "../schemas";

export function RegisterForm() {
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { email: "", handle: "", password: "" },
  });

  const passwordValue = watch("password");
  const strength = getPasswordStrength(passwordValue ?? "");

  async function onSubmit(values: RegisterValues) {
    setFormError(null);
    const api = getApiClient();
    const res = await api.POST("/v1/auth/register", { body: values });
    const mapped = getApiErrorResult(res as { error?: unknown; response?: Response });
    if (mapped) {
      setFormError(mapped.message);
      return;
    }
    router.push(`${ROUTES.verifyEmail}?sent=1`);
  }

  async function onGoogleStart() {
    const api = getApiClient();
    const res = await api.GET("/v1/auth/google/start");
    const url = (res.data as { url?: string } | undefined)?.url;
    if (url) {
      router.push(sanitizeReturnTo(url, "/auth/google/callback?code=ok&state=mock"));
    }
  }

  return (
    <main className="mx-auto max-w-md p-6 space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold">{copy.auth.registerTitle}</h1>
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
          label="Handle"
          autoComplete="username"
          error={errors.handle?.message}
          {...register("handle")}
        />
        <div className="space-y-1">
          <Input
            label="Password"
            type="password"
            autoComplete="new-password"
            error={errors.password?.message}
            {...register("password")}
          />
          <p className="text-xs text-[var(--ui-muted)]" aria-live="polite">
            Password strength: {strength}
          </p>
        </div>
        {formError ? (
          <div role="alert" className="border border-[var(--ui-border)] p-3 text-sm">
            {formError}
          </div>
        ) : null}
        <Button type="submit" disabled={isSubmitting} className="w-full">
          {isSubmitting ? copy.common.loading : copy.auth.registerTitle}
        </Button>
      </form>

      <div className="space-y-3 border-t border-[var(--ui-border)] pt-4">
        <Button onClick={onGoogleStart} className="w-full">
          {copy.auth.googleCta}
        </Button>
        <p className="text-sm">
          Already have an account?{" "}
          <Link href={ROUTES.login} className="underline">
            {copy.auth.loginTitle}
          </Link>
        </p>
      </div>
    </main>
  );
}
