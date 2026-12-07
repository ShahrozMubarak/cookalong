"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { copy } from "@cookalong/config";
import { Button, Input, Skeleton, useToast } from "@cookalong/ui";
import { sessionKeys } from "@/lib/query-keys";
import { useSession } from "@/lib/session";
import { uploadImageStub } from "@/lib/uploadStub";

interface MeProfile {
  id: string;
  handle: string;
  display_name: string;
  bio?: string;
  country?: string | null;
  avatar_media_id?: string | null;
}

export function SettingsProfileClient() {
  const queryClient = useQueryClient();
  const { notify } = useToast();
  const { user, status: sessionStatus } = useSession();

  const me = user as MeProfile | null;
  const [handle, setHandle] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [bio, setBio] = useState("");
  const [country, setCountry] = useState("PK");
  const [avatarMediaId, setAvatarMediaId] = useState<string | null>(null);
  const [avatarError, setAvatarError] = useState<string | null>(null);

  useEffect(() => {
    if (!me) return;
    setHandle(me.handle ?? "");
    setDisplayName(me.display_name ?? "");
    setBio(me.bio ?? "Cooking along by voice every evening.");
    setCountry(me.country ?? "PK");
    setAvatarMediaId(me.avatar_media_id ?? null);
  }, [me]);

  const trimmedHandle = handle.trim();
  const handleChanged = Boolean(me && trimmedHandle && trimmedHandle !== me.handle);

  const handleAvailQuery = useQuery({
    queryKey: ["users", "handle-available", trimmedHandle],
    enabled: handleChanged && trimmedHandle.length >= 3,
    queryFn: async () => {
      const res = await fetch(
        `/api/v1/users/handle-available?handle=${encodeURIComponent(trimmedHandle)}`,
        { credentials: "include" },
      );
      if (!res.ok) return { available: false };
      return (await res.json()) as { available: boolean };
    },
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/v1/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          handle: trimmedHandle,
          display_name: displayName.trim(),
          bio: bio.trim(),
          country: country.trim() || null,
          avatar_media_id: avatarMediaId,
        }),
      });
      if (!res.ok) throw new Error("Profile update failed.");
    },
    onSuccess: () => {
      notify({ title: copy.settings.profileSaved, tone: "success" });
      void queryClient.invalidateQueries({ queryKey: sessionKeys.me() });
    },
    onError: () => notify({ title: copy.errors.unknown, tone: "error" }),
  });

  const handleAvatarChange = async (file: File | undefined) => {
    setAvatarError(null);
    if (!file) return;
    const res = await uploadImageStub(file);
    if (!res.ok) {
      setAvatarError(res.error);
      return;
    }
    setAvatarMediaId(res.mediaId);
  };

  if (sessionStatus === "loading") {
    return (
      <main className="mx-auto max-w-3xl p-6">
        <Skeleton className="h-48 w-full" />
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-3xl p-6 space-y-6">
      <header className="border-b border-[var(--ui-border)] pb-4">
        <h1 className="text-2xl font-semibold">{copy.settings.profileTitle}</h1>
      </header>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (handleChanged && handleAvailQuery.data && !handleAvailQuery.data.available) return;
          saveMutation.mutate();
        }}
        className="space-y-4 text-sm"
      >
        <div className="space-y-1">
          <Input
            label={copy.settings.handleLabel}
            value={handle}
            onChange={(e) => setHandle(e.target.value)}
            required
          />
          {handleChanged ? (
            <p className="text-xs text-[var(--ui-muted)]">
              {handleAvailQuery.isFetching
                ? copy.settings.handleChecking
                : handleAvailQuery.data?.available
                  ? copy.settings.handleAvailable
                  : copy.settings.handleTaken}
            </p>
          ) : null}
        </div>

        <Input
          label={copy.settings.displayNameLabel}
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
          required
        />

        <label className="block space-y-1">
          <span className="font-medium">{copy.settings.bioLabel}</span>
          <textarea
            rows={3}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            className="w-full border border-[var(--ui-border)] bg-[var(--ui-bg)] p-2"
          />
        </label>

        <Input
          label={copy.settings.countryLabel}
          value={country}
          onChange={(e) => setCountry(e.target.value)}
        />

        <label className="block space-y-1">
          <span className="font-medium">{copy.settings.avatarLabel}</span>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="block text-xs"
            onChange={(e) => void handleAvatarChange(e.target.files?.[0])}
          />
          {avatarError ? <p role="alert" className="text-xs text-red-600">{avatarError}</p> : null}
          {avatarMediaId ? (
            <p className="text-xs text-[var(--ui-muted)]">{`Avatar uploaded (${avatarMediaId.slice(0, 8)}…)`}</p>
          ) : null}
        </label>

        <Button
          type="submit"
          disabled={
            saveMutation.isPending ||
            Boolean(handleChanged && handleAvailQuery.data && !handleAvailQuery.data.available)
          }
        >
          {copy.settings.saveProfile}
        </Button>
      </form>
    </main>
  );
}
