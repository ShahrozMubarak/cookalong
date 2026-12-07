"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { copy } from "@cookalong/config";
import { Badge, Button, Dialog, Input, useToast } from "@cookalong/ui";
import { analyticsClient } from "@/lib/analytics";
import { sessionKeys } from "@/lib/query-keys";

interface ExportStatusResponse {
  export_id: string;
  status: "queued" | "ready";
  download_url?: string;
}

export function SettingsPrivacyClient() {
  const queryClient = useQueryClient();
  const { notify } = useToast();

  const [consent, setConsent] = useState(true);
  const [exportStarted, setExportStarted] = useState(false);

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [recipesAction, setRecipesAction] = useState<"anonymize" | "remove">("anonymize");
  const [confirmWord, setConfirmWord] = useState("");
  const [deletedBanner, setDeletedBanner] = useState(false);

  useEffect(() => {
    setConsent(analyticsClient.hasConsent());
  }, []);

  const exportQuery = useQuery({
    queryKey: ["me", "export"],
    enabled: exportStarted,
    refetchInterval: (query) => (query.state.data?.status === "ready" ? false : 300),
    queryFn: async () => {
      const res = await fetch("/api/v1/me/export", { credentials: "include" });
      if (!res.ok) throw new Error("Export check failed.");
      return (await res.json()) as ExportStatusResponse;
    },
  });

  const handleStartExport = async () => {
    const res = await fetch("/api/v1/me/export", {
      method: "POST",
      credentials: "include",
    });
    if (!res.ok) {
      notify({ title: copy.errors.unknown, tone: "error" });
      return;
    }
    const started = (await res.json()) as ExportStatusResponse;
    queryClient.setQueryData(["me", "export"], started);
    setExportStarted(true);
  };

  const handleConfirmDelete = async (e: React.FormEvent) => {
    e.preventDefault();
    if (confirmWord !== "DELETE") return;
    const res = await fetch("/api/v1/me", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({
        confirm: "DELETE",
        recipes_action: recipesAction,
      }),
    });
    if (!res.ok) {
      notify({ title: copy.errors.unknown, tone: "error" });
      return;
    }
    setDeleteOpen(false);
    setDeletedBanner(true);
    void queryClient.invalidateQueries({ queryKey: sessionKeys.me() });
  };

  return (
    <main className="mx-auto max-w-3xl p-6 space-y-6 text-sm">
      <header className="border-b border-[var(--ui-border)] pb-4">
        <h1 className="text-2xl font-semibold">{copy.settings.privacyTitle}</h1>
      </header>

      <section className="border border-[var(--ui-border)] p-4">
        <label className="flex items-center justify-between gap-3">
          <span>{copy.settings.analyticsConsentLabel}</span>
          <input
            type="checkbox"
            checked={consent}
            onChange={(e) => {
              const next = e.target.checked;
              setConsent(next);
              void analyticsClient.setConsent(next);
            }}
          />
        </label>
      </section>

      <section className="border border-[var(--ui-border)] p-4 space-y-3">
        <h2 className="font-semibold">{copy.settings.exportTitle}</h2>
        <p className="text-xs text-[var(--ui-muted)]">{copy.settings.exportBody}</p>
        <div className="flex flex-wrap items-center gap-3">
          <Button type="button" variant="secondary" onClick={() => void handleStartExport()}>
            {copy.settings.exportStart}
          </Button>
          {exportQuery.data?.status === "queued" ? (
            <Badge>{copy.settings.exportQueued}</Badge>
          ) : null}
          {exportQuery.data?.status === "ready" ? (
            <>
              <Badge tone="info">{copy.settings.exportReady}</Badge>
              {exportQuery.data.download_url ? (
                <a
                  href={exportQuery.data.download_url}
                  download="cookalong-export.json"
                  className="underline font-medium"
                >
                  {copy.settings.downloadExport}
                </a>
              ) : null}
            </>
          ) : null}
        </div>
      </section>

      <section className="border border-[var(--ui-border)] p-4 space-y-3">
        <h2 className="font-semibold">{copy.settings.deleteTitle}</h2>
        <p className="text-xs text-[var(--ui-muted)]">{copy.settings.deleteWarning}</p>
        {deletedBanner ? (
          <p role="status" className="font-medium">
            {copy.settings.deleteDone}
          </p>
        ) : (
          <Button type="button" variant="secondary" onClick={() => setDeleteOpen(true)}>
            {copy.settings.deleteStart}
          </Button>
        )}
      </section>

      <Dialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title={copy.settings.deleteTitle}
        description={copy.settings.deleteWarning}
      >
        <form onSubmit={(e) => void handleConfirmDelete(e)} className="space-y-4">
          <div className="space-y-2">
            <label className="flex items-center gap-2">
              <input
                type="radio"
                name="recipes_action"
                checked={recipesAction === "anonymize"}
                onChange={() => setRecipesAction("anonymize")}
              />
              <span>{copy.settings.deleteRecipeKeep}</span>
            </label>
            <label className="flex items-center gap-2">
              <input
                type="radio"
                name="recipes_action"
                checked={recipesAction === "remove"}
                onChange={() => setRecipesAction("remove")}
              />
              <span>{copy.settings.deleteRecipeRemove}</span>
            </label>
          </div>
          <Input
            label={copy.settings.deleteConfirmLabel}
            value={confirmWord}
            onChange={(e) => setConfirmWord(e.target.value)}
            placeholder="DELETE"
          />
          <Button type="submit" disabled={confirmWord !== "DELETE"}>
            {copy.settings.deleteSubmit}
          </Button>
        </form>
      </Dialog>
    </main>
  );
}
