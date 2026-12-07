"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useId, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { copy, ROUTES } from "@cookalong/config";
import { Badge, Button, Menu, Sheet, SkipLink, useToast } from "@cookalong/ui";
import {
  applyWaitingServiceWorkerUpdate,
  isIosDevice,
  promptInstallApp,
} from "@/components/PwaRuntime";
import { UploadManagerSheet } from "@/components/UploadManagerSheet";
import { getApiClient } from "@/lib/api";
import { computeRemainingMs, formatTimerMs } from "@/lib/cooking/timers";
import { mapApiError } from "@/lib/errors";
import { syncMockSessionCookie } from "@/lib/mock-session-cookie";
import {
  notificationsKeys,
  searchKeys,
  sessionKeys,
  studioKeys,
} from "@/lib/query-keys";
import { useSession } from "@/lib/session";
import { useCookingStore } from "@/stores/cookingStore";
import { useOfflineStore } from "@/stores/offlineStore";
import { usePlayerStore } from "@/stores/playerStore";
import { useRecorderStore } from "@/stores/recorderStore";
import { useUiStore } from "@/stores/uiStore";

const STUDIO_NAV = [
  { href: ROUTES.studio, label: "Overview" },
  { href: "/studio/recipes", label: "Recipes" },
  { href: ROUTES.studioNewRecipe, label: "New recipe" },
  { href: "/studio/inbox", label: "Inbox" },
  { href: "/studio/insights", label: "Insights" },
  { href: "/studio/ai", label: "AI credits" },
  { href: "/studio/settings", label: "Settings" },
];

const SETTINGS_NAV = [
  { href: "/settings/profile", label: "Profile" },
  { href: "/settings/preferences", label: "Preferences" },
  { href: "/settings/accessibility", label: "Accessibility" },
  { href: "/settings/notifications", label: "Notifications" },
  { href: "/settings/devices", label: "Devices" },
  { href: "/settings/privacy", label: "Privacy" },
];

const ADMIN_NAV = [
  { href: ROUTES.adminFlags, label: "Flags" },
  { href: ROUTES.adminCosts, label: "Costs" },
  { href: ROUTES.adminMetrics, label: "Metrics" },
  { href: ROUTES.mod, label: "Moderation" },
];

