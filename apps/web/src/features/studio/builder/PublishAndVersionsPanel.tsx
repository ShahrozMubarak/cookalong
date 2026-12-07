"use client";

import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { copy } from "@cookalong/config";
import { Badge, Button, Dialog, useToast } from "@cookalong/ui";
import { studioKeys } from "@/lib/query-keys";
import type { BuilderRecipe, BuilderTab } from "./types";

interface VersionItem {
  id: string;
  recipe_id: string;
  version_no: number;
  changelog: string;
  created_by: string;
  created_at: string;
}

export function PublishAndVersionsPanel({
  recipe,
  onJumpTo,
  onSaveBeforePublish,
  onPublishedOrRestored,
}: {
  recipe: BuilderRecipe;
  onJumpTo: (tab: BuilderTab, stepPosition?: number) => void;
  onSaveBeforePublish: () => Promise<boolean>;
  onPublishedOrRestored: (next: BuilderRecipe) => void;
}) {
  const queryClient = useQueryClient();
  const { notify } = useToast();

  const [changelog, setChangelog] = useState("");
  const [versionsOpen, setVersionsOpen] = useState(false);
  const [publishError, setPublishError] = useState<string | null>(null);
  const [comparedVersion, setComparedVersion] = useState<BuilderRecipe | null>(null);

  const unapprovedAiSteps = recipe.steps.filter((s) =>
    s.media.some((m) => m.source === "ai" && !m.approved),
  );

  const checks = [
    {
      label: "Recipe title set",
      ok: recipe.title.trim().length > 0,
      tab: "details" as BuilderTab,
    },
    {
      label: "At least 1 ingredient listed",
      ok: recipe.ingredients.length > 0,
      tab: "ingredients" as BuilderTab,
    },
    {
      label: "At least 1 cooking step written",
      ok: recipe.steps.length > 0 && recipe.steps.every((s) => s.title.trim().length > 0),
      tab: "steps" as BuilderTab,
    },
    {
      label: "All AI-generated images reviewed & approved (or replaced)",
      ok: unapprovedAiSteps.length === 0,
      tab: "ai" as BuilderTab,
      stepPos: unapprovedAiSteps[0]?.position,
    },
  ];

  const allChecksPass = checks.every((c) => c.ok);
  const requiresChangelog = recipe.status === "published";
  const canPublish = allChecksPass && (!requiresChangelog || changelog.trim().length > 0);

  const versionsQuery = useQuery({
    queryKey: studioKeys.recipeVersions(recipe.id),
    enabled: versionsOpen,
    queryFn: async () => {
      const res = await fetch(`/api/v1/recipes/${encodeURIComponent(recipe.id)}/versions`, {
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to load version history.");
      return (await res.json()) as { versions: VersionItem[] };
    },
  });

  const publishMutation = useMutation({
    mutationFn: async () => {
      setPublishError(null);
      const savedOk = await onSaveBeforePublish();
      if (!savedOk) {
        throw new Error("Could not save current edits before publishing.");
      }
      const res = await fetch(`/api/v1/recipes/${encodeURIComponent(recipe.id)}/publish`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          changelog: changelog.trim() || undefined,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(
          typeof json?.detail === "string" ? json.detail : "Unable to publish recipe.",
        );
      }
      return json as BuilderRecipe;
    },
    onSuccess: (updated) => {
      setChangelog("");
      onPublishedOrRestored(updated);
      notify({ title: copy.builder.publishedToast, tone: "success" });
      void queryClient.invalidateQueries({ queryKey: studioKeys.recipeVersions(recipe.id) });
      void queryClient.invalidateQueries({ queryKey: studioKeys.all });
    },
    onError: (err) => {
      setPublishError(err instanceof Error ? err.message : copy.errors.unknown);
    },
  });

  const restoreMutation = useMutation({
    mutationFn: async (versionNo: number) => {
      const res = await fetch(
        `/api/v1/recipes/${encodeURIComponent(recipe.id)}/versions/${versionNo}/restore`,
        {
          method: "POST",
          credentials: "include",
        },
      );
      if (!res.ok) throw new Error("Failed to restore version.");
      return (await res.json()) as BuilderRecipe;
    },
    onSuccess: (restored) => {
      onPublishedOrRestored(restored);
      setVersionsOpen(false);
      notify({ title: copy.builder.restoredToast, tone: "info" });
    },
    onError: () => notify({ title: copy.errors.unknown, tone: "error" }),
  });

  async function inspectVersion(versionNo: number) {
    const res = await fetch(
      `/api/v1/recipes/${encodeURIComponent(recipe.id)}/versions/${versionNo}`,
      { credentials: "include" },
    );
    if (res.ok) {
      setComparedVersion((await res.json()) as BuilderRecipe);
    }
  }

  return (
    <div className="space-y-6">
      <section className="border border-[var(--ui-border)] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold">{copy.builder.publishHeading}</h2>
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={recipe.status === "published" ? "info" : "neutral"}>{recipe.status}</Badge>
            {recipe.version_no ? <Badge>{`v${recipe.version_no}`}</Badge> : null}
            <Button type="button" variant="secondary" onClick={() => setVersionsOpen(true)}>
              {copy.builder.versionsCta}
            </Button>
          </div>
        </div>

        <ul className="space-y-2">
          {checks.map((item) => (
            <li
              key={item.label}
              className="flex flex-wrap items-center justify-between gap-2 border border-[var(--ui-border)] p-2"
            >
              <span>{`${item.ok ? "[PASS]" : "[MISSING]"} ${item.label}`}</span>
              {!item.ok ? (
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => onJumpTo(item.tab, item.stepPos)}
                >
                  {copy.builder.fixCta}
                </Button>
              ) : null}
            </li>
          ))}
        </ul>

        <label className="block space-y-1">
          <span className="font-medium">
            {copy.builder.changelogLabel}
            {requiresChangelog ? " *" : ""}
          </span>
          <input
            type="text"
            value={changelog}
            onChange={(e) => setChangelog(e.target.value)}
            placeholder={
              requiresChangelog
                ? copy.builder.changelogRequiredHint
                : "Optional release note for v1"
            }
            className="ui-touch-target w-full border border-[var(--ui-border)] bg-[var(--ui-bg)] px-3"
          />
          {requiresChangelog ? (
            <p className="text-xs text-[var(--ui-muted)]">{copy.builder.changelogRequiredHint}</p>
          ) : null}
        </label>

        {publishError ? (
          <p role="alert" className="text-xs text-red-600">
            {publishError}
          </p>
        ) : null}

        <div className="flex flex-wrap items-center gap-3">
          <Button
            type="button"
            disabled={!canPublish || publishMutation.isPending}
            onClick={() => publishMutation.mutate()}
          >
            {publishMutation.isPending ? copy.common.loading : copy.builder.publishCta}
          </Button>
          {recipe.status === "published" ? (
            <Link href={`/r/${recipe.slug}`} className="underline text-xs">
              View live recipe
            </Link>
          ) : null}
        </div>
      </section>

      <Dialog
        open={versionsOpen}
        onOpenChange={setVersionsOpen}
        title={copy.builder.versionsCta}
        description="Inspect published versions or restore an older snapshot back into your editable draft."
      >
        <div className="space-y-3 text-sm">
          {versionsQuery.isPending ? <p>{copy.common.loading}</p> : null}
          {!versionsQuery.isPending && (versionsQuery.data?.versions.length ?? 0) === 0 ? (
            <p className="text-[var(--ui-muted)]">No published versions yet.</p>
          ) : null}
          <ul className="space-y-2 max-h-72 overflow-auto">
            {versionsQuery.data?.versions.map((v) => (
              <li key={v.id} className="border border-[var(--ui-border)] p-3 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold">{`v${v.version_no}`}</span>
                  <span className="text-xs text-[var(--ui-muted)]">{v.created_at.slice(0, 10)}</span>
                </div>
                <p className="text-xs">{v.changelog}</p>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => void inspectVersion(v.version_no)}
                  >
                    Compare
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={restoreMutation.isPending}
                    onClick={() => restoreMutation.mutate(v.version_no)}
                  >
                    {copy.builder.restoreVersion}
                  </Button>
                </div>
              </li>
            ))}
          </ul>

          {comparedVersion ? (
            <div className="border border-[var(--ui-border)] bg-[var(--ui-surface)] p-3 text-xs space-y-1">
              <div className="font-semibold">{`Snapshot v${comparedVersion.version_no}: ${comparedVersion.title}`}</div>
              <div>{`Ingredients: ${comparedVersion.ingredients.length} · Steps: ${comparedVersion.steps.length}`}</div>
            </div>
          ) : null}
        </div>
      </Dialog>
    </div>
  );
}
