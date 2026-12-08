"use client";

import type { ReactNode } from "react";
import { copy } from "@cookalong/config";
import { Button } from "./controls";

function FlatWaveformMark() {
  const bars = [4, 6, 4, 8, 4, 6, 4];
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 64 20"
      width={64}
      height={20}
      className="mx-auto text-[var(--text)]"
    >
      {bars.map((h, idx) => (
        <rect
          key={idx}
          x={6 + idx * 8}
          y={10 - h / 2}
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
      className={`animate-pulse rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface-2)] ${className}`}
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
    <section className="group rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface-2)] p-8 space-y-3 text-center text-[var(--text)]">
      <FlatWaveformMark />
      <p className="font-bold text-base">{title}</p>
      {description ? <p className="text-sm font-medium">{description}</p> : null}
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
      className="ui-error-shake group rounded-[var(--radius-card)] border-2 border-[var(--border-strong)] bg-[var(--surface)] p-6 space-y-3 text-[var(--text)]"
    >
      <FlatWaveformMark />
      <p className="text-base font-bold text-center">{message}</p>
      {onRetry ? (
        <div className="flex justify-center">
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
    <div className="space-y-4">
      <div className="space-y-2">{items.map((item, idx) => renderItem(item, idx))}</div>
      {errorMessage ? (
        <ErrorState message={errorMessage} onRetry={fetchNextPage} />
      ) : hasNextPage && fetchNextPage ? (
        <Button onClick={fetchNextPage} disabled={isFetchingNextPage}>
          {isFetchingNextPage ? copy.common.loading : "Load more"}
        </Button>
      ) : (
        <p className="text-xs font-medium text-[var(--text)]">End of list</p>
      )}
    </div>
  );
}
