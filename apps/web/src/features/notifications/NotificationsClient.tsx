"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { copy } from "@cookalong/config";
import { Badge, Button, EmptyState, ErrorState, Skeleton } from "@cookalong/ui";
import { notificationsKeys } from "@/lib/query-keys";
import { island } from "@/lib/island";
import { ReconnectableSseClient } from "@/lib/sseClient";

export interface NotificationItem {
  id: string;
  kind: string;
  title: string;
  body: string;
  link: string | null;
  read_at: string | null;
  created_at: string;
}

export function NotificationsClient() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<"all" | "unread">("all");
  const [sseStatus, setSseStatus] = useState<"connecting" | "open" | "reconnecting" | "closed">("connecting");

  const notifQuery = useQuery({
    queryKey: notificationsKeys.list(),
    queryFn: async () => {
      const res = await fetch("/api/v1/notifications?limit=30", { credentials: "include" });
      if (!res.ok) throw new Error("Failed to load notifications.");
      return (await res.json()) as { data: NotificationItem[]; unread_count: number };
    },
  });

  useEffect(() => {
    const client = new ReconnectableSseClient({
      url: "/api/v1/stream",
      maxReconnects: 3,
      reconnectDelayMs: 2500,
      onStatusChange: setSseStatus,
      onEvent: (msg) => {
        if (msg.event !== "notification") return;
        try {
          const incoming = JSON.parse(msg.data) as NotificationItem;
          queryClient.setQueryData<{ data: NotificationItem[]; unread_count: number }>(
            notificationsKeys.list(),
            (prev) => {
              if (!prev) return prev;
              if (prev.data.some((n) => n.id === incoming.id)) return prev;
              return {
                data: [incoming, ...prev.data],
                unread_count: prev.unread_count + (incoming.read_at ? 0 : 1),
              };
            },
          );
          // Avoid duplicating inbox rows into a floating banner while already viewing /notifications
          if (typeof window !== "undefined" && !window.location.pathname.startsWith("/notifications")) {
            island.show({
              id: `notif:${incoming.id}`,
              kind: "notification",
              data: {
                title: incoming.title,
                subtitle: incoming.body,
                avatarText: incoming.kind.slice(0, 2).toUpperCase(),
                onView: incoming.link ? () => router.push(incoming.link!) : undefined,
              },
            });
          }
        } catch {
          // ignore non-notification frames
        }
      },
    });
    client.start();
    return () => client.close();
  }, [queryClient, router]);

  const markReadMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/v1/notifications/${encodeURIComponent(id)}/read`, {
        method: "POST",
        credentials: "include",
      });
      if (!res.ok) throw new Error("Could not mark notification read.");
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: notificationsKeys.list() }),
  });

  const markAllReadMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/v1/notifications/read-all", {
        method: "POST",
        credentials: "include",
      });
      if (!res.ok) throw new Error("Could not mark all notifications read.");
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: notificationsKeys.list() }),
  });

  const allItems = notifQuery.data?.data ?? [];
  const items = filter === "unread" ? allItems.filter((n) => !n.read_at) : allItems;
  const unreadItems = items.filter((n) => !n.read_at);
  const readItems = items.filter((n) => Boolean(n.read_at));

  const handleOpenItem = async (item: NotificationItem) => {
    if (!item.read_at) {
      await markReadMutation.mutateAsync(item.id).catch(() => undefined);
    }
    if (item.link) {
      router.push(item.link);
    }
  };

  return (
    <main className="mx-auto max-w-4xl p-6 space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--ui-border)] pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-semibold">{copy.notifications.title}</h1>
            {sseStatus === "open" ? (
              <Badge tone="info">{copy.notifications.liveConnected}</Badge>
            ) : null}
          </div>
          <Link href="/settings/notifications" className="text-xs underline text-[var(--ui-muted)]">
            {copy.notifications.settingsTitle}
          </Link>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant={filter === "all" ? "primary" : "secondary"}
            onClick={() => setFilter("all")}
          >
            {copy.notifications.allTab}
          </Button>
          <Button
            type="button"
            variant={filter === "unread" ? "primary" : "secondary"}
            onClick={() => setFilter("unread")}
          >
            {`${copy.notifications.unreadTab} (${notifQuery.data?.unread_count ?? 0})`}
          </Button>
          <Button
            type="button"
            variant="secondary"
            disabled={(notifQuery.data?.unread_count ?? 0) === 0 || markAllReadMutation.isPending}
            onClick={() => markAllReadMutation.mutate()}
          >
            {copy.notifications.markAllRead}
          </Button>
        </div>
      </header>

      {notifQuery.isPending ? <Skeleton className="h-36 w-full" /> : null}
      {notifQuery.isError ? (
        <ErrorState message={copy.errors.unknown} onRetry={() => void notifQuery.refetch()} />
      ) : null}

      {!notifQuery.isPending && !notifQuery.isError && items.length === 0 ? (
        <EmptyState title={copy.notifications.emptyTitle} description={copy.notifications.emptyBody} />
      ) : null}

      {unreadItems.length > 0 ? (
        <section aria-label={copy.notifications.unreadTab} className="space-y-2">
          <h2 className="text-sm font-semibold">{copy.notifications.unreadTab}</h2>
          <ul className="space-y-2">
            {unreadItems.map((item) => (
              <li
                key={item.id}
                className="border border-[var(--ui-border)] bg-[var(--ui-surface)] p-4 flex flex-wrap items-center justify-between gap-3 text-sm"
              >
                <button
                  type="button"
                  onClick={() => void handleOpenItem(item)}
                  className="text-left flex-1 space-y-1"
                >
                  <div className="font-semibold">{item.title}</div>
                  <div className="text-xs text-[var(--ui-muted)]">{item.body}</div>
                </button>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => markReadMutation.mutate(item.id)}
                >
                  {copy.notifications.markRead}
                </Button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {readItems.length > 0 ? (
        <section aria-label="Earlier" className="space-y-2">
          <h2 className="text-sm font-semibold">Earlier</h2>
          <ul className="space-y-2">
            {readItems.map((item) => (
              <li key={item.id} className="border border-[var(--ui-border)] p-4 text-sm">
                <button
                  type="button"
                  onClick={() => void handleOpenItem(item)}
                  className="text-left w-full space-y-1"
                >
                  <div className="font-medium">{item.title}</div>
                  <div className="text-xs text-[var(--ui-muted)]">{item.body}</div>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </main>
  );
}
