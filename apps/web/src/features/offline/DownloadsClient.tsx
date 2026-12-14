"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { copy } from "@cookalong/config";
import { EmptyState, useToast } from "@cookalong/ui";
import { GlowBowlLoader } from "@/components/GlowBowlLoader";
import { offlineManager, type OfflinePackRecord } from "@/lib/offline";
import { useOfflineStore } from "@/stores/offlineStore";

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 KB";
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function DownloadsClient({ initialIosHint = false }: { initialIosHint?: boolean }) {
  void initialIosHint;
  const { notify } = useToast();
  const usedBytes = useOfflineStore((s) => s.storageUsedBytes);
  const quotaBytes = useOfflineStore((s) => s.storageQuotaBytes);

  const [packs, setPacks] = useState<OfflinePackRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    const items = await offlineManager.hydrateStore();
    await offlineManager.getStorageEstimate();
    setPacks(items);
    setLoading(false);
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const handleRemoveAll = async () => {
    await offlineManager.removeAll();
    await refresh();
    notify({ title: "Offline downloads cleared.", tone: "info" });
  };

  const packTotal = packs.reduce((a, b) => a + b.totalBytes, 0);
  const effectiveUsed = Math.max(usedBytes, packTotal);
  const totalQuota = Math.max(1, quotaBytes || effectiveUsed * 4 || 100);
  const usedPct = Math.min(100, Math.max(effectiveUsed > 0 ? 4 : 0, Math.round((effectiveUsed / totalQuota) * 100)));

  return (
    <main className="mx-auto max-w-4xl space-y-8 bg-[var(--canvas)] px-4 py-8 text-[color:var(--text)] sm:px-6 sm:py-10">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="type-h1 text-[color:var(--text)]">
          Offline <span className="rv-hl-tomato">Downloads</span>
        </h1>
        {packs.length > 0 ? (
          <button
            type="button"
            onClick={() => void handleRemoveAll()}
            className="ui-touch-target inline-flex min-h-[40px] items-center rounded-full px-4 text-sm font-semibold text-[color:var(--text)] opacity-75 transition-opacity hover:opacity-100"
          >
            {copy.offline.removeAll}
          </button>
        ) : null}
      </header>

      <section
        aria-label={copy.offline.storageHeading}
        className="space-y-3 rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <span className="font-bold">{copy.offline.storageHeading}</span>
          <span data-testid="storage-meter" className="font-semibold tabular-nums">
            {quotaBytes > 0
              ? `${formatBytes(usedBytes)} used of ${formatBytes(quotaBytes)}`
              : `${formatBytes(packTotal)} cached`}
          </span>
        </div>

        <div
          data-testid="storage-bar"
          role="img"
          aria-label={`${copy.offline.storageHeading}: ${usedPct}%`}
          className="h-2.5 w-full overflow-hidden rounded-[var(--radius-pill)] bg-[var(--surface-2)]"
        >
          <div style={{ width: `${usedPct}%` }} className="h-full rounded-full bg-[var(--accent)]" />
        </div>
      </section>

      {loading ? (
        <div className="flex min-h-[200px] items-center justify-center">
          <GlowBowlLoader size={56} state="loading" />
        </div>
      ) : packs.length === 0 ? (
        <EmptyState
          title={copy.offline.emptyTitle}
          description={copy.offline.emptyBody}
          action={
            <Link
              href="/explore"
              className="ui-touch-target inline-flex min-h-[46px] items-center justify-center rounded-full bg-[var(--accent)] px-6 text-sm font-extrabold text-[#0B0B0C] shadow-[0_6px_18px_rgba(242,112,92,0.28)] transition-colors hover:bg-[var(--accent-press)]"
            >
              {copy.nav.explore}
            </Link>
          }
        />
      ) : (
        <ul className="space-y-4" data-testid="offline-packs-list">
          {packs.map((pack) => (
            <li
              key={pack.recipeId}
              className="flex flex-col gap-4 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6"
            >
              <div className="min-w-0">
                <Link
                  href={`/r/${pack.slug}`}
                  className="block truncate text-lg font-extrabold tracking-[-0.02em] text-[color:var(--text)] hover:underline"
                >
                  {pack.title}
                </Link>
                {pack.errorMessage ? (
                  <p role="alert" className="mt-1 text-xs font-semibold text-[var(--color-danger)]">
                    {pack.errorMessage}
                  </p>
                ) : null}
              </div>

              <div className="flex shrink-0 flex-wrap items-center gap-3">
                <Link
                  href={`/cook/${pack.recipeId}`}
                  className="ui-touch-target inline-flex min-h-[44px] items-center justify-center rounded-full bg-[var(--accent)] px-6 text-sm font-extrabold text-[#0B0B0C] shadow-[0_6px_18px_rgba(242,112,92,0.28)] transition-colors hover:bg-[var(--accent-press)]"
                >
                  {copy.offline.cookOffline}
                </Link>

                <button
                  type="button"
                  onClick={() => void offlineManager.removeRecipe(pack.recipeId).then(refresh)}
                  className="ui-touch-target inline-flex min-h-[44px] items-center rounded-full px-3 text-sm font-semibold text-[color:var(--text)] opacity-70 transition-opacity hover:opacity-100"
                >
                  {copy.offline.removePack}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