function getSectionNav(pathname: string) {
  if (pathname.startsWith("/studio")) {
    return { label: copy.shell.studioNavLabel, items: STUDIO_NAV };
  }
  if (pathname.startsWith("/settings")) {
    return { label: copy.shell.settingsNavLabel, items: SETTINGS_NAV };
  }
  if (pathname.startsWith("/admin") || pathname.startsWith("/mod")) {
    return { label: copy.shell.adminNavLabel, items: ADMIN_NAV };
  }
  return null;
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? "/";
  const router = useRouter();
  const queryClient = useQueryClient();
  const { notify } = useToast();
  const { user, status, role, credits, clearSession } = useSession();
  const isAuthenticated = status === "authed" && user !== null;
  const isCreator = role === "creator" || role === "admin";
  const isModerator = role === "moderator" || role === "admin";
  const isAdmin = role === "admin";
  const searchId = useId();

  const online = useOfflineStore((s) => s.online);
  const swUpdateWaiting = useOfflineStore((s) => s.swUpdateWaiting);
  const installPromptAvailable = useOfflineStore((s) => s.installPromptAvailable);
  const cookingSessionId = useCookingStore((s) => s.sessionId);
  const cookingRecipeId = useCookingStore((s) => s.recipeId);
  const cookingTimers = useCookingStore((s) => s.timers);
  const recorderStatus = useRecorderStore((s) => s.status);
  const [timerNowMs, setTimerNowMs] = useState(() => Date.now());

  const playerRecipeId = usePlayerStore((s) => s.recipeId);
  const playerTitle = usePlayerStore((s) => s.recipeTitle);
  const playerStepIndex = usePlayerStore((s) => s.stepIndex);
  const playerTotalSteps = usePlayerStore((s) => s.totalSteps);
  const playerPlaying = usePlayerStore((s) => s.playing);
  const setPlayerPlaying = usePlayerStore((s) => s.setPlaying);
  const setPlayerStepIndex = usePlayerStore((s) => s.setStepIndex);
  const closePlayer = usePlayerStore((s) => s.closePlayer);

  const installSheetOpen = useUiStore((s) => s.installSheetOpen);
  const setInstallSheetOpen = useUiStore((s) => s.setInstallSheetOpen);

  const [searchValue, setSearchValue] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [installDismissed, setInstallDismissed] = useState(false);
  const [resendingEmail, setResendingEmail] = useState(false);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const bypassShell =
    pathname === ROUTES.home ||
    pathname.startsWith("/cook/") ||
    (pathname.startsWith("/dawat/") && pathname.endsWith("/run"));

  const hasRunningTimers = cookingTimers.some((t) => t.pausedRemainingMs === null);
  useEffect(() => {
    if (bypassShell || !hasRunningTimers) return;
    const interval = setInterval(() => setTimerNowMs(Date.now()), 1000);
    return () => clearInterval(interval);
  }, [bypassShell, hasRunningTimers]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(searchValue.trim());
    }, 180);
    return () => clearTimeout(timer);
  }, [searchValue]);

  useEffect(() => {
    if (bypassShell) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === "input" || tag === "textarea" || tag === "select" || target?.isContentEditable) {
        return;
      }
      event.preventDefault();
      searchInputRef.current?.focus();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [bypassShell]);

  const suggestQuery = useQuery({
    queryKey: searchKeys.suggest(debouncedQuery),
    enabled: !bypassShell && debouncedQuery.length >= 2,
    staleTime: 30_000,
    queryFn: async () => {
      const api = getApiClient();
      const res = await api.GET("/v1/search/suggest", {
        params: { query: { q: debouncedQuery, limit: 6 } },
      });
      return res.data?.suggestions ?? [];
    },
  });

  const notificationsQuery = useQuery({
    queryKey: notificationsKeys.list(),
    enabled: !bypassShell && isAuthenticated,
    staleTime: 60_000,
    queryFn: async () => {
      const api = getApiClient();
      const res = await api.GET("/v1/notifications", {
        params: { query: { limit: 1 } },
      });
      return res.data?.unread_count ?? 0;
    },
  });

  const creditsQuery = useQuery({
    queryKey: studioKeys.aiUsage(),
    enabled: !bypassShell && isAuthenticated && isCreator,
    staleTime: 60_000,
    queryFn: async () => {
      const api = getApiClient();
      const res = await api.GET("/v1/me/ai/credits");
      return res.data?.balance ?? credits ?? 0;
    },
  });

  const accountMenuItems = useMemo(() => {
    if (!user) return [];
    const items: Array<{ label: string; onSelect: () => void }> = [
      { label: copy.accountMenu.profile, onSelect: () => router.push(`/u/${user.handle}`) },
      { label: copy.accountMenu.saved, onSelect: () => router.push(ROUTES.saved) },
      { label: copy.accountMenu.cookbooks, onSelect: () => router.push(ROUTES.cookbooks) },
      { label: copy.accountMenu.history, onSelect: () => router.push(ROUTES.history) },
      { label: copy.accountMenu.downloads, onSelect: () => router.push(ROUTES.downloads) },
      { label: copy.accountMenu.lists, onSelect: () => router.push(ROUTES.lists) },
    ];
    if (isCreator) {
      items.push({ label: copy.accountMenu.studio, onSelect: () => router.push(ROUTES.studio) });
    }
    items.push({
      label: copy.accountMenu.settings,
      onSelect: () => router.push("/settings/profile"),
    });
    if (isModerator) {
      items.push({ label: copy.accountMenu.moderation, onSelect: () => router.push(ROUTES.mod) });
    }
    if (isAdmin) {
      items.push({ label: copy.accountMenu.admin, onSelect: () => router.push(ROUTES.adminFlags) });
    }
    if (installPromptAvailable || isIosDevice()) {
      items.push({
        label: copy.shell.installApp,
        onSelect: () => {
          if (installPromptAvailable) {
            void promptInstallApp();
          } else {
            setInstallSheetOpen(true);
          }
        },
      });
    }
    items.push({
      label: copy.auth.signOut,
      onSelect: () => {
        void (async () => {
          await getApiClient().POST("/v1/auth/logout");
          syncMockSessionCookie(null);
          clearSession();
          await queryClient.invalidateQueries({ queryKey: sessionKeys.me() });
          router.push(ROUTES.login);
        })();
      },
    });
    return items;
  }, [
    user,
    isCreator,
    isModerator,
    isAdmin,
    installPromptAvailable,
    router,
    clearSession,
    queryClient,
    setInstallSheetOpen,
  ]);

  if (bypassShell) {
    return <>{children}</>;
  }

  const handleSearchSubmit = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = searchValue.trim();
    setSearchOpen(false);
    router.push(trimmed ? `${ROUTES.search}?q=${encodeURIComponent(trimmed)}` : ROUTES.search);
  };

  const handleResendVerification = async () => {
    if (!user?.email || resendingEmail) return;
    setResendingEmail(true);
    try {
      const response = await fetch("/api/v1/auth/resend-verification", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ email: user.email }),
      });
      if (!response.ok) {
        const mapped = mapApiError({ status: response.status });
        notify({ title: mapped.message, tone: "error" });
        return;
      }
      notify({ title: "Verification email sent", tone: "success" });
    } catch {
      notify({ title: copy.errors.offline, tone: "error" });
    } finally {
      setResendingEmail(false);
    }
  };

  const sectionNav = getSectionNav(pathname);
  const unreadCount = notificationsQuery.data ?? 0;
  const creditsBalance = creditsQuery.data ?? credits ?? undefined;
  const canPromptSwUpdate =
    swUpdateWaiting && cookingSessionId === null && recorderStatus !== "recording";
  const showInstallBanner = installPromptAvailable && !installDismissed;
  const suggestions = suggestQuery.data ?? [];

  return (
    <div className="min-h-screen flex flex-col bg-[var(--ui-bg)] text-[var(--ui-fg)]">
      <SkipLink href="#main-content" label={copy.shell.skipToMain} />

      <header className="border-b border-[var(--ui-border)] bg-[var(--ui-bg)]">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2">
          <div className="flex items-center gap-4">
            <Link href={`${ROUTES.home}?landing=1`} className="font-semibold tracking-tight">
              {copy.brandName}
            </Link>
            <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-3 text-sm">
              <Link href={ROUTES.feed} prefetch={false}>{copy.nav.home}</Link>
              <Link href={ROUTES.explore}>{copy.nav.explore}</Link>
              <Link href={ROUTES.trending}>{copy.nav.trending}</Link>
              <Link href={ROUTES.fridge}>{copy.nav.fridge}</Link>
            </nav>
          </div>

          <div className="relative flex-1 max-w-md">
            <form onSubmit={handleSearchSubmit} role="search" className="flex items-center gap-1">
              <label htmlFor={searchId} className="ui-sr-only">
                {copy.shell.searchLabel}
              </label>
              <input
                id={searchId}
                ref={searchInputRef}
                role="combobox"
                aria-autocomplete="list"
                value={searchValue}
                onChange={(e) => {
                  setSearchValue(e.target.value);
                  setSearchOpen(true);
                }}
                onFocus={() => setSearchOpen(true)}
                onBlur={() => setTimeout(() => setSearchOpen(false), 150)}
                placeholder={copy.nav.searchPlaceholder}
                aria-expanded={searchOpen && suggestions.length > 0}
                aria-controls="global-search-suggestions"
                autoComplete="off"
                className="ui-touch-target w-full border border-[var(--ui-border)] bg-[var(--ui-bg)] px-3 py-2 text-sm"
              />
              {searchValue ? (
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => {
                    setSearchValue("");
                    setSearchOpen(false);
                  }}
                >
                  {copy.shell.clearSearch}
                </Button>
              ) : null}
            </form>

            {searchOpen && debouncedQuery.length >= 2 && suggestions.length > 0 ? (
              <ul
                id="global-search-suggestions"
                role="listbox"
                aria-label="Search suggestions"
                className="absolute left-0 right-0 top-full z-40 mt-1 border border-[var(--ui-border)] bg-[var(--ui-bg)] p-1 text-sm"
              >
                {suggestions.map((item) => {
                  const target =
                    item.slug && item.type === "recipe"
                      ? `/r/${item.slug}`
                      : `${ROUTES.search}?q=${encodeURIComponent(item.text)}`;
                  return (
                    <li key={`${item.type}-${item.id ?? item.text}`} role="option" aria-selected={false}>
                      <Link
                        href={target}
                        onMouseDown={(e) => {
                          e.preventDefault();
                          setSearchOpen(false);
                          router.push(target);
                        }}
                        className="flex min-h-[44px] items-center justify-between px-3 py-1.5"
                      >
                        <span>{item.text}</span>
                        <span className="text-xs text-[var(--ui-muted)]">{item.type}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            ) : null}
          </div>

          <div className="flex items-center gap-2">
            <div className="hidden md:flex items-center gap-2">
              <Link href={ROUTES.studioNewRecipe} prefetch={false} className="ui-touch-target px-2 text-sm inline-flex items-center">
                {copy.nav.create}
              </Link>
              <Link href={ROUTES.downloads} prefetch={false} className="ui-touch-target px-2 text-sm inline-flex items-center">
                {copy.nav.downloads}
              </Link>
              {isAuthenticated && isCreator && creditsBalance !== undefined ? (
                <Link href="/studio/ai" prefetch={false} aria-label={copy.shell.creditsLabel}>
                  <Badge>{`${copy.shell.creditsLabel}: ${creditsBalance}`}</Badge>
                </Link>
              ) : null}
            </div>

            {isAuthenticated ? (
              <Link
                href={ROUTES.notifications}
                prefetch={false}
                aria-label={`${copy.nav.notifications}${unreadCount > 0 ? ` (${unreadCount})` : ""}`}
                className="ui-touch-target inline-flex items-center gap-1 px-2 text-sm"
              >
                <span>{copy.nav.notifications}</span>
                {unreadCount > 0 ? <Badge>{unreadCount}</Badge> : null}
              </Link>
            ) : (
              <Link href={ROUTES.login} className="ui-touch-target inline-flex items-center px-3 text-sm underline">
                {copy.nav.login}
              </Link>
            )}

            {isAuthenticated && user ? (
              <div className="hidden md:block">
                <Menu
                  trigger={
                    <Button type="button" variant="secondary" aria-label={copy.shell.accountMenuLabel}>
                      {user.display_name || user.handle}
                    </Button>
                  }
                  items={accountMenuItems}
                />
              </div>
            ) : null}
          </div>
        </div>
      </header>

      <div aria-live="polite" className="space-y-1">
        {!online ? (
          <div
            role="status"
            className="border-b border-[var(--ui-border)] bg-[var(--ui-surface)] px-4 py-2 text-sm flex flex-wrap items-center justify-between gap-2"
          >
            <span>{copy.common.offlineNotice}</span>
            <Link href={ROUTES.downloads} className="underline">
              {copy.shell.offlineBannerLink}
            </Link>
          </div>
        ) : null}

        {canPromptSwUpdate ? (
          <div
            role="status"
            className="border-b border-[var(--ui-border)] bg-[var(--ui-surface)] px-4 py-2 text-sm flex flex-wrap items-center justify-between gap-2"
          >
            <span>{copy.shell.updateAvailable}</span>
            <Button type="button" onClick={() => applyWaitingServiceWorkerUpdate()}>
              {copy.shell.reloadToUpdate}
            </Button>
          </div>
        ) : null}

        {user && !user.email_verified ? (
          <div
            role="status"
            className="border-b border-[var(--ui-border)] bg-[var(--ui-surface)] px-4 py-2 text-sm flex flex-wrap items-center justify-between gap-2"
          >
            <span>{copy.auth.unverifiedNotice}</span>
            <Button
              type="button"
              variant="secondary"
              disabled={resendingEmail}
              onClick={handleResendVerification}
            >
              {copy.auth.resendCta}
            </Button>
          </div>
        ) : null}

        {showInstallBanner ? (
          <div
            role="status"
            className="border-b border-[var(--ui-border)] bg-[var(--ui-surface)] px-4 py-2 text-sm flex flex-wrap items-center justify-between gap-2"
          >
            <span>{copy.brandName}</span>
            <div className="flex items-center gap-2">
              <Button type="button" onClick={() => void promptInstallApp()}>
                {copy.shell.installApp}
              </Button>
              <Button type="button" variant="ghost" onClick={() => setInstallDismissed(true)}>
                {copy.shell.closePlayer}
              </Button>
            </div>
          </div>
        ) : null}
      </div>

      <div className="mx-auto flex w-full max-w-6xl flex-1 gap-6">
        {sectionNav ? (
          <aside className="hidden md:block w-52 shrink-0 border-r border-[var(--ui-border)] p-4">
            <nav aria-label={sectionNav.label} className="flex flex-col gap-1 text-sm">
              {sectionNav.items.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={pathname === item.href ? "page" : undefined}
                  className="ui-touch-target inline-flex items-center px-2 py-1.5"
                >
                  {item.label}
                </Link>
              ))}
            </nav>
          </aside>
        ) : null}

        <div id="main-content" tabIndex={-1} className="min-w-0 flex-1 pb-24 md:pb-8">
          {children}
        </div>
      </div>

      {playerRecipeId || (cookingRecipeId && cookingTimers.length > 0) ? (
        <aside
          aria-label={copy.shell.miniPlayerLabel}
          className="fixed bottom-14 left-2 right-2 z-30 border border-[var(--ui-border)] bg-[var(--ui-bg)] p-3 text-sm md:bottom-4 md:left-4 md:right-auto md:w-96"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="truncate font-medium">{playerTitle ?? copy.brandName}</div>
              <div className="text-xs text-[var(--ui-muted)]">
                {`Step ${playerStepIndex + 1} / ${Math.max(1, playerTotalSteps)}`}
              </div>
              {cookingTimers.length > 0 ? (
                <div className="mt-1 flex flex-wrap gap-1">
                  {cookingTimers.map((t) => (
                    <Badge key={t.id} tone="info">
                      {`${t.label}: ${formatTimerMs(computeRemainingMs(t, timerNowMs))}`}
                    </Badge>
                  ))}
                </div>
              ) : null}
            </div>
            <div className="flex items-center gap-1">
              {playerRecipeId ? (
                <>
                  <Button type="button" variant="secondary" onClick={() => setPlayerPlaying(!playerPlaying)}>
                    {playerPlaying ? copy.shell.pauseAudio : copy.shell.playAudio}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() =>
                      setPlayerStepIndex(
                        Math.min(Math.max(0, playerTotalSteps - 1), playerStepIndex + 1),
                      )
                    }
                  >
                    {copy.shell.nextStep}
                  </Button>
                </>
              ) : null}
              <Link
                href={`/cook/${playerRecipeId ?? cookingRecipeId}`}
                className="ui-touch-target inline-flex items-center px-2 underline"
              >
                {copy.shell.openCookingMode}
              </Link>
              <Button type="button" variant="ghost" onClick={() => closePlayer()}>
                {copy.shell.closePlayer}
              </Button>
            </div>
          </div>
        </aside>
      ) : null}

      <nav
        aria-label={copy.shell.mobileNavLabel}
        className="fixed bottom-0 left-0 right-0 z-30 grid grid-cols-5 border-t border-[var(--ui-border)] bg-[var(--ui-bg)] text-xs md:hidden"
      >
        <Link href={ROUTES.feed} prefetch={false} className="ui-touch-target flex items-center justify-center">
          {copy.nav.home}
        </Link>
        <Link href={ROUTES.explore} className="ui-touch-target flex items-center justify-center">
          {copy.nav.explore}
        </Link>
        <Link
          href={isAuthenticated ? ROUTES.studioNewRecipe : `${ROUTES.login}?returnTo=${encodeURIComponent(ROUTES.studioNewRecipe)}`}
          prefetch={false}
          className="ui-touch-target flex items-center justify-center font-semibold"
        >
          {`+${copy.nav.create}`}
        </Link>
        <Link href={ROUTES.saved} prefetch={false} className="ui-touch-target flex items-center justify-center">
          {copy.nav.saved}
        </Link>
        <Link
          href={isAuthenticated ? "/settings/profile" : ROUTES.login}
          prefetch={false}
          className="ui-touch-target flex items-center justify-center"
        >
          {copy.nav.me}
        </Link>
      </nav>

      <Sheet
        open={installSheetOpen}
        onOpenChange={setInstallSheetOpen}
        title={copy.shell.iosInstallTitle}
      >
        <ol className="list-decimal pl-5 space-y-2 text-sm">
          {copy.shell.iosInstallSteps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      </Sheet>

      <UploadManagerSheet />
    </div>
  );
}
