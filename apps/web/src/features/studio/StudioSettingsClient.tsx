"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { copy } from "@cookalong/config";
import { Button, ErrorState, Input, Skeleton, useToast } from "@cookalong/ui";

interface CreatorProfile {
  channel_name: string;
  bio?: string;
  auto_approve_ai_images: boolean;
}

interface CalibrationRow {
  unit_code: string;
  grams: number;
}

export function StudioSettingsClient() {
  const queryClient = useQueryClient();
  const { notify } = useToast();

  const creatorQuery = useQuery({
    queryKey: ["studio", "creator-me"],
    queryFn: async () => {
      const res = await fetch("/api/v1/creators/me", { credentials: "include" });
      if (!res.ok) throw new Error("Failed to load studio settings.");
      return (await res.json()) as CreatorProfile;
    },
  });

  const calQuery = useQuery({
    queryKey: ["studio", "calibrations"],
    queryFn: async () => {
      const res = await fetch("/api/v1/creators/me/calibrations", { credentials: "include" });
      if (!res.ok) return { data: [] as CalibrationRow[] };
      return (await res.json()) as { data: CalibrationRow[] };
    },
  });

  const [channelName, setChannelName] = useState("");
  const [bio, setBio] = useState("");
  const [autoApproveAi, setAutoApproveAi] = useState(false);
  const [cals, setCals] = useState<CalibrationRow[]>([]);

  useEffect(() => {
    if (creatorQuery.data) {
      setChannelName(creatorQuery.data.channel_name);
      setBio(creatorQuery.data.bio ?? "");
      setAutoApproveAi(creatorQuery.data.auto_approve_ai_images);
    }
  }, [creatorQuery.data]);

  useEffect(() => {
    if (calQuery.data?.data) {
      setCals(calQuery.data.data);
    }
  }, [calQuery.data]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      const [cRes, calRes] = await Promise.all([
        fetch("/api/v1/creators/me", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({
            channel_name: channelName.trim(),
            bio: bio.trim(),
            auto_approve_ai_images: autoApproveAi,
          }),
        }),
        fetch("/api/v1/creators/me/calibrations", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ calibrations: cals }),
        }),
      ]);
      if (!cRes.ok || !calRes.ok) throw new Error("Save failed.");
    },
    onSuccess: () => {
      notify({ title: copy.studio.settingsSaved, tone: "success" });
      void queryClient.invalidateQueries({ queryKey: ["studio"] });
    },
    onError: () => notify({ title: copy.errors.unknown, tone: "error" }),
  });

  if (creatorQuery.isPending) {
    return (
      <main className="mx-auto max-w-3xl p-6">
        <Skeleton className="h-48 w-full" />
      </main>
    );
  }

  if (creatorQuery.isError) {
    return (
      <main className="mx-auto max-w-3xl p-6">
        <ErrorState message={copy.errors.unknown} onRetry={() => void creatorQuery.refetch()} />
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-3xl p-6 space-y-6 text-sm">
      <header className="border-b border-[var(--ui-border)] pb-4">
        <h1 className="text-2xl font-semibold">{copy.studio.settingsTitle}</h1>
      </header>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          saveMutation.mutate();
        }}
        className="space-y-5"
      >
        <Input
          label={copy.studio.channelNameLabel}
          value={channelName}
          onChange={(e) => setChannelName(e.target.value)}
          required
        />

        <label className="block space-y-1">
          <span className="font-medium">{copy.studio.channelBioLabel}</span>
          <textarea
            rows={3}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            className="w-full border border-[var(--ui-border)] bg-[var(--ui-bg)] p-2"
          />
        </label>

        <div className="border border-[var(--ui-border)] p-4 space-y-1">
          <label className="flex items-center justify-between gap-3">
            <span className="font-medium">{copy.studio.autoApproveAiLabel}</span>
            <input
              type="checkbox"
              checked={autoApproveAi}
              onChange={(e) => setAutoApproveAi(e.target.checked)}
            />
          </label>
          <p className="text-xs text-[var(--ui-muted)]">{copy.studio.autoApproveAiNote}</p>
        </div>

        <section className="border border-[var(--ui-border)] p-4 space-y-3">
          <h2 className="font-semibold">{copy.studio.calibrationsHeading}</h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {cals.map((row) => (
              <label key={row.unit_code} className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs">{row.unit_code}</span>
                <input
                  type="number"
                  min={1}
                  aria-label={`Grams for ${row.unit_code}`}
                  value={row.grams}
                  onChange={(e) =>
                    setCals((cur) =>
                      cur.map((x) =>
                        x.unit_code === row.unit_code
                          ? { ...x, grams: Number(e.target.value) || 1 }
                          : x,
                      ),
                    )
                  }
                  className="ui-touch-target w-24 border border-[var(--ui-border)] bg-[var(--ui-bg)] px-2"
                />
              </label>
            ))}
          </div>
        </section>

        <Button type="submit" disabled={saveMutation.isPending}>
          {copy.studio.saveSettings}
        </Button>
      </form>
    </main>
  );
}
