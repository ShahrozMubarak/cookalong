"use client";

import Link from "next/link";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { copy } from "@cookalong/config";
import {
  Badge,
  Button,
  EmptyState,
  ErrorState,
  Input,
  useToast,
} from "@cookalong/ui";
import { GlowBowlLoader } from "@/components/GlowBowlLoader";
import { getApiClient } from "@/lib/api";
import { mapApiError, type ApiProblem } from "@/lib/errors";
import { vaultKeys } from "@/lib/query-keys";

export function VaultsListClient() {
  const queryClient = useQueryClient();
  const { notify } = useToast();
  const [vaultName, setVaultName] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const vaultsQuery = useQuery({
    queryKey: vaultKeys.list(),
    queryFn: async () => {
      const api = getApiClient();
      const res = await api.GET("/v1/vaults");
      if (!res.response.ok || !res.data) {
        const errObj = (res as { error?: ApiProblem }).error ?? null;
        throw new Error(mapApiError({ status: res.response.status, problem: errObj }).message);
      }
      return res.data.vaults;
    },
  });

  const createMutation = useMutation({
    mutationFn: async (name: string) => {
      const api = getApiClient();
      const res = await api.POST("/v1/vaults", { body: { name } });
      if (!res.response.ok || !res.data) {
        const errObj = (res as { error?: ApiProblem }).error ?? null;
        throw new Error(mapApiError({ status: res.response.status, problem: errObj }).message);
      }
      return res.data;
    },
    onSuccess: async (created) => {
      setVaultName("");
      setFormError(null);
      await queryClient.invalidateQueries({ queryKey: vaultKeys.list() });
      notify({ title: `Vault "${created.name}" created`, tone: "success" });
    },
    onError: (err: Error) => setFormError(err.message),
  });

  function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = vaultName.trim();
    if (!trimmed) {
      setFormError("Enter a vault name.");
      return;
    }
    createMutation.mutate(trimmed);
  }

  return (
    <div className="mx-auto max-w-4xl space-y-8 px-4 py-6 text-[color:var(--text)]">
      <header className="pb-1">
        <h1 className="type-h1 text-[color:var(--text)]">
          Family <span className="rv-hl-tomato">Vaults</span>
        </h1>
      </header>

      <section className="rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-5">
        <h2 className="text-base font-bold text-[color:var(--text)] mb-3">
          {copy.vaults.createSectionTitle}
        </h2>
        <form onSubmit={handleCreate} className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1">
            <Input
              label={copy.vaults.vaultNameLabel}
              value={vaultName}
              onChange={(e) => setVaultName(e.target.value)}
              maxLength={100}
            />
          </div>
          <Button
            type="submit"
            disabled={createMutation.isPending}
            className="!rounded-full !border-transparent !bg-[var(--accent)] !px-6 !font-extrabold !text-[#0B0B0C] shadow-[0_6px_18px_rgba(242,112,92,0.28)] hover:!bg-[var(--accent-press)]"
          >
            {createMutation.isPending ? copy.vaults.creatingVaultCta : copy.vaults.createVaultCta}
          </Button>
        </form>
        {formError ? (
          <p role="alert" className="mt-2 text-sm text-[var(--color-danger)]">
            {formError}
          </p>
        ) : null}
      </section>

      <section aria-label={copy.vaults.title} className="space-y-3">
        {vaultsQuery.isLoading ? (
          <div className="flex min-h-[180px] items-center justify-center">
            <GlowBowlLoader size={52} state="loading" />
          </div>
        ) : vaultsQuery.isError ? (
          <ErrorState
            message={vaultsQuery.error.message}
            onRetry={() => void vaultsQuery.refetch()}
          />
        ) : !vaultsQuery.data || vaultsQuery.data.length === 0 ? (
          <EmptyState title={copy.vaults.emptyTitle} description={copy.vaults.emptyBody} />
        ) : (
          <ul className="space-y-3" data-testid="vaults-list">
            {vaultsQuery.data.map((vault) => (
              <li
                key={vault.id}
                className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/vaults/${vault.id}`}
                      className="text-base font-semibold text-[var(--color-text)] hover:underline"
                    >
                      {vault.name}
                    </Link>
                    <Badge tone={vault.member_role === "owner" ? "info" : "neutral"}>
                      {vault.member_role}
                    </Badge>
                  </div>
                </div>
                <Link href={`/vaults/${vault.id}`}>
                  <Button type="button" variant="secondary">
                    {copy.vaults.openVaultCta}
                  </Button>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
