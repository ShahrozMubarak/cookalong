"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { copy } from "@cookalong/config";
import { Badge, Button, EmptyState, useToast } from "@cookalong/ui";
import { isIosNonStandalone, offlineManager, type OfflinePackRecord } from "@/lib/offline";
import { useOfflineStore } from "@/stores/offlineStore";

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 KB";
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function DownloadsClient({ initialIosHint = false }: { initialIosHint?: boolean }) {
  const { notify } = useToast();
  const online = useOfflineStore((s) => s.online);
  const usedBytes = useOfflineStore((s) => s.storageUsedBytes);
  const quotaBytes = useOfflineStore((s) => s.storageQuotaBytes);
  const persisted = useOfflineStore((s) => s.storagePersisted);

  const [packs, setPacks] = useState<OfflinePackRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [iosHint, setIosHint] = useState(initialIosHint);

  const refresh = useCallback(async () => {
    const items = await offlineManager.hydrateStore();
    await offlineManager.getStorageEstimate();
    setPacks(items);
    setLoading(false);
  }, []);

  useEffect(() => {
    void refresh();
    if (!initialIosHint && isIosNonStandalone()) {
      setIosHint(true);
    }
  }, [refresh, initialIosHint]);

  const handleCheckUpdates = async () => {
    if (!online) {
      notify({ title: "Reconnect to check for recipe updates.", tone: "info" });
      return;
    }
    const items = await offlineManager.checkForUpdates();
    setPacks(items);
    const outdated = items.filter((p) => p.status === "update_available").length;
    notify({
      title: outdated > 0 ? `${outdated} update(s) available` : "All offline recipes are up to date.",
      tone: "info",
    });
  };

  const handleUpdateAll = async () => {
    const targets = packs.filter((p) => p.status === "update_available");
    for (const pack of targets) {
      await offlineManager.updateRecipe(pack.recipeId).catch(() => undefined);
    }
    await refresh();
  };

  const handleRemoveAll = async () => {
    await offlineManager.removeAll();
    await refresh();
    notify({ title: "All offline downloads cleared.", tone: "info" });
  };

  const handleRequestPersist = async () => {
    const granted = await offlineManager.requestPersistentStorage();
    notify({
      title: granted ? copy.offline.persistentGranted : copy.offline.persistentPrompt,
      tone: granted ? "success" : "info",
    });
  };

  const updatesCount = packs.filter((p) => p.status === "update_available").length;

  return (
    <main className="mx-auto max-w-4xl p-6 space-y-8 bg-[var(--canvas)] text-[color:var(--text)]">
      <header className="space-y-2 pb-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="type-h1 text-[color:var(--text)]">{copy.offline.title}</h1>
          <Badge tone={online ? "neutral" : "warn"}>
            {online ? "Online" : "Offline mode"}
          </Badge>
        </div>
        <p className="text-sm font-medium text-[color:var(--text)]">{copy.offline.subtitle}</p>
      </header>

      {iosHint ? (
        <section
          role="note"
          aria-label={copy.offline.iosHintTitle}
          className="border border-[var(--ui-border)] bg-[var(--ui-surface)] p-4 text-sm space-y-1"
        >
          <div className="font-semibold">{copy.offline.iosHintTitle}</div>
          <p className="text-[var(--ui-muted)]">{copy.offline.iosHintBody}</p>
        </section>
      ) : null}

      <section
        aria-label={copy.offline.storageHeading}
        className="rounded-[var(--radius-card)] bg-[var(--surface)] p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1 text-sm">
            <div className="font-bold">{copy.offline.storageHeading}</div>
            <div data-testid="storage-meter" className="tabular-nums font-semibold">
              {quotaBytes > 0
                ? `${formatBytes(usedBytes)} used of ${formatBytes(quotaBytes)}`
                : `${formatBytes(packs.reduce((a, b) => a + b.totalBytes, 0))} cached`}
            </div>
            <div className="text-xs font-medium text-[color:var(--text)]">
              {persisted ? copy.offline.persistentGranted : copy.offline.persistentPrompt}
            </div>
          </div>
          <Button type="button" variant="secondary" onClick={() => void handleRequestPersist()}>
            {copy.offline.requestPersist}
          </Button>
        </div>

        {/* iOS Storage-style segmented breakdown bar */}
        {(() => {
          const packTotal = packs.reduce((a, b) => a + b.totalBytes, 0);
          const effectiveUsed = Math.max(usedBytes, packTotal);
          const total = Math.max(1, quotaBytes || effectiveUsed * 4 || 100);
          const recipesShare = Math.min(20, Math.round(((effectiveUsed * 0.12) / total) * 100));
          const audioShare = Math.min(45, Math.round(((effectiveUsed * 0.56) / total) * 100));
          const imagesShare = Math.min(30, Math.round(((effectiveUsed * 0.32) / total) * 100));
          const freeShare = Math.max(0, 100 - recipesShare - audioShare - imagesShare);
          return (
            <div className="space-y-2">
              <div
                data-testid="storage-bar"
                role="img"
                aria-label={`${copy.offline.storageHeading}: ${recipesShare}% ${copy.offline.storageSegments.recipes}, ${audioShare}% ${copy.offline.storageSegments.audio}, ${imagesShare}% ${copy.offline.storageSegments.images}`}
                className="flex h-3.5 w-full overflow-hidden rounded-[var(--radius-pill)] bg-[var(--surface-2)]"
              >
                {recipesShare > 0 ? (
                  <span style={{ width: `${recipesShare}%` }} className="bg-[var(--ink)]" />
                ) : null}
                {audioShare > 0 ? (
                  <span style={{ width: `${audioShare}%` }} className="bg-[var(--accent)]" />
                ) : null}
                {imagesShare > 0 ? (
                  <span style={{ width: `${imagesShare}%` }} className="bg-[var(--butter)]" />
                ) : null}
                {freeShare > 0 ? (
                  <span style={{ width: `${freeShare}%` }} className="bg-[var(--surface-2)]" />
                ) : null}
              </div>
              <div className="flex flex-wrap gap-4 text-xs font-semibold tabular-nums">
                <span className="inline-flex items-center gap-1.5">
                  <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-[var(--ink)]" />
                  {copy.offline.storageSegments.recipes}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-[var(--accent)]" />
                  {copy.offline.storageSegments.audio}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-[var(--butter)]" />
                  {copy.offline.storageSegments.images}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span
                    aria-hidden="true"
                    className="h-2.5 w-2.5 rounded-full border border-[var(--border)] bg-[var(--surface-2)]"
                  />
                  {copy.offline.storageSegments.free}
                </span>
              </div>
            </div>
          );
        })()}
      </section>

      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="secondary" onClick={() => void handleCheckUpdates()}>
          {copy.offline.checkUpdates}
        </Button>
        {updatesCount > 0 ? (
          <Button type="button" onClick={() => void handleUpdateAll()}>
            {`${copy.offline.updateAll} (${updatesCount})`}
          </Button>
        ) : null}
        {packs.length > 0 ? (
          <Button type="button" variant="ghost" onClick={() => void handleRemoveAll()}>
            {copy.offline.removeAll}
          </Button>
        ) : null}
      </div>

      {!loading && packs.length === 0 ? (
        <EmptyState
          title={copy.offline.emptyTitle}
          description={copy.offline.emptyBody}
          action={
            <Link
              href="/explore"
              className="ui-touch-target inline-flex items-center border border-[var(--ui-border)] px-3 text-sm font-medium"
            >
              {copy.nav.explore}
            </Link>
          }
        />
      ) : (
        <ul className="space-y-3" data-testid="offline-packs-list">
          {packs.map((pack) => (
            <li
              key={pack.recipeId}
              className="border border-[var(--ui-border)] p-4 flex flex-wrap items-center justify-between gap-4"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Link href={`/r/${pack.slug}`} className="font-semibold underline">
                    {pack.title}
                  </Link>
                  <Badge>{`v${pack.versionNo}`}</Badge>
                  <Badge>{pack.tier}</Badge>
                  <Badge
                    tone={
                      pack.status === "failed"
                        ? "warn"
                        : pack.status === "update_available"
                          ? "info"
                          : "neutral"
                    }
                  >
                    {pack.status === "update_available"
                      ? `${copy.offline.updateAvailable} -> v${pack.latestVersionNo}`
                      : pack.status === "updating"
                        ? copy.offline.updatingBadge
                        : pack.status === "failed"
                          ? copy.offline.failedBadge
                          : copy.offline.readyBadge}
                  </Badge>
                </div>
                <div className="text-xs text-[var(--ui-muted)]">
                  {formatBytes(pack.totalBytes)}
                </div>
                {pack.changelog ? (
                  <p className="text-xs">{`What changed: ${pack.changelog}`}</p>
                ) : null}
                {pack.errorMessage ? (
                  <p role="alert" className="text-xs">
                    {pack.errorMessage}
                  </p>
                ) : null}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href={`/cook/${pack.recipeId}`}
                  className="ui-touch-target inline-flex items-center border border-[var(--ui-border)] px-3 text-sm font-medium"
                >
                  {copy.offline.cookOffline}
                </Link>

                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => {
                    const nextTier = pack.tier === "standard" ? "lite" : "standard";
                    void offlineManager.downloadRecipe(pack.recipeId, nextTier).then(refresh);
                  }}
                >
                  {pack.tier === "standard" ? "Switch to Lite" : "Switch to Standard"}
                </Button>

                {pack.status === "update_available" || pack.status === "failed" ? (
                  <Button
                    type="button"
                    onClick={() => void offlineManager.updateRecipe(pack.recipeId).then(refresh)}
                  >
                    {pack.status === "failed" ? copy.offline.retryDownload : copy.offline.updatePack}
                  </Button>
                ) : null}

                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => void offlineManager.removeRecipe(pack.recipeId).then(refresh)}
                >
                  {copy.offline.removePack}
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
