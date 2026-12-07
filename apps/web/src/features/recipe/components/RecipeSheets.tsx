"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { copy, ROUTES } from "@cookalong/config";
import { Button, Dialog, Input, Sheet } from "@cookalong/ui";
import type { DownloadEntry } from "@/stores/offlineStore";

export function RecipeSheets({
  resumeOpen,
  onResumeOpenChange,
  resumeStep,
  onResumeStep,
  onStartOver,
  changelogOpen,
  onChangelogOpenChange,
  versions,
  cookbookOpen,
  onCookbookOpenChange,
  cookbooks,
  onAddToCookbook,
  onCreateCookbook,
  listOpen,
  onListOpenChange,
  shoppingLists,
  onAddToShoppingList,
  downloadOpen,
  onDownloadOpenChange,
  onDownloadTier,
  downloadEntry,
  downloadError,
  onCancelDownload,
}: {
  resumeOpen: boolean;
  onResumeOpenChange: (next: boolean) => void;
  resumeStep: number;
  onResumeStep: () => void;
  onStartOver: () => void;
  changelogOpen: boolean;
  onChangelogOpenChange: (next: boolean) => void;
  versions: Array<{ id: string; version_no: number; changelog: string; created_at: string }>;
  cookbookOpen: boolean;
  onCookbookOpenChange: (next: boolean) => void;
  cookbooks: Array<{ id: string; title: string; recipes_count: number }>;
  onAddToCookbook: (id: string, title: string) => Promise<void>;
  onCreateCookbook: (title: string) => Promise<void>;
  listOpen: boolean;
  onListOpenChange: (next: boolean) => void;
  shoppingLists: Array<{ id: string; title: string }>;
  onAddToShoppingList: (id: string, title: string) => Promise<void>;
  downloadOpen: boolean;
  onDownloadOpenChange: (next: boolean) => void;
  onDownloadTier: (tier: "lite" | "standard") => Promise<void>;
  downloadEntry?: DownloadEntry | null;
  downloadError?: { code: "quota" | "integrity" | "other"; message: string } | null;
  onCancelDownload?: () => void;
}) {
  const [newCookbookTitle, setNewCookbookTitle] = useState("");

  async function handleCreateCookbookSubmit(event: FormEvent) {
    event.preventDefault();
    if (!newCookbookTitle.trim()) return;
    await onCreateCookbook(newCookbookTitle);
    setNewCookbookTitle("");
  }

  return (
    <>
      <Dialog
        open={resumeOpen}
        onOpenChange={onResumeOpenChange}
        title={copy.recipe.resumeDialogTitle}
        description={copy.recipe.resumeDialogBody}
      >
        <div className="flex flex-wrap gap-2">
          <Button type="button" onClick={onResumeStep}>
            {`${copy.recipe.resumeAtStep} ${resumeStep}`}
          </Button>
          <Button type="button" variant="secondary" onClick={onStartOver}>
            {copy.recipe.startOver}
          </Button>
        </div>
      </Dialog>

      <Sheet
        open={changelogOpen}
        onOpenChange={onChangelogOpenChange}
        title={copy.recipe.changelogTitle}
      >
        <ul className="space-y-3 text-sm">
          {versions.map((v) => (
            <li key={v.id} className="border border-[var(--ui-border)] p-3 space-y-1">
              <div className="font-medium">{`Version ${v.version_no}`}</div>
              <p className="text-xs text-[var(--ui-muted)]">{v.changelog}</p>
            </li>
          ))}
        </ul>
      </Sheet>

      <Sheet
        open={cookbookOpen}
        onOpenChange={onCookbookOpenChange}
        title={copy.recipe.addToCookbook}
      >
        <div className="space-y-4">
          <ul className="space-y-2 text-sm">
            {cookbooks.map((cb) => (
              <li key={cb.id} className="flex items-center justify-between border border-[var(--ui-border)] p-2">
                <span>{cb.title}</span>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => void onAddToCookbook(cb.id, cb.title)}
                >
                  Add
                </Button>
              </li>
            ))}
          </ul>

          <form onSubmit={handleCreateCookbookSubmit} className="space-y-2">
            <Input
              label={copy.recipe.createCookbook}
              placeholder={copy.recipe.newCookbookPlaceholder}
              value={newCookbookTitle}
              onChange={(e) => setNewCookbookTitle(e.target.value)}
            />
            <Button type="submit">{copy.recipe.createCookbook}</Button>
          </form>
        </div>
      </Sheet>

      <Sheet
        open={listOpen}
        onOpenChange={onListOpenChange}
        title={copy.recipe.addToShoppingList}
      >
        <ul className="space-y-2 text-sm">
          {shoppingLists.map((list) => (
            <li key={list.id} className="flex items-center justify-between border border-[var(--ui-border)] p-2">
              <span>{list.title}</span>
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  void onAddToShoppingList(list.id, list.title);
                  onListOpenChange(false);
                }}
              >
                Add
              </Button>
            </li>
          ))}
        </ul>
      </Sheet>

      <Sheet
        open={downloadOpen}
        onOpenChange={onDownloadOpenChange}
        title={copy.recipe.downloadSheetTitle}
      >
        <div className="space-y-3 text-sm">
          {downloadEntry?.status === "downloading" ? (
            <div className="border border-[var(--ui-border)] p-3 flex items-center justify-between gap-2">
              <span>{`${copy.offline.downloadingProgress}: ${downloadEntry.progress}%`}</span>
              {onCancelDownload ? (
                <Button type="button" variant="ghost" onClick={onCancelDownload}>
                  {copy.offline.cancelDownload}
                </Button>
              ) : null}
            </div>
          ) : null}

          {downloadError ? (
            <div role="alert" className="border border-[var(--ui-border)] p-3 space-y-2">
              <div>{downloadError.message}</div>
              {downloadError.code === "quota" ? (
                <Link href={ROUTES.downloads} className="underline text-xs font-medium">
                  {copy.offline.freeUpSpace}
                </Link>
              ) : null}
            </div>
          ) : null}

          <div className="border border-[var(--ui-border)] p-3 flex items-center justify-between gap-2">
            <div>
              <div className="font-medium">Lite pack</div>
              <div className="text-xs text-[var(--ui-muted)]">Audio + text (~0.5 MB)</div>
            </div>
            <Button
              type="button"
              variant="secondary"
              disabled={downloadEntry?.status === "downloading"}
              onClick={() => {
                void onDownloadTier("lite").then(() => onDownloadOpenChange(false));
              }}
            >
              Download Lite
            </Button>
          </div>
          <div className="border border-[var(--ui-border)] p-3 flex items-center justify-between gap-2">
            <div>
              <div className="font-medium">Standard pack</div>
              <div className="text-xs text-[var(--ui-muted)]">Audio + photos + text (~1.8 MB)</div>
            </div>
            <Button
              type="button"
              disabled={downloadEntry?.status === "downloading"}
              onClick={() => {
                void onDownloadTier("standard").then(() => onDownloadOpenChange(false));
              }}
            >
              Download Standard
            </Button>
          </div>
        </div>
      </Sheet>
    </>
  );
}
