"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { copy, ROUTES } from "@cookalong/config";
import { Badge, Button, EmptyState, ErrorState, Skeleton, useToast } from "@cookalong/ui";
import { getApiClient } from "@/lib/api";
import { syncMockSessionCookie } from "@/lib/mock-session-cookie";
import { sessionKeys } from "@/lib/query-keys";
import { useSession } from "@/lib/session";

export function DevicesSettingsView() {
  const queryClient = useQueryClient();
  const router = useRouter();
  const session = useSession();
  const { notify } = useToast();

  const devicesQuery = useQuery({
    queryKey: sessionKeys.devices(),
    queryFn: async () => {
      const api = getApiClient();
      const res = await api.GET("/v1/me/sessions");
      if (res.error) throw new Error("load_failed");
      return res.data?.data ?? [];
    },
  });

  const revokeMutation = useMutation({
    mutationFn: async (id: string) => {
      const api = getApiClient();
      await api.DELETE("/v1/me/sessions/{id}", {
        params: { path: { id } },
      });
    },
    onSuccess: () => {
      notify({ title: "Session signed out", tone: "info" });
      void queryClient.invalidateQueries({ queryKey: sessionKeys.devices() });
    },
  });

  async function onSignOutEverywhere() {
    const list = devicesQuery.data ?? [];
    for (const item of list) {
      if (!item.current) {
        await revokeMutation.mutateAsync(item.id);
      }
    }
    const api = getApiClient();
    await api.POST("/v1/auth/logout");
    syncMockSessionCookie(null);
    session.clearSession();
    (router as { refresh?: () => void }).refresh?.();
    router.replace(ROUTES.login);
  }

  return (
    <main className="mx-auto max-w-2xl p-6 space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Active Devices & Sessions</h1>
        <Button onClick={onSignOutEverywhere}>{copy.auth.signOutEverywhere}</Button>
      </header>

      {devicesQuery.isPending ? (
        <Skeleton className="h-24 w-full" />
      ) : devicesQuery.isError ? (
        <ErrorState message={copy.errors.unknown} onRetry={() => void devicesQuery.refetch()} />
      ) : (devicesQuery.data?.length ?? 0) === 0 ? (
        <EmptyState />
      ) : (
        <ul className="space-y-3">
          {devicesQuery.data!.map((item) => (
            <li
              key={item.id}
              className="border border-[var(--ui-border)] p-4 flex items-center justify-between gap-4"
            >
              <div>
                <div className="font-medium flex items-center gap-2">
                  <span>{item.device_label}</span>
                  {item.current ? <Badge>Current</Badge> : null}
                </div>
                <p className="text-xs text-[var(--ui-muted)]">{item.user_agent}</p>
              </div>
              <Button
                onClick={() => revokeMutation.mutate(item.id)}
                disabled={revokeMutation.isPending}
              >
                {copy.auth.signOutDevice}
              </Button>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
