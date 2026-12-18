"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useId, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import {
  Bell,
  Flame,
  Refrigerator,
  Bookmark,
  Compass,
  Download,
  Home,
  PlusCircle,
  Search,
  User,
} from "lucide-react";
import { copy, ROUTES } from "@cookalong/config";
import { Badge, Button, Menu, Sheet, SkipLink, useToast } from "@cookalong/ui";
import {
  applyWaitingServiceWorkerUpdate,
  isIosDevice,
  promptInstallApp,
} from "@/components/PwaRuntime";
import { UploadManagerSheet } from "@/components/UploadManagerSheet";
import { LightSwitchCord } from "@/components/LightSwitchCord";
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
    <div className="min-h-screen flex flex-col bg-[var(--canvas)] text-[color:var(--text)] pb-24 lg:pb-0">
      <SkipLink href="#main-content" label={copy.shell.skipToMain} />

      <header className="sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--canvas-translucent)] backdrop-blur-lg backdrop-saturate-150">
        <div className="mx-auto flex max-w-[var(--content-max)] items-center justify-between gap-2 px-[var(--gutter-mobile)] py-2.5 md:px-[var(--gutter-tablet)] lg:px-[var(--gutter-desktop)]">
          <div className="flex items-center gap-3 shrink-0">
            <Link
              href={`${ROUTES.home}?landing=1`}
              className="whitespace-nowrap text-lg font-extrabold tracking-[-0.03em] text-[color:var(--text)]"
            >
              {copy.brandName}
            </Link>
            <nav aria-label="Primary navigation" className="hidden lg:flex items-center gap-3 text-sm font-semibold whitespace-nowrap">
              {[
                { href: ROUTES.feed, label: copy.nav.home, prefetch: false },
                { href: ROUTES.explore, label: copy.nav.explore, prefetch: undefined },
                { href: ROUTES.trending, label: copy.nav.trending, prefetch: undefined },
                { href: ROUTES.fridge, label: copy.nav.fridge, prefetch: undefined },
              ].map((navItem) => {
                const active = pathname === navItem.href || pathname.startsWith(`${navItem.href}/`);
                return (
                  <Link
                    key={navItem.href}
                    href={navItem.href}
                    prefetch={navItem.prefetch}
                    aria-current={active ? "page" : undefined}
                    className="inline-flex items-center gap-1.5 py-1 text-[color:var(--text)]"
                  >
                    <span>{navItem.label}</span>
                    {active ? (
                      <span aria-hidden="true" className="h-1 w-1 rounded-full bg-[var(--accent)]" />
                    ) : null}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="relative flex-1 min-w-[140px] max-w-md lg:min-w-[200px]">
            <form onSubmit={handleSearchSubmit} role="search" className="flex items-center gap-1.5">
              <label htmlFor={searchId} className="ui-sr-only">
                {copy.shell.searchLabel}
              </label>
              <div className="relative flex-1 min-w-0">
                <Search
                  aria-hidden="true"
                  strokeWidth={1.75}
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[color:var(--text)]"
                />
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
                  className="ui-touch-target w-full rounded-[var(--radius-pill)] border border-[var(--border)] bg-[var(--surface)] pl-10 pr-4 py-2 text-base font-medium text-[color:var(--text)]"
                />
              </div>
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
                className="absolute left-0 right-0 top-full z-40 mt-2 rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface)] p-1.5 text-sm shadow-[var(--shadow-float)]"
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
                        className="flex min-h-[44px] items-center justify-between rounded-[10px] px-3 py-1.5 hover:bg-[var(--surface-2)]"
                      >
                        <span className="font-semibold text-[color:var(--text)]">{item.text}</span>
                        <span className="text-xs font-medium text-[color:var(--text)]">{item.type}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            ) : null}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <div className="hidden xl:flex items-center gap-1.5">
              <Link
                href={ROUTES.studioNewRecipe}
                prefetch={false}
                className="ui-touch-target inline-flex items-center gap-1.5 whitespace-nowrap rounded-[var(--radius-pill)] px-2 text-sm font-semibold text-[color:var(--text)] hover:bg-[var(--surface-2)]"
              >
                <PlusCircle aria-hidden="true" strokeWidth={1.75} className="h-4 w-4" />
                <span>{copy.nav.create}</span>
              </Link>
              <Link
                href={ROUTES.downloads}
                prefetch={false}
                className="ui-touch-target inline-flex items-center gap-1.5 whitespace-nowrap rounded-[var(--radius-pill)] px-2 text-sm font-semibold text-[color:var(--text)] hover:bg-[var(--surface-2)]"
              >
                <Download aria-hidden="true" strokeWidth={1.75} className="h-4 w-4" />
                <span>{copy.nav.downloads}</span>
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
                className="ui-touch-target inline-flex items-center gap-1.5 whitespace-nowrap rounded-[var(--radius-pill)] px-2 text-sm font-semibold text-[color:var(--text)] hover:bg-[var(--surface-2)]"
              >
                <Bell aria-hidden="true" strokeWidth={1.75} className="h-4 w-4" />
                <span className="hidden 2xl:inline">{copy.nav.notifications}</span>
                {unreadCount > 0 ? <Badge tone="accent">{unreadCount}</Badge> : null}
              </Link>
            ) : (
              <Link
                href={ROUTES.login}
                className="ui-touch-target inline-flex items-center rounded-[var(--radius-pill)] border-2 border-[var(--border-strong)] px-4 text-sm font-semibold text-[color:var(--text)]"
              >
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

            <div data-testid="desktop-cord-slot" className="hidden md:flex items-center">
              <LightSwitchCord />
            </div>
          </div>
        </div>
      </header>

      <div aria-live="polite" className="space-y-1">
        {!online ? (
          <div
            role="status"
            className="border-b border-[var(--border)] bg-[var(--butter)] px-[var(--gutter-mobile)] py-2.5 text-sm font-semibold text-[color:var(--text)] md:px-[var(--gutter-tablet)]"
          >
            <div className="mx-auto flex max-w-[var(--content-max)] flex-wrap items-center justify-between gap-2">
              <span>{copy.common.offlineNotice}</span>
              <Link href={ROUTES.downloads} className="underline">
                {copy.shell.offlineBannerLink}
              </Link>
            </div>
          </div>
        ) : null}

        {canPromptSwUpdate ? (
          <div
            role="status"
            className="border-b border-[var(--border)] bg-[var(--sage)] px-[var(--gutter-mobile)] py-2.5 text-sm font-semibold text-[color:var(--text)] md:px-[var(--gutter-tablet)]"
          >
            <div className="mx-auto flex max-w-[var(--content-max)] flex-wrap items-center justify-between gap-2">
              <span>{copy.shell.updateAvailable}</span>
              <Button type="button" onClick={() => applyWaitingServiceWorkerUpdate()}>
                {copy.shell.reloadToUpdate}
              </Button>
            </div>
          </div>
        ) : null}

        {user && !user.email_verified ? (
          <div
            role="status"
            className="border-b border-[var(--border)] bg-[var(--cream)] px-[var(--gutter-mobile)] py-2.5 text-sm font-semibold text-[color:var(--text)] md:px-[var(--gutter-tablet)]"
          >
            <div className="mx-auto flex max-w-[var(--content-max)] flex-wrap items-center justify-between gap-2">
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
          </div>
        ) : null}

        {showInstallBanner ? (
          <div
            role="status"
            className="border-b border-[var(--border)] bg-[var(--surface-2)] px-[var(--gutter-mobile)] py-2.5 text-sm font-semibold text-[color:var(--text)] md:px-[var(--gutter-tablet)]"
          >
            <div className="mx-auto flex max-w-[var(--content-max)] flex-wrap items-center justify-between gap-2">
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
          </div>
        ) : null}
      </div>

      <div className="mx-auto flex w-full max-w-[var(--content-max)] flex-1 gap-6 px-[var(--gutter-mobile)] md:px-[var(--gutter-tablet)] lg:px-[var(--gutter-desktop)]">
        {sectionNav ? (
          <aside className="hidden md:block w-56 shrink-0 border-r border-[var(--border)] py-6 pr-4">
            <nav aria-label={sectionNav.label} className="flex flex-col gap-1.5 text-sm">
              {sectionNav.items.map((item) => {
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={`ui-touch-target inline-flex items-center rounded-[var(--radius-pill)] px-4 py-2 font-semibold transition-colors duration-150 ${
                      active
                        ? "bg-[var(--ink)] text-[color:var(--text-inverse)]"
                        : "text-[color:var(--text)] hover:bg-[var(--surface-2)]"
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </aside>
        ) : null}

        <div id="main-content" tabIndex={-1} className="min-w-0 flex-1 py-3 sm:py-6">
          {children}
        </div>
      </div>

      <footer className="border-t border-[var(--border)] bg-[var(--canvas)] pt-8 pb-24 text-sm text-[color:var(--text)] md:py-8">
        <div className="mx-auto flex max-w-[var(--content-max)] flex-wrap items-center justify-between gap-4 px-[var(--gutter-mobile)] md:px-[var(--gutter-tablet)] lg:px-[var(--gutter-desktop)]">
          <span className="font-bold tracking-tight">{copy.brandName}</span>
          <div className="flex flex-wrap items-center gap-4 text-xs font-semibold">
            <Link href={ROUTES.howItWorks} className="hover:underline">How it works</Link>
            <Link href={ROUTES.about} className="hover:underline">About</Link>
            <Link href={ROUTES.guidelines} className="hover:underline">Guidelines</Link>
            <Link href={ROUTES.terms} className="hover:underline">Terms</Link>
            <Link href={ROUTES.privacy} className="hover:underline">Privacy</Link>
            <Link href={ROUTES.contact} className="hover:underline">Contact</Link>
          </div>
        </div>
      </footer>

      {playerRecipeId || (cookingRecipeId && cookingTimers.length > 0) ? (
        <aside
          aria-label={copy.shell.miniPlayerLabel}
          className="fixed bottom-20 left-3 right-3 z-30 rounded-[var(--radius-sheet)] border border-[var(--border)] bg-[var(--surface)] p-4 text-sm text-[color:var(--text)] shadow-[var(--shadow-float)] lg:bottom-5 lg:left-5 lg:right-auto lg:w-[400px]"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="truncate font-bold">{playerTitle ?? copy.brandName}</div>
              <div className="text-xs font-medium tabular-nums">
                {`Step ${playerStepIndex + 1} / ${Math.max(1, playerTotalSteps)}`}
              </div>
              {cookingTimers.length > 0 ? (
                <div className="mt-1.5 flex flex-wrap gap-1 tabular-nums">
                  {cookingTimers.map((t) => (
                    <Badge key={t.id} tone="info">
                      {`${t.label}: ${formatTimerMs(computeRemainingMs(t, timerNowMs))}`}
                    </Badge>
                  ))}
                </div>
              ) : null}
            </div>
            <div className="flex items-center gap-1.5">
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
                className="ui-touch-target inline-flex items-center px-2 font-semibold underline"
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
        className="fixed bottom-0 left-0 right-0 z-30 grid grid-cols-5 border-t border-[var(--border)] bg-[var(--canvas-translucent)] pb-[env(safe-area-inset-bottom)] backdrop-blur-lg backdrop-saturate-150 lg:hidden"
      >
        {(isAuthenticated ? [
          {
            href: ROUTES.feed,
            label: copy.nav.home,
            icon: Home,
            active: pathname === ROUTES.feed,
            prefetch: false as const,
          },
          {
            href: ROUTES.explore,
            label: copy.nav.explore,
            icon: Compass,
            active: pathname === ROUTES.explore,
            prefetch: undefined,
          },
          {
            href: isAuthenticated
              ? ROUTES.studioNewRecipe
              : `${ROUTES.login}?returnTo=${encodeURIComponent(ROUTES.studioNewRecipe)}`,
            label: copy.nav.create,
            icon: PlusCircle,
            active: pathname.startsWith("/studio/recipes/new"),
            prefetch: false as const,
          },
          {
            href: ROUTES.saved,
            label: copy.nav.saved,
            icon: Bookmark,
            active: pathname === ROUTES.saved,
            prefetch: false as const,
          },
          {
            href: isAuthenticated ? "/settings/profile" : ROUTES.login,
            label: copy.nav.me,
            icon: User,
            active: pathname.startsWith("/settings"),
            prefetch: false as const,
          },
        ] : [
          { href: ROUTES.explore, label: "Explore", icon: Compass },
          { href: ROUTES.search, label: "Search", icon: Search },
          { href: ROUTES.trending, label: "Trending", icon: Flame },
          { href: ROUTES.fridge, label: "Fridge", icon: Refrigerator },
          { href: ROUTES.login, label: "Sign in", icon: User },
        ].map(item => ({ ...item, active: pathname === item.href, prefetch: false as const }))).map((tab) => {
          const TabIcon = tab.icon;
          return (
            <Link
              key={tab.label}
              href={tab.href}
              prefetch={tab.prefetch}
              data-saved-tab={tab.href === ROUTES.saved ? "true" : undefined}
              aria-current={tab.active ? "page" : undefined}
              className="cook-tab ui-touch-target flex flex-col items-center justify-center gap-1 py-2 text-xs font-semibold text-[color:var(--text)]"
            >
              <TabIcon aria-hidden="true" strokeWidth={tab.active ? 2.25 : 1.75} className="h-5 w-5" />
              <span>{tab.label}</span>

            </Link>
          );
        })}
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
