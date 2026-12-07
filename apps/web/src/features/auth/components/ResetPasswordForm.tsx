"use client";

import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { copy, ROUTES } from "@cookalong/config";
import { Button, Input } from "@cookalong/ui";
import { getApiClient } from "@/lib/api";
import { resetSchema, type ResetValues } from "../schemas";

export function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const [done, setDone] = useState(false);
  const [expired, setExpired] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetValues>({
    resolver: zodResolver(resetSchema),
    defaultValues: {
      token: searchParams.get("token") ?? "",
      password: "",
    },
  });

  async function onSubmit(values: ResetValues) {
    setExpired(false);
    const api = getApiClient();
    const res = await api.POST("/v1/auth/reset", { body: values });
    if (res.error) {
      setExpired(true);
      return;
    }
    setDone(true);
  }

  return (
    <main className="mx-auto max-w-md p-6 space-y-5">
      <h1 className="text-2xl font-semibold">{copy.auth.resetTitle}</h1>

      {done ? (
        <section role="status" className="border border-[var(--ui-border)] p-4 text-sm space-y-3">
          <p>Password updated. You can now log in.</p>
          <Link href={ROUTES.login} className="inline-block underline">
            {copy.auth.loginTitle}
          </Link>
        </section>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
          <Input
            label="Reset token"
            error={errors.token?.message}
            {...register("token")}
          />
          <Input
            label="New password"
            type="password"
            autoComplete="new-password"
            error={errors.password?.message}
            {...register("password")}
          />
          {expired ? (
            <div role="alert" className="border border-[var(--ui-border)] p-3 text-sm space-y-2">
              <p>This reset link is invalid or expired.</p>
              <Link href={ROUTES.forgot} className="inline-block underline">
                Request a new link
              </Link>
            </div>
          ) : null}
          <Button type="submit" disabled={isSubmitting} className="w-full">
            {isSubmitting ? copy.common.loading : "Save new password"}
          </Button>
        </form>
      )}
    </main>
  );
}
