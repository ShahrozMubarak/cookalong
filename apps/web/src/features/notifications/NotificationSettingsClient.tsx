"use client";

import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { copy, ROUTES } from "@cookalong/config";
import {
  Badge,
  Button,
  Dialog,
  ErrorState,
  Skeleton,
  useToast,
} from "@cookalong/ui";
import { notificationsKeys } from "@/lib/query-keys";

interface NotificationPrefs {
  in_app: boolean;
  email: boolean;
  push: boolean;
  weekly_digest: boolean;
  answers?: boolean;
  replies?: boolean;
  recipe_updates?: boolean;
  followers?: boolean;
}

export function NotificationSettingsClient({
  requestPermissionFn,
}: {
  requestPermissionFn?: () => Promise<NotificationPermission>;
}) {
  const queryClient = useQueryClient();
  const { notify } = useToast();

  const [explainerOpen, setExplainerOpen] = useState(false);
  const [pushState, setPushState] = useState<"idle" | "granted" | "denied" | "dismissed">("idle");

  const prefsQuery = useQuery({
    queryKey: notificationsKeys.prefs(),
    queryFn: async () => {
      const res = await fetch("/api/v1/notifications/preferences", { credentials: "include" });
      if (!res.ok) throw new Error("Failed to load notification preferences.");
      return (await res.json()) as NotificationPrefs;
    },
  });

  const updatePrefMutation = useMutation({
    mutationFn: async (patch: Partial<NotificationPrefs>) => {
      const res = await fetch("/api/v1/notifications/preferences", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(patch),
      });
      if (!res.ok) throw new Error("Could not update preferences.");
      return (await res.json()) as NotificationPrefs;
    },
    onSuccess: (updated) => {
      queryClient.setQueryData(notificationsKeys.prefs(), updated);
    },
    onError: () => notify({ title: copy.errors.unknown, tone: "error" }),
  });

  const testMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/v1/notifications/test", {
        method: "POST",
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to send test.");
    },
    onSuccess: () => {
      notify({ title: copy.notifications.testSentToast, tone: "success" });
      void queryClient.invalidateQueries({ queryKey: notificationsKeys.list() });
    },
    onError: () => notify({ title: copy.errors.unknown, tone: "error" }),
  });

  const handleConfirmPushPermission = async () => {
    setExplainerOpen(false);
    const ask =
      requestPermissionFn ??
      (typeof Notification !== "undefined" && typeof Notification.requestPermission === "function"
        ? () => Notification.requestPermission()
        : async () => "denied" as NotificationPermission);
    const perm = await ask();

    if (perm === "granted") {
      setPushState("granted");
      await fetch("/api/v1/notifications/push-subscriptions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          endpoint: "https://push.cookalong.test/browser",
          device_label: "web",
        }),
      });
      updatePrefMutation.mutate({ push: true });
      return;
    }
    if (perm === "denied") {
      setPushState("denied");
      updatePrefMutation.mutate({ push: false });
      return;
    }
    setPushState("dismissed");
  };

  if (prefsQuery.isPending) {
    return (
      <main className="mx-auto max-w-3xl p-6">
        <Skeleton className="h-40 w-full" />
      </main>
    );
  }

  if (prefsQuery.isError || !prefsQuery.data) {
    return (
      <main className="mx-auto max-w-3xl p-6">
        <ErrorState message={copy.errors.unknown} onRetry={() => void prefsQuery.refetch()} />
      </main>
    );
  }

  const prefs = prefsQuery.data;

  const channelItems: Array<{ key: keyof NotificationPrefs; label: string }> = [
    { key: "in_app", label: "In-app inbox" },
    { key: "email", label: "Email" },
    { key: "push", label: "Browser push" },
    { key: "weekly_digest", label: "Weekly digest" },
  ];

  const typeItems: Array<{ key: keyof NotificationPrefs; label: string }> = [
    { key: "answers", label: "Creator answers to my questions" },
    { key: "replies", label: "Thread replies" },
    { key: "recipe_updates", label: "Updated downloaded or saved recipes" },
    { key: "followers", label: "New followers" },
  ];

  return (
    <main className="mx-auto max-w-3xl p-6 space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--ui-border)] pb-4">
        <h1 className="text-2xl font-semibold">{copy.notifications.settingsTitle}</h1>
        <Link href={ROUTES.notifications} className="text-sm underline">
          {copy.notifications.title}
        </Link>
      </header>

      <section className="border border-[var(--ui-border)] p-4 space-y-3 text-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-semibold">{copy.notifications.pushTitle}</h2>
            <p className="text-xs text-[var(--ui-muted)]">{copy.notifications.explainerBody}</p>
          </div>
          {pushState === "granted" || prefs.push ? (
            <Badge tone="info">{copy.notifications.pushEnabled}</Badge>
          ) : (
            <Button type="button" onClick={() => setExplainerOpen(true)}>
              {copy.notifications.enablePush}
            </Button>
          )}
        </div>

        {pushState === "denied" ? (
          <p role="alert" className="text-xs text-red-600">
            {copy.notifications.pushDenied}
          </p>
        ) : null}
        {pushState === "dismissed" ? (
          <p className="text-xs text-[var(--ui-muted)]">{copy.notifications.pushDismissed}</p>
        ) : null}

        <Button
          type="button"
          variant="secondary"
          disabled={testMutation.isPending}
          onClick={() => testMutation.mutate()}
        >
          {copy.notifications.sendTest}
        </Button>
      </section>

      <section className="border border-[var(--ui-border)] p-4 space-y-3 text-sm">
        <h2 className="font-semibold">{copy.notifications.channelsHeading}</h2>
        <div className="space-y-2">
          {channelItems.map((item) => (
            <label key={item.key} className="flex items-center justify-between gap-3">
              <span>{item.label}</span>
              <input
                type="checkbox"
                checked={Boolean(prefs[item.key])}
                onChange={(e) => updatePrefMutation.mutate({ [item.key]: e.target.checked })}
              />
            </label>
          ))}
        </div>
      </section>

      <section className="border border-[var(--ui-border)] p-4 space-y-3 text-sm">
        <h2 className="font-semibold">{copy.notifications.typesHeading}</h2>
        <div className="space-y-2">
          {typeItems.map((item) => (
            <label key={item.key} className="flex items-center justify-between gap-3">
              <span>{item.label}</span>
              <input
                type="checkbox"
                checked={Boolean(prefs[item.key] ?? true)}
                onChange={(e) => updatePrefMutation.mutate({ [item.key]: e.target.checked })}
              />
            </label>
          ))}
        </div>
      </section>

      <Dialog
        open={explainerOpen}
        onOpenChange={setExplainerOpen}
        title={copy.notifications.explainerTitle}
        description={copy.notifications.explainerBody}
      >
        <div className="flex gap-2">
          <Button type="button" onClick={() => void handleConfirmPushPermission()}>
            {copy.notifications.explainerConfirm}
          </Button>
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              setExplainerOpen(false);
              setPushState("dismissed");
            }}
          >
            Cancel
          </Button>
        </div>
      </Dialog>
    </main>
  );
}
