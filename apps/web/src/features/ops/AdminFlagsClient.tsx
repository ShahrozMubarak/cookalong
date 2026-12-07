"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { copy } from "@cookalong/config";
import { Badge, Button, Dialog, ErrorState, Input, Skeleton, useToast } from "@cookalong/ui";
import { getApiClient } from "@/lib/api";
import { mapApiError, type ApiProblem } from "@/lib/errors";
import { opsKeys } from "@/lib/query-keys";

interface FlagDraft {
  enabled: boolean;
  rollout_pct: number;
  payloadText: string;
}

export function AdminFlagsClient() {
  const queryClient = useQueryClient();
  const { notify } = useToast();
  const [drafts, setDrafts] = useState<Record<string, FlagDraft>>({});
  const [payloadErrors, setPayloadErrors] = useState<Record<string, string>>({});
  const [confirmDisableKey, setConfirmDisableKey] = useState<string | null>(null);

  const flagsQuery = useQuery({
    queryKey: opsKeys.adminFlags(),
    queryFn: async () => {
      const api = getApiClient();
      const res = await api.GET("/v1/admin/flags");
      if (!res.response.ok || !res.data) {
        const errObj = (res as { error?: ApiProblem }).error ?? null;
        throw new Error(mapApiError({ status: res.response.status, problem: errObj }).message);
      }
      return res.data.flags;
    },
  });

  const updateFlagMutation = useMutation({
    mutationFn: async (args: {
      key: string;
      enabled: boolean;
      rollout_pct: number;
      payload: Record<string, unknown>;
    }) => {
      const api = getApiClient();
      const res = await api.PUT("/v1/admin/flags/{key}", {
        params: { path: { key: args.key } },
        body: {
          enabled: args.enabled,
          rollout_pct: args.rollout_pct,
          payload: args.payload,
        },
      });
      if (!res.response.ok || !res.data) {
        const errObj = (res as { error?: ApiProblem }).error ?? null;
        throw new Error(mapApiError({ status: res.response.status, problem: errObj }).message);
      }
      return res.data;
    },
    onSuccess: async (updated) => {
      await queryClient.invalidateQueries({ queryKey: opsKeys.adminFlags() });
      notify({
        title: `${updated.key} updated (${updated.enabled ? "enabled" : "disabled"})`,
        tone: "success",
      });
    },
  });

  function getDraft(flag: {
    key: string;
    enabled: boolean;
    rollout_pct: number;
    payload: Record<string, unknown>;
  }): FlagDraft {
    return (
      drafts[flag.key] ?? {
        enabled: flag.enabled,
        rollout_pct: flag.rollout_pct,
        payloadText: JSON.stringify(flag.payload),
      }
    );
  }

  function saveFlag(
    flag: { key: string; enabled: boolean; rollout_pct: number; payload: Record<string, unknown> },
    overrideEnabled?: boolean,
  ) {
    const d = getDraft(flag);
    let parsedPayload: Record<string, unknown>;
    try {
      const raw = JSON.parse(d.payloadText) as unknown;
      if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
        throw new Error(copy.admin.invalidJsonError);
      }
      parsedPayload = raw as Record<string, unknown>;
    } catch {
      setPayloadErrors((prev) => ({ ...prev, [flag.key]: copy.admin.invalidJsonError }));
      return;
    }
    setPayloadErrors((prev) => {
      const next = { ...prev };
      delete next[flag.key];
      return next;
    });
    updateFlagMutation.mutate({
      key: flag.key,
      enabled: overrideEnabled ?? d.enabled,
      rollout_pct: d.rollout_pct,
      payload: parsedPayload,
    });
  }

  const pendingConfirmFlag = flagsQuery.data?.find((f) => f.key === confirmDisableKey) ?? null;

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-bold text-[var(--color-text)]">{copy.admin.flagsTitle}</h1>
        <p className="text-sm text-[var(--color-muted)]">{copy.admin.flagsSubtitle}</p>
      </header>

      {flagsQuery.isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : flagsQuery.isError ? (
        <ErrorState
          message={flagsQuery.error.message}
          onRetry={() => void flagsQuery.refetch()}
        />
      ) : (
        <ul className="space-y-4" data-testid="admin-flags-list">
          {(flagsQuery.data ?? []).map((flag) => {
            const d = getDraft(flag);
            return (
              <li
                key={flag.key}
                data-testid={`flag-row-${flag.key}`}
                className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-semibold text-sm text-[var(--color-text)]">
                      {flag.key}
                    </span>
                    <Badge tone={flag.enabled ? "info" : "warn"}>
                      {flag.enabled ? "enabled" : "disabled"}
                    </Badge>
                  </div>
                  <Button
                    type="button"
                    variant={flag.enabled ? "danger" : "primary"}
                    onClick={() => {
                      if (flag.enabled) {
                        setConfirmDisableKey(flag.key);
                      } else {
                        setDrafts((prev) => ({
                          ...prev,
                          [flag.key]: { ...d, enabled: true },
                        }));
                        saveFlag(flag, true);
                      }
                    }}
                  >
                    {flag.enabled ? "Disable" : "Enable"}
                  </Button>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <Input
                    label={`${copy.admin.rolloutLabel} (${flag.key})`}
                    type="number"
                    min={0}
                    max={100}
                    value={d.rollout_pct}
                    onChange={(e) => {
                      const val = Math.max(0, Math.min(100, Number(e.target.value) || 0));
                      setDrafts((prev) => ({ ...prev, [flag.key]: { ...d, rollout_pct: val } }));
                    }}
                  />
                  <div className="sm:col-span-2">
                    <Input
                      label={`${copy.admin.payloadLabel} (${flag.key})`}
                      value={d.payloadText}
                      error={payloadErrors[flag.key]}
                      onChange={(e) => {
                        setDrafts((prev) => ({
                          ...prev,
                          [flag.key]: { ...d, payloadText: e.target.value },
                        }));
                      }}
                    />
                  </div>
                </div>

                <Button
                  type="button"
                  variant="secondary"
                  disabled={updateFlagMutation.isPending}
                  onClick={() => saveFlag(flag)}
                >
                  {copy.admin.saveFlagCta} ({flag.key})
                </Button>
              </li>
            );
          })}
        </ul>
      )}

      <Dialog
        open={Boolean(confirmDisableKey)}
        onOpenChange={(open) => {
          if (!open) setConfirmDisableKey(null);
        }}
        title={copy.admin.killSwitchConfirmTitle}
        description={
          confirmDisableKey
            ? `${confirmDisableKey}: ${copy.admin.killSwitchConfirmDescription}`
            : undefined
        }
      >
        <div className="flex flex-wrap justify-end gap-2">
          <Button
            type="button"
            variant="secondary"
            onClick={() => setConfirmDisableKey(null)}
          >
            {copy.admin.cancelCta}
          </Button>
          <Button
            type="button"
            variant="danger"
            onClick={() => {
              if (pendingConfirmFlag) {
                const d = getDraft(pendingConfirmFlag);
                setDrafts((prev) => ({
                  ...prev,
                  [pendingConfirmFlag.key]: { ...d, enabled: false },
                }));
                saveFlag(pendingConfirmFlag, false);
              }
              setConfirmDisableKey(null);
            }}
          >
            {copy.admin.killSwitchConfirmAction}
          </Button>
        </div>
      </Dialog>
    </div>
  );
}
