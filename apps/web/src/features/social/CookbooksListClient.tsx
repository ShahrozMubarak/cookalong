"use client";

import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { copy } from "@cookalong/config";
import {
  Badge,
  Button,
  Dialog,
  EmptyState,
  ErrorState,
  Input,
  useToast,
} from "@cookalong/ui";
import { GlowBowlLoader } from "@/components/GlowBowlLoader";
import { ReorderList, usePersistedOrder } from "@/components/reorder";
import { cookbookKeys } from "@/lib/query-keys";

interface CookbookSummary {
  id: string;
  owner_id: string;
  title: string;
  slug: string;
  description: string;
  visibility: "private" | "public" | "family";
  is_default_saved: boolean;
  recipes_count: number;
}

export function CookbooksListClient() {
  const queryClient = useQueryClient();
  const { notify } = useToast();

  const [createOpen, setCreateOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [visibility, setVisibility] = useState<"private" | "public" | "family">("private");

  const [renameTarget, setRenameTarget] = useState<CookbookSummary | null>(null);
  const [renameTitle, setRenameTitle] = useState("");

  const listQuery = useQuery({
    queryKey: cookbookKeys.list(),
    queryFn: async () => {
      const res = await fetch("/api/v1/me/cookbooks", { credentials: "include" });
      if (!res.ok) throw new Error("Failed to load cookbooks.");
      return (await res.json()) as { data: CookbookSummary[] };
    },
  });

  const createMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/v1/cookbooks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim(),
          visibility,
        }),
      });
      if (!res.ok) throw new Error("Could not create cookbook.");
      return (await res.json()) as CookbookSummary;
    },
    onSuccess: () => {
      setTitle("");
      setDescription("");
      setVisibility("private");
      setCreateOpen(false);
      void queryClient.invalidateQueries({ queryKey: cookbookKeys.list() });
    },
    onError: () => notify({ title: copy.errors.unknown, tone: "error" }),
  });

  const renameMutation = useMutation({
    mutationFn: async () => {
      if (!renameTarget) return;
      const res = await fetch(`/api/v1/cookbooks/${encodeURIComponent(renameTarget.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ title: renameTitle.trim() }),
      });
      if (!res.ok) throw new Error("Could not rename cookbook.");
    },
    onSuccess: () => {
      setRenameTarget(null);
      void queryClient.invalidateQueries({ queryKey: cookbookKeys.list() });
    },
    onError: () => notify({ title: copy.errors.unknown, tone: "error" }),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/v1/cookbooks/${encodeURIComponent(id)}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (!res.ok) throw new Error("Could not delete cookbook.");
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: cookbookKeys.list() }),
    onError: () => notify({ title: copy.errors.unknown, tone: "error" }),
  });

  const handleShare = async (cb: CookbookSummary) => {
    const sharePath = `/c/${cb.id}`;
    const url = typeof window !== "undefined" ? `${window.location.origin}${sharePath}` : sharePath;
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(url).catch(() => undefined);
    }
    notify({ title: copy.cookbooks.linkCopied, tone: "success" });
  };

  const cookbooksRaw = useMemo(() => listQuery.data?.data ?? [], [listQuery.data]);
  const cookbookIds = useMemo(() => cookbooksRaw.map((c) => c.id), [cookbooksRaw]);
  const { orderedIds: orderedCookbookIds, setOrder: setCookbookOrder } = usePersistedOrder(
    "cookalong.layout.cookbooks.v1",
    cookbookIds,
  );
  const cookbooks = useMemo(() => {
    const byId = new Map(cookbooksRaw.map((c) => [c.id, c]));
    return orderedCookbookIds
      .map((id) => byId.get(id))
      .filter((c): c is CookbookSummary => c !== undefined);
  }, [cookbooksRaw, orderedCookbookIds]);

  return (
    <main className="mx-auto max-w-5xl p-6 space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3 pb-2">
        <h1 className="type-h1 text-[color:var(--text)]">
          My <span className="rv-hl-tomato">{copy.cookbooks.title}</span>
        </h1>
        <Button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="!rounded-full !border-transparent !bg-[var(--accent)] !px-6 !font-extrabold !text-[#0B0B0C] shadow-[0_6px_18px_rgba(242,112,92,0.28)] hover:!bg-[var(--accent-press)]"
        >
          {copy.cookbooks.newCookbook}
        </Button>
      </header>

      {listQuery.isPending ? (
        <div className="flex min-h-[200px] items-center justify-center">
          <GlowBowlLoader size={52} state="loading" />
        </div>
      ) : null}
      {listQuery.isError ? (
        <ErrorState message={copy.errors.unknown} onRetry={() => void listQuery.refetch()} />
      ) : null}

      {!listQuery.isPending && !listQuery.isError && cookbooks.length === 0 ? (
        <EmptyState
          title={copy.cookbooks.emptyTitle}
          description={copy.cookbooks.emptyBody}
          action={
            <Button type="button" onClick={() => setCreateOpen(true)}>
              {copy.cookbooks.newCookbook}
            </Button>
          }
        />
      ) : null}

      {cookbooks.length > 0 ? (
        <ReorderList
          dataTestId="cookbooks-list-reorder"
          listLabel={copy.cookbooks.title}
          items={cookbooks}
          getId={(cb) => cb.id}
          getLabel={(cb) => cb.title}
          onReorder={(next) => setCookbookOrder(next.map((c) => c.id))}
          itemClassName="border border-[var(--ui-border)] bg-[var(--surface)] p-4 space-y-3 rounded-[var(--radius-control)]"
          renderItem={(cb, _idx, controls) => (
            <>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <Link href={`/cookbooks/${cb.id}`} className="text-base font-semibold underline">
                    {cb.title}
                  </Link>
                  <div className="text-xs text-[var(--ui-muted)]">
                    {`${cb.recipes_count} recipes`}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Badge>{copy.cookbooks.visibilityOptions[cb.visibility] ?? cb.visibility}</Badge>
                  {controls.dragHandle}
                </div>
              </div>
              {cb.description ? <p className="text-sm text-[var(--ui-muted)]">{cb.description}</p> : null}
              <div className="flex flex-wrap items-center gap-2">
                {controls.moveUpButton}
                {controls.moveDownButton}
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => {
                    setRenameTarget(cb);
                    setRenameTitle(cb.title);
                  }}
                >
                  {copy.cookbooks.renameButton}
                </Button>
                <Button type="button" variant="secondary" onClick={() => void handleShare(cb)}>
                  {copy.cookbooks.shareLink}
                </Button>
                {!cb.is_default_saved ? (
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => deleteMutation.mutate(cb.id)}
                  >
                    {copy.cookbooks.deleteButton}
                  </Button>
                ) : null}
              </div>
            </>
          )}
        />
      ) : null}

      <Dialog open={createOpen} onOpenChange={setCreateOpen} title={copy.cookbooks.createTitle}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!title.trim()) return;
            createMutation.mutate();
          }}
          className="space-y-4"
        >
          <Input
            label={copy.cookbooks.titleLabel}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />
          <Input
            label={copy.cookbooks.descriptionLabel}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
          <label className="block space-y-1 text-sm">
            <span className="font-medium">{copy.cookbooks.visibilityLabel}</span>
            <select
              value={visibility}
              onChange={(e) => setVisibility(e.target.value as "private" | "public" | "family")}
              className="ui-touch-target w-full border border-[var(--ui-border)] bg-[var(--ui-bg)] px-3"
            >
              <option value="private">{copy.cookbooks.visibilityOptions.private}</option>
              <option value="public">{copy.cookbooks.visibilityOptions.public}</option>
              <option value="family">{copy.cookbooks.visibilityOptions.family}</option>
            </select>
          </label>
          <Button type="submit" disabled={!title.trim() || createMutation.isPending}>
            {copy.cookbooks.newCookbook}
          </Button>
        </form>
      </Dialog>

      <Dialog
        open={Boolean(renameTarget)}
        onOpenChange={(open) => {
          if (!open) setRenameTarget(null);
        }}
        title={copy.cookbooks.renameButton}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!renameTitle.trim()) return;
            renameMutation.mutate();
          }}
          className="space-y-4"
        >
          <Input
            label={copy.cookbooks.titleLabel}
            value={renameTitle}
            onChange={(e) => setRenameTitle(e.target.value)}
            required
          />
          <Button type="submit" disabled={!renameTitle.trim() || renameMutation.isPending}>
            {copy.cookbooks.renameButton}
          </Button>
        </form>
      </Dialog>
    </main>
  );
}
