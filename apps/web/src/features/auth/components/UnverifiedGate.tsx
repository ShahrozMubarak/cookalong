"use client";

import { useState } from "react";
import { copy } from "@cookalong/config";
import { Button, useToast } from "@cookalong/ui";
import { getApiClient } from "@/lib/api";
import { useSession } from "@/lib/session";

export function UnverifiedGate({
  actionLabel = "continue",
}: {
  actionLabel?: string;
}) {
  const session = useSession();
  const { notify } = useToast();
  const [sending, setSending] = useState(false);

  if (session.status !== "authed" || !session.user || session.user.email_verified) {
    return null;
  }

  async function onResend() {
    setSending(true);
    try {
      const api = getApiClient();
      await (api as unknown as {
        POST: (url: string) => Promise<{ error?: unknown }>;
      }).POST("/v1/auth/resend-verification");
      notify({ title: "Verification email sent", tone: "info" });
    } finally {
      setSending(false);
    }
  }

  return (
    <section
      role="status"
      aria-label="Email verification required"
      className="border border-[var(--ui-border)] bg-[var(--ui-surface)] p-4 flex flex-wrap items-center justify-between gap-3 text-sm"
    >
      <p>
        {copy.auth.unverifiedNotice} ({actionLabel})
      </p>
      <Button onClick={onResend} disabled={sending}>
        {sending ? copy.common.loading : copy.auth.resendCta}
      </Button>
    </section>
  );
}
