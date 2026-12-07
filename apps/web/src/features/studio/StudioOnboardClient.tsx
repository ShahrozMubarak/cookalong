"use client";

import { useRouter } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { copy, ROUTES } from "@cookalong/config";
import { Button, Input, useToast } from "@cookalong/ui";
import { sessionKeys } from "@/lib/query-keys";
import { useSession } from "@/lib/session";
import { uploadImageStub } from "@/lib/uploadStub";

export function StudioOnboardClient() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { notify } = useToast();
  const { user } = useSession();

  const [channelName, setChannelName] = useState(
    user?.display_name ? `${user.display_name} Kitchen` : "",
  );
  const [bio, setBio] = useState("");
  const [bannerMediaId, setBannerMediaId] = useState<string | null>(null);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const [acceptedRules, setAcceptedRules] = useState(false);

  const onboardMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/v1/creators/onboard", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          channel_name: channelName.trim(),
          bio: bio.trim(),
          banner_media_id: bannerMediaId,
        }),
      });
      if (!res.ok) throw new Error("Onboarding failed.");
      return res.json();
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: sessionKeys.me() });
      router.push(ROUTES.studio);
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
    setBannerMediaId(res.mediaId);
  };

  return (
    <main className="mx-auto max-w-2xl p-6 space-y-6 text-sm">
      <header className="space-y-2 border-b border-[var(--ui-border)] pb-4">
        <h1 className="text-2xl font-semibold">{copy.studio.onboardTitle}</h1>
        <p className="text-[var(--ui-muted)]">{copy.studio.onboardLead}</p>
      </header>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!channelName.trim() || !acceptedRules || onboardMutation.isPending) return;
          onboardMutation.mutate();
        }}
        className="space-y-4"
      >
        <Input
          label={copy.studio.channelNameLabel}
          value={channelName}
          onChange={(e) => setChannelName(e.target.value)}
          placeholder="e.g. Amina's Voice Kitchen"
          required
        />

        <label className="block space-y-1">
          <span className="font-medium">{copy.studio.channelBioLabel}</span>
          <textarea
            rows={3}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            className="w-full border border-[var(--ui-border)] bg-[var(--ui-bg)] p-2"
            placeholder="Tell listeners what dishes you love to cook."
          />
        </label>

        <label className="block space-y-1">
          <span className="font-medium">{copy.studio.avatarLabel}</span>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="block text-xs"
            onChange={(e) => void handleAvatarChange(e.target.files?.[0])}
          />
          {avatarError ? <p role="alert" className="text-xs text-red-600">{avatarError}</p> : null}
          {bannerMediaId ? (
            <p className="text-xs text-[var(--ui-muted)]">{`Uploaded (${bannerMediaId.slice(0, 8)}…)`}</p>
          ) : null}
        </label>

        <label className="flex items-start gap-2 border border-[var(--ui-border)] p-3">
          <input
            type="checkbox"
            checked={acceptedRules}
            onChange={(e) => setAcceptedRules(e.target.checked)}
            className="mt-1"
          />
          <span>{copy.studio.rulesCheckboxLabel}</span>
        </label>

        <Button
          type="submit"
          disabled={!channelName.trim() || !acceptedRules || onboardMutation.isPending}
        >
          {copy.studio.onboardSubmit}
        </Button>
      </form>
    </main>
  );
}
