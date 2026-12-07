"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { copy } from "@cookalong/config";
import {
  Badge,
  Button,
  EmptyState,
  ErrorState,
  Input,
  Skeleton,
  useToast,
} from "@cookalong/ui";
import { getApiClient } from "@/lib/api";
import { mapApiError, type ApiProblem } from "@/lib/errors";
import { vaultKeys } from "@/lib/query-keys";

interface VaultDetailClientProps {
  vaultId: string;
}

class NotFoundVaultError extends Error {
  constructor() {
    super(copy.vaults.notFoundBody);
  }
}

export function VaultDetailClient({ vaultId }: VaultDetailClientProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { notify } = useToast();

  const [renameValue, setRenameValue] = useState("");
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<"contributor" | "viewer">("contributor");
  const [addFormOpen, setAddFormOpen] = useState(false);
  const [recipeTitle, setRecipeTitle] = useState("");
  const [cookName, setCookName] = useState("");
  const [relation, setRelation] = useState("");
  const [story, setStory] = useState("");
  const [handwrittenPhotoId, setHandwrittenPhotoId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [exportJobId, setExportJobId] = useState<string | null>(null);

  const vaultQuery = useQuery({
    queryKey: vaultKeys.detail(vaultId),
    retry: false,
    queryFn: async () => {
      const api = getApiClient();
      const res = await api.GET("/v1/vaults/{id}", {
        params: { path: { id: vaultId } },
      });
      if (res.response.status === 404) {
        throw new NotFoundVaultError();
      }
      if (!res.response.ok || !res.data) {
        const errObj = (res as { error?: ApiProblem }).error ?? null;
        throw new Error(mapApiError({ status: res.response.status, problem: errObj }).message);
      }
      return res.data;
    },
  });

  useEffect(() => {
    if (vaultQuery.data) {
      setRenameValue(vaultQuery.data.name);
    }
  }, [vaultQuery.data]);

  const exportPollQuery = useQuery({
    queryKey: ["vaults", "export", exportJobId],
    enabled: Boolean(exportJobId),
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      return status === "ready" || status === "failed" ? false : 300;
    },
    queryFn: async () => {
      const api = getApiClient();
      const res = await api.GET("/v1/exports/{id}", {
        params: { path: { id: exportJobId! } },
      });
      if (!res.response.ok || !res.data) {
        const errObj = (res as { error?: ApiProblem }).error ?? null;
        throw new Error(mapApiError({ status: res.response.status, problem: errObj }).message);
      }
      return res.data;
    },
  });

  const renameMutation = useMutation({
    mutationFn: async (name: string) => {
      const api = getApiClient();
      const res = await api.PATCH("/v1/vaults/{id}", {
        params: { path: { id: vaultId } },
        body: { name },
      });
      if (!res.response.ok || !res.data) {
        const errObj = (res as { error?: ApiProblem }).error ?? null;
        throw new Error(mapApiError({ status: res.response.status, problem: errObj }).message);
      }
      return res.data;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: vaultKeys.detail(vaultId) });
      await queryClient.invalidateQueries({ queryKey: vaultKeys.list() });
      setActionError(null);
      notify({ title: "Vault renamed", tone: "success" });
    },
    onError: (err: Error) => setActionError(err.message),
  });

  const deleteMutation = useMutation({
    mutationFn: async () => {
      const api = getApiClient();
      const res = await api.DELETE("/v1/vaults/{id}", {
        params: { path: { id: vaultId } },
      });
      if (!res.response.ok) {
        const errObj = (res as { error?: ApiProblem }).error ?? null;
        throw new Error(mapApiError({ status: res.response.status, problem: errObj }).message);
      }
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: vaultKeys.list() });
      notify({ title: "Vault deleted", tone: "success" });
      router.push("/vaults");
    },
    onError: (err: Error) => setActionError(err.message),
  });

  const inviteMutation = useMutation({
    mutationFn: async () => {
      const api = getApiClient();
      const res = await api.POST("/v1/vaults/{id}/invite", {
        params: { path: { id: vaultId } },
        body: { email: inviteEmail.trim(), role: inviteRole },
      });
      if (!res.response.ok || !res.data) {
        const errObj = (res as { error?: ApiProblem }).error ?? null;
        throw new Error(mapApiError({ status: res.response.status, problem: errObj }).message);
      }
      return res.data;
    },
    onSuccess: async (inv) => {
      setInviteEmail("");
      setActionError(null);
      await queryClient.invalidateQueries({ queryKey: vaultKeys.detail(vaultId) });
      notify({ title: `Invite sent to ${inv.email}`, tone: "success" });
    },
    onError: (err: Error) => setActionError(err.message),
  });

  const addFamilyRecipeMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/v1/recipes", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: recipeTitle.trim(),
          summary: story.trim(),
          visibility: "family",
          source: "family",
          vault_id: vaultId,
          heirloom: {
            cook_name: cookName.trim(),
            relation: relation.trim(),
            story: story.trim(),
            handwritten_photo_media_id: handwrittenPhotoId,
          },
        }),
      });
      if (!res.ok) {
        const problem = (await res.json().catch(() => null)) as ApiProblem | null;
        throw new Error(mapApiError({ status: res.status, problem }).message);
      }
      return (await res.json()) as { id: string; title: string };
    },
    onSuccess: async (created) => {
      setRecipeTitle("");
      setCookName("");
      setRelation("");
      setStory("");
      setHandwrittenPhotoId(null);
      setAddFormOpen(false);
      setActionError(null);
      await queryClient.invalidateQueries({ queryKey: vaultKeys.detail(vaultId) });
      notify({ title: `Added family recipe "${created.title}"`, tone: "success" });
    },
    onError: (err: Error) => setActionError(err.message),
  });

  const exportBookMutation = useMutation({
    mutationFn: async () => {
      const api = getApiClient();
      const res = await api.POST("/v1/vaults/{id}/export-book", {
        params: { path: { id: vaultId } },
      });
      if (!res.response.ok || !res.data) {
        const errObj = (res as { error?: ApiProblem }).error ?? null;
        throw new Error(mapApiError({ status: res.response.status, problem: errObj }).message);
      }
      return res.data;
    },
    onSuccess: (job) => {
      setExportJobId(job.export_id);
      setActionError(null);
    },
    onError: (err: Error) => setActionError(err.message),
  });

  if (vaultQuery.isLoading) {
    return (
      <div className="mx-auto max-w-4xl space-y-4 px-4 py-6">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-40 w-full" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  if (vaultQuery.error instanceof NotFoundVaultError) {
    return (
      <div className="mx-auto max-w-4xl space-y-4 px-4 py-6" data-testid="vault-not-found">
        <EmptyState title={copy.vaults.notFoundTitle} description={copy.vaults.notFoundBody} />
        <Link href="/vaults">
          <Button type="button" variant="secondary">
            {copy.vaults.backToVaultsCta}
          </Button>
        </Link>
      </div>
    );
  }

  if (vaultQuery.isError || !vaultQuery.data) {
    return (
      <div className="mx-auto max-w-4xl space-y-4 px-4 py-6">
        <ErrorState
          message={vaultQuery.error?.message ?? copy.vaults.notFoundBody}
          onRetry={() => void vaultQuery.refetch()}
        />
      </div>
    );
  }

  const vault = vaultQuery.data;
  const isOwner = vault.member_role === "owner";
  const canContribute = vault.member_role === "owner" || vault.member_role === "contributor";
  const currentExport = exportPollQuery.data ?? exportBookMutation.data;

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <Link
            href="/vaults"
            className="text-xs font-medium text-[var(--color-muted)] hover:underline"
          >
            ← {copy.vaults.backToVaultsCta}
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold text-[var(--color-text)]">{vault.name}</h1>
            <Badge tone={isOwner ? "info" : "neutral"}>{vault.member_role}</Badge>
          </div>
        </div>

        {isOwner ? (
          <Button
            type="button"
            variant="danger"
            disabled={deleteMutation.isPending}
            onClick={() => deleteMutation.mutate()}
          >
            {copy.vaults.deleteVaultCta}
          </Button>
        ) : null}
      </header>

      {actionError ? (
        <p role="alert" className="text-sm text-[var(--color-danger)]">
          {actionError}
        </p>
      ) : null}

      {isOwner ? (
        <section className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (renameValue.trim()) renameMutation.mutate(renameValue.trim());
            }}
            className="flex flex-col gap-3 sm:flex-row sm:items-end"
          >
            <div className="flex-1">
              <Input
                label={copy.vaults.renameLabel}
                value={renameValue}
                onChange={(e) => setRenameValue(e.target.value)}
                maxLength={100}
              />
            </div>
            <Button type="submit" variant="secondary" disabled={renameMutation.isPending}>
              {copy.vaults.renameCta}
            </Button>
          </form>
        </section>
      ) : null}

      <section className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold text-[var(--color-text)]">
            {copy.vaults.recipesTitle} ({vault.recipes.length})
          </h2>
          {canContribute ? (
            <Button
              type="button"
              onClick={() => setAddFormOpen((v) => !v)}
            >
              {copy.vaults.addFamilyRecipeCta}
            </Button>
          ) : null}
        </div>

        {addFormOpen && canContribute ? (
          <form
            data-testid="family-recipe-form"
            onSubmit={(e) => {
              e.preventDefault();
              if (recipeTitle.trim()) addFamilyRecipeMutation.mutate();
            }}
            className="rounded border border-[var(--color-border)] bg-[var(--color-surface-elevated)] p-4 space-y-3"
          >
            <Input
              label="Recipe title"
              value={recipeTitle}
              onChange={(e) => setRecipeTitle(e.target.value)}
              required
            />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Input
                label={copy.vaults.heirloomCookNameLabel}
                value={cookName}
                onChange={(e) => setCookName(e.target.value)}
              />
              <Input
                label={copy.vaults.heirloomRelationLabel}
                value={relation}
                onChange={(e) => setRelation(e.target.value)}
              />
            </div>
            <label className="block space-y-1 text-sm">
              <span className="font-medium text-[var(--color-text)]">
                {copy.vaults.heirloomStoryLabel}
              </span>
              <textarea
                rows={2}
                value={story}
                onChange={(e) => setStory(e.target.value)}
                className="w-full rounded border border-[var(--color-border)] bg-[var(--color-surface)] p-2 text-sm text-[var(--color-text)]"
              />
            </label>
            <label className="block space-y-1 text-xs">
              <span className="font-medium text-[var(--color-text)]">
                {copy.vaults.heirloomPhotoLabel}
              </span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) setHandwrittenPhotoId(`heirloom-${file.name}`);
                }}
              />
              {handwrittenPhotoId ? (
                <p className="text-[var(--color-muted)]">Attached: {handwrittenPhotoId}</p>
              ) : null}
            </label>
            <Button type="submit" disabled={addFamilyRecipeMutation.isPending}>
              {copy.vaults.saveFamilyRecipeCta}
            </Button>
          </form>
        ) : null}

        {vault.recipes.length === 0 ? (
          <p className="text-sm text-[var(--color-muted)]">{copy.vaults.recipesEmpty}</p>
        ) : (
          <ul className="space-y-3" data-testid="vault-recipes-list">
            {vault.recipes.map((recipe) => {
              const heirloom = (recipe.heirloom ?? {}) as Record<string, unknown>;
              return (
                <li
                  key={recipe.id}
                  className="rounded-[var(--radius-sm)] border border-[var(--color-border)] p-3 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <Link
                      href={`/r/${recipe.slug}`}
                      className="font-semibold text-sm text-[var(--color-text)] hover:underline"
                    >
                      {recipe.title}
                    </Link>
                    {typeof heirloom.cook_name === "string" && heirloom.cook_name ? (
                      <p className="text-xs text-[var(--color-muted)]">
                        {String(heirloom.cook_name)}
                        {typeof heirloom.relation === "string" && heirloom.relation
                          ? ` (${String(heirloom.relation)})`
                          : ""}
                        {typeof heirloom.story === "string" && heirloom.story
                          ? ` — ${String(heirloom.story)}`
                          : ""}
                      </p>
                    ) : null}
                  </div>
                  <Badge tone="neutral">{recipe.status}</Badge>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 space-y-3">
        <h2 className="text-lg font-semibold text-[var(--color-text)]">
          {copy.vaults.exportBookTitle}
        </h2>
        <div className="flex flex-wrap items-center gap-3">
          <Button
            type="button"
            variant="secondary"
            disabled={exportBookMutation.isPending || currentExport?.status === "processing"}
            onClick={() => exportBookMutation.mutate()}
          >
            {exportBookMutation.isPending || currentExport?.status === "processing"
              ? copy.vaults.exportingBookCta
              : copy.vaults.exportBookCta}
          </Button>
          {currentExport ? (
            <Badge tone={currentExport.status === "ready" ? "info" : "neutral"}>
              {currentExport.status}
            </Badge>
          ) : null}
          {currentExport?.status === "ready" && currentExport.download_url ? (
            <a
              href={currentExport.download_url}
              download
              className="text-sm font-medium underline text-[var(--color-text)]"
            >
              {copy.vaults.downloadBookCta}
            </a>
          ) : null}
        </div>
      </section>

      <section className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 space-y-4">
        <h2 className="text-lg font-semibold text-[var(--color-text)]">
          {copy.vaults.membersTitle} ({vault.members.length})
        </h2>
        <ul className="space-y-2" data-testid="vault-members-list">
          {vault.members.map((m) => (
            <li
              key={m.user_id}
              className="flex items-center justify-between text-sm border-b border-[var(--color-border)] pb-2"
            >
              <span className="text-[var(--color-text)]">
                {m.display_name ?? m.handle ?? m.user_id}
              </span>
              <Badge tone={m.role === "owner" ? "info" : "neutral"}>{m.role}</Badge>
            </li>
          ))}
        </ul>

        {isOwner ? (
          <div className="space-y-3 pt-2">
            <h3 className="text-sm font-semibold text-[var(--color-text)]">
              {copy.vaults.inviteTitle}
            </h3>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (inviteEmail.trim()) inviteMutation.mutate();
              }}
              className="flex flex-col gap-3 sm:flex-row sm:items-end"
            >
              <div className="flex-1">
                <Input
                  label={copy.vaults.inviteEmailLabel}
                  type="email"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  required
                />
              </div>
              <label className="flex flex-col gap-1 text-sm">
                <span className="font-medium text-[var(--color-text)]">
                  {copy.vaults.inviteRoleLabel}
                </span>
                <select
                  value={inviteRole}
                  onChange={(e) =>
                    setInviteRole(e.target.value === "viewer" ? "viewer" : "contributor")
                  }
                  className="ui-touch-target rounded border border-[var(--color-border)] bg-[var(--color-surface)] px-2 text-sm text-[var(--color-text)]"
                >
                  <option value="contributor">{copy.vaults.inviteRoleContributor}</option>
                  <option value="viewer">{copy.vaults.inviteRoleViewer}</option>
                </select>
              </label>
              <Button type="submit" disabled={inviteMutation.isPending}>
                {copy.vaults.sendInviteCta}
              </Button>
            </form>

            {vault.pending_invites.length > 0 ? (
              <div className="space-y-1">
                <div className="text-xs font-medium text-[var(--color-muted)]">
                  {copy.vaults.pendingInvitesTitle}
                </div>
                <ul className="space-y-1 text-xs text-[var(--color-muted)]">
                  {vault.pending_invites.map((inv) => (
                    <li key={inv.id}>
                      {inv.email} ({inv.role})
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        ) : null}
      </section>
    </div>
  );
}
