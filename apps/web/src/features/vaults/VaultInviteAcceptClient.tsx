"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { copy } from "@cookalong/config";
import { Badge, Button, EmptyState, Skeleton, useToast } from "@cookalong/ui";
import { getApiClient } from "@/lib/api";
import { mapApiError, type ApiProblem } from "@/lib/errors";
import { vaultKeys } from "@/lib/query-keys";

interface InvitePreview {
  token: string;
  vault_id: string;
  vault_name: string;
  inviter_name: string;
  role: "owner" | "contributor" | "viewer";
  expires_at: string;
}

export function VaultInviteAcceptClient({ token }: { token: string }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { notify } = useToast();

  const inviteQuery = useQuery({
    queryKey: ["vault-invite", token],
    retry: false,
    queryFn: async () => {
      const res = await fetch(`/api/v1/vault-invites/${encodeURIComponent(token)}`, {
        credentials: "include",
      });
      if (!res.ok) {
        throw new Error(copy.vaults.inviteInvalidBody);
      }
      return (await res.json()) as InvitePreview;
    },
  });

  const acceptMutation = useMutation({
    mutationFn: async () => {
      const api = getApiClient();
      const res = await api.POST("/v1/vault-invites/{token}/accept", {
        params: { path: { token } },
      });
      if (!res.response.ok || !res.data) {
        const errObj = (res as { error?: ApiProblem }).error ?? null;
        throw new Error(mapApiError({ status: res.response.status, problem: errObj }).message);
      }
      return res.data;
    },
    onSuccess: async (accepted) => {
      await queryClient.invalidateQueries({ queryKey: vaultKeys.list() });
      notify({ title: `Joined ${accepted.vault_name}`, tone: "success" });
      router.push(`/vaults/${accepted.vault_id}`);
    },
  });

  if (inviteQuery.isLoading) {
    return (
      <div className="mx-auto max-w-xl p-6">
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  if (inviteQuery.isError || !inviteQuery.data) {
    return (
      <div className="mx-auto max-w-xl space-y-4 p-6">
        <EmptyState
          title={copy.vaults.inviteInvalidTitle}
          description={copy.vaults.inviteInvalidBody}
        />
        <Link href="/vaults">
          <Button type="button" variant="secondary">
            {copy.vaults.backToVaultsCta}
          </Button>
        </Link>
      </div>
    );
  }

  const invite = inviteQuery.data;

  return (
    <div className="mx-auto max-w-xl px-4 py-8">
      <section className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-6 space-y-4">
        <h1 className="text-xl font-bold text-[var(--color-text)]">
          {copy.vaults.inviteAcceptTitle}
        </h1>
        <div className="space-y-2 text-sm text-[var(--color-text)]">
          <p>
            <strong>{invite.vault_name}</strong> · Invited by {invite.inviter_name}
          </p>
          <div>
            <Badge tone="info">{invite.role}</Badge>
          </div>
        </div>
        {acceptMutation.isError ? (
          <p role="alert" className="text-sm text-[var(--color-danger)]">
            {acceptMutation.error.message}
          </p>
        ) : null}
        <div className="flex flex-wrap gap-3">
          <Button
            type="button"
            disabled={acceptMutation.isPending}
            onClick={() => acceptMutation.mutate()}
          >
            {copy.vaults.inviteAcceptCta}
          </Button>
          <Button
            type="button"
            variant="secondary"
            onClick={() => router.push("/vaults")}
          >
            {copy.vaults.inviteDeclineCta}
          </Button>
        </div>
      </section>
    </div>
  );
}
