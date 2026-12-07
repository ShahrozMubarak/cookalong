"use client";

import type { ReactNode } from "react";
import { copy } from "@cookalong/config";
import { Button } from "./controls";

export function Skeleton({ className = "h-5 w-full" }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse bg-[var(--ui-surface)] border border-[var(--ui-border)] ${className}`}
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
    <section className="border border-[var(--ui-border)] p-6 space-y-2 text-center">
      <p className="font-medium text-sm">{title}</p>
      {description ? <p className="text-xs text-[var(--ui-muted)]">{description}</p> : null}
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
    <section role="alert" className="border border-[var(--ui-border)] p-4 space-y-2">
      <p className="text-sm font-medium">{message}</p>
      {onRetry ? <Button onClick={onRetry}>{copy.common.retry}</Button> : null}
      {requestId ? (
        <details className="text-xs text-[var(--ui-muted)]">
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
        <p className="text-xs text-[var(--ui-muted)]">End of list</p>
      )}
    </div>
  );
}
