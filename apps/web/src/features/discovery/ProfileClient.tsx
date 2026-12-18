"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { copy, ROUTES } from "@cookalong/config";
import { Badge, Button, EmptyState, ErrorState, Skeleton, Tabs, useToast } from "@cookalong/ui";
import { SpiceJar, StickerPeel } from "@/components/delight";
import { RecipeCard, type RecipeCardItem } from "@/components/RecipeCard";
import { isOpenAccessTesting } from "@/lib/open-access";
import { profileKeys } from "@/lib/query-keys";
import { useSession } from "@/lib/session";

interface PublicUserProfile {
  id: string;
  handle: string;
  display_name: string;
  bio: string;
  country: string | null;
  role: string;
  followers_count: number;
  following_count: number;
  creator: { channel_name: string; verified: boolean } | null;
}

export function ProfileClient({ handle }: { handle: string }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { notify } = useToast();
  const { user: currentUser, status: sessionStatus } = useSession();

  const [following, setFollowing] = useState(false);

  const profileQuery = useQuery({
    queryKey: profileKeys.detail(handle),
    queryFn: async () => {
      const res = await fetch(`/api/v1/users/${encodeURIComponent(handle)}`, {
        credentials: "include",
      });
      if (!res.ok) throw new Error("Profile not found");
      return (await res.json()) as PublicUserProfile;
    },
  });

  const profile = profileQuery.data;
  const isSelf = Boolean(currentUser && profile && currentUser.id === profile.id);

  const recipesQuery = useQuery({
    queryKey: profileKeys.recipes(profile?.id ?? ""),
    enabled: Boolean(profile?.id),
    queryFn: async () => {
      const res = await fetch(
        `/api/v1/creators/${encodeURIComponent(profile!.id)}/recipes`,
        { credentials: "include" },
      );
      if (!res.ok) return { data: [] as RecipeCardItem[] };
      return (await res.json()) as { data: RecipeCardItem[] };
    },
  });

  const cookbooksQuery = useQuery({
    queryKey: profileKeys.cookbooks(handle),
    enabled: Boolean(profile),
    queryFn: async () => {
      const res = await fetch(`/api/v1/users/${encodeURIComponent(handle)}/cookbooks`, {
        credentials: "include",
      });
      if (!res.ok) return { data: [] as Array<{ id: string; title: string; recipes_count: number }> };
      return (await res.json()) as { data: Array<{ id: string; title: string; recipes_count: number }> };
    },
  });

  const handleToggleFollow = async () => {
    if (!profile) return;
    if (sessionStatus !== "authed" && !isOpenAccessTesting()) {
      router.push(`${ROUTES.login}?returnTo=${encodeURIComponent(`/u/${profile.handle}`)}`);
      return;
    }
    const prev = following;
    setFollowing(!prev);
    const res = await fetch(`/api/v1/users/${encodeURIComponent(profile.id)}/follow`, {
      method: prev ? "DELETE" : "POST",
      credentials: "include",
    }).catch(() => null);
    if (!res?.ok) {
      setFollowing(prev);
      notify({ title: copy.errors.unknown, tone: "error" });
      return;
    }
    void queryClient.invalidateQueries({ queryKey: profileKeys.detail(handle) });
  };

  const handleReport = async () => {
    if (!profile) return;
    if (sessionStatus !== "authed" && !isOpenAccessTesting()) {
      router.push(`${ROUTES.login}?returnTo=${encodeURIComponent(`/u/${profile.handle}`)}`);
      return;
    }
    await fetch("/api/v1/reports", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({
        target_kind: "user",
        target_id: profile.id,
        reason: "Profile reported",
      }),
    }).catch(() => null);
    notify({ title: copy.recipe.reportedToast, tone: "info" });
  };

  const handleShare = async () => {
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(window.location.href).catch(() => undefined);
    }
    notify({ title: copy.recipe.linkCopied, tone: "success" });
  };

  if (profileQuery.isPending) {
    return (
      <main className="mx-auto max-w-5xl p-6 space-y-4">
        <Skeleton className="h-32 w-full" />
      </main>
    );
  }

  if (profileQuery.isError || !profile) {
    return (
      <main className="mx-auto max-w-5xl p-6">
        <ErrorState message="Profile could not be loaded." />
      </main>
    );
  }

  const initials = profile.display_name
    .split(" ")
    .map((p) => p[0] ?? "")
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <main className="mx-auto max-w-5xl p-6 space-y-6">
      <header className="border border-[var(--ui-border)] p-6 flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-4">
          <div
            aria-hidden="true"
            className="h-14 w-14 flex items-center justify-center border border-[var(--ui-border)] bg-[var(--ui-surface)] font-semibold"
          >
            {initials}
          </div>
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-semibold">{profile.display_name}</h1>
              {profile.creator?.verified ? (
                <Badge tone="info">{copy.profile.verifiedCreator}</Badge>
              ) : null}
            </div>
            <div className="text-sm text-[var(--ui-muted)]">{`@${profile.handle}`}</div>
            {profile.creator?.channel_name ? (
              <div className="text-xs font-medium">{profile.creator.channel_name}</div>
            ) : null}
            <p className="text-sm pt-1">{profile.bio}</p>
            <div className="text-xs text-[var(--ui-muted)] flex gap-3 pt-1">
              <span>{`${profile.followers_count} ${copy.profile.followersLabel}`}</span>
              <span>{`${profile.following_count} ${copy.profile.followingLabel}`}</span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isSelf ? (
            <>
              <Link
                href="/settings/profile"
                className="ui-touch-target inline-flex items-center border border-[var(--ui-border)] px-3 text-sm font-medium"
              >
                {copy.profile.editProfile}
              </Link>
              <Link
                href={ROUTES.studio}
                className="ui-touch-target inline-flex items-center border border-[var(--ui-border)] px-3 text-sm font-medium"
              >
                {copy.profile.studioShortcut}
              </Link>
            </>
          ) : (
            <Button
              type="button"
              variant={following ? "primary" : "secondary"}
              aria-pressed={following}
              onClick={() => void handleToggleFollow()}
            >
              {following ? copy.profile.following : copy.profile.follow}
            </Button>
          )}
          <Button type="button" variant="ghost" onClick={() => void handleShare()}>
            {copy.recipe.share}
          </Button>
          {!isSelf ? (
            <Button type="button" variant="ghost" onClick={() => void handleReport()}>
              {copy.profile.reportUser}
            </Button>
          ) : null}
        </div>
      </header>

      <section
        aria-label={copy.delight.spiceJarTitle}
        className="flex flex-wrap items-center gap-6 rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-4"
      >
        <SpiceJar totalCooks={(recipesQuery.data?.data?.length ?? 0) + 10} playPinch={false} size={88} />
        <StickerPeel
          id="milestone-10"
          title="First 10 cooks"
          subtitle={copy.delight.stickerPeeledLabel}
          tone="butter"
        />
      </section>

      <Tabs
        defaultValue="recipes"
        items={[
          {
            value: "recipes",
            label: copy.profile.recipesTab,
            content:
              (recipesQuery.data?.data?.length ?? 0) > 0 ? (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 pt-2">
                  {recipesQuery.data!.data.map((r) => (
                    <RecipeCard key={r.id} recipe={r} />
                  ))}
                </div>
              ) : (
                <EmptyState title={copy.profile.noRecipes} />
              ),
          },
          {
            value: "cookbooks",
            label: copy.profile.cookbooksTab,
            content:
              (cookbooksQuery.data?.data?.length ?? 0) > 0 ? (
                <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 pt-2">
                  {cookbooksQuery.data!.data.map((cb) => (
                    <li key={cb.id} className="border border-[var(--ui-border)] p-4">
                      <Link href={`/c/${cb.id}`} className="font-semibold underline">
                        {cb.title}
                      </Link>
                      <div className="text-xs text-[var(--ui-muted)]">{`${cb.recipes_count} recipes`}</div>
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState title={copy.profile.noCookbooks} />
              ),
          },
          {
            value: "cooked",
            label: copy.profile.cookedTab,
            content: <EmptyState title={copy.profile.noCookedPosts} />,
          },
        ]}
      />
    </main>
  );
}
