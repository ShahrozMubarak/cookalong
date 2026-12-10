"use client";

import type { ReactNode } from "react";
import { copy } from "@cookalong/config";
import { Button } from "./controls";

function FlatWaveformMark() {
  const bars = [4, 7, 5, 10, 6, 8, 4];
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 64 22"
      width={64}
      height={22}
      className="mx-auto text-[var(--text)]"
    >
      {bars.map((h, idx) => (
        <rect
          key={idx}
          x={6 + idx * 8}
          y={11 - h / 2}
          width={4}
          height={h}
          rx={2}
          fill={idx === 3 ? "var(--accent)" : "currentColor"}
          className="ui-waveform-idle-bar"
        />
      ))}
    </svg>
  );
}

export function Skeleton({ className = "h-5 w-full" }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--cream)]/60 ${className}`}
    />
  );
}

export function EmptyState({
  title = copy.common.empty,
  description,
  action,
}: {
  title?: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <section className="group rounded-[var(--radius-card)] border-[1.5px] border-[var(--border)] bg-[var(--surface)] p-8 md:p-10 space-y-3 text-center text-[var(--text)]">
      <div className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-[18px] bg-[var(--cream)]">
        <FlatWaveformMark />
      </div>
      <p className="font-extrabold text-lg tracking-[-0.025em]">{title}</p>
      {description ? <p className="mx-auto max-w-[42ch] text-sm font-medium">{description}</p> : null}
      {action ? <div className="pt-2">{action}</div> : null}
    </section>
  );
}

export function ErrorState({
  message,
  onRetry,
  requestId,
}: {
  message: string;
  onRetry?: () => void;
  requestId?: string;
}) {
  return (
    <section
      role="alert"
      className="ui-error-shake group rounded-[var(--radius-card)] border-2 border-[var(--border-strong)] bg-[var(--blush)] p-6 md:p-8 space-y-3 text-[var(--text)]"
    >
      <FlatWaveformMark />
      <p className="text-base font-extrabold tracking-[-0.02em] text-center">{message}</p>
      {onRetry ? (
        <div className="flex justify-center pt-1">
          <Button onClick={onRetry}>{copy.common.retry}</Button>
        </div>
      ) : null}
      {requestId ? (
        <details className="text-xs font-medium text-center">
          <summary>Support details</summary>
          <code>{requestId}</code>
        </details>
      ) : null}
    </section>
  );
}

export function InfiniteList<T>({
  items,
  renderItem,
  hasNextPage,
  isFetchingNextPage,
  fetchNextPage,
  errorMessage,
  emptyTitle,
}: {
  items: T[];
  renderItem: (item: T, index: number) => ReactNode;
  hasNextPage?: boolean;
  isFetchingNextPage?: boolean;
  fetchNextPage?: () => void;
  errorMessage?: string | null;
  emptyTitle?: string;
}) {
  if (items.length === 0 && !errorMessage) {
    return <EmptyState title={emptyTitle ?? copy.common.empty} />;
  }

  return (
    <div className="space-y-5">
      <div className="space-y-4">{items.map((item, idx) => renderItem(item, idx))}</div>
      {errorMessage ? (
        <ErrorState message={errorMessage} onRetry={fetchNextPage} />
      ) : hasNextPage && fetchNextPage ? (
        <div className="flex justify-center pt-2">
          <Button variant="secondary" onClick={fetchNextPage} disabled={isFetchingNextPage}>
            {isFetchingNextPage ? copy.common.loading : "Load more"}
          </Button>
        </div>
      ) : (
        <p className="pt-2 text-center text-xs font-bold tracking-tight text-[var(--text)]">
          End of list
        </p>
      )}
    </div>
  );
}
