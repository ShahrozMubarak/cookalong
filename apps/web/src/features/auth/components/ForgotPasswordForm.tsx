"use client";

import { useState } from "react";
import Link from "next/link";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { copy, ROUTES } from "@cookalong/config";
import { Button, Input } from "@cookalong/ui";
import { getApiClient } from "@/lib/api";
import { forgotSchema, type ForgotValues } from "../schemas";

export function ForgotPasswordForm() {
  const [submitted, setSubmitted] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotValues>({
    resolver: zodResolver(forgotSchema),
    defaultValues: { email: "" },
  });

  async function onSubmit(values: ForgotValues) {
    const api = getApiClient();
    await api.POST("/v1/auth/forgot", { body: values });
    setSubmitted(true);
  }

  return (
    <main className="mx-auto max-w-md p-6 space-y-5">
      <h1 className="text-2xl font-semibold">{copy.auth.forgotTitle}</h1>

      {submitted ? (
        <section role="status" className="border border-[var(--ui-border)] p-4 text-sm space-y-3">
          <p>{copy.auth.genericForgotSent}</p>
          <Link href={ROUTES.login} className="inline-block underline">
            {copy.auth.loginTitle}
          </Link>
        </section>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
          <Input
            label="Email"
            type="email"
            autoComplete="email"
            error={errors.email?.message}
            {...register("email")}
          />
          <Button type="submit" disabled={isSubmitting} className="w-full">
            {isSubmitting ? copy.common.loading : "Send reset link"}
          </Button>
        </form>
      )}
    </main>
  );
}
