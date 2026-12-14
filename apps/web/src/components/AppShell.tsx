"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import {
  ArrowLeft,
  Bell,
  Bookmark,
  BookOpen,
  Compass,
  Download,
  Flame,
  Home,
  Lock,
  Menu as MenuIcon,
  Mic,
  Plus,
  Refrigerator,
  Search,
  ShoppingCart,
  User,
  UtensilsCrossed,
  X,
  type LucideIcon,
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

interface SidebarItem {
  href: string;
  label: string;
  icon: LucideIcon;
  prefetch?: boolean;
  badge?: number;
}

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

function BrandPotIcon() {
  return (
    <span className="rv-brand-icon" aria-hidden="true">
      <svg
        viewBox="0 0 32 32"
        width={20}
        height={20}
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path
          d="M4 17h24l-1.5 8a4 4 0 0 1-4 3H9.5a4 4 0 0 1-4-3Z"
          fill="currentColor"
          stroke="none"
        />
        <path d="M2 17.5h28M6 13.7h20M10 9V6m6 3V2m6 7V5" />
      </svg>
    </span>
  );
}

function GoogleMiniMark() {
  return (
    <svg viewBox="0 0 24 24" width={16} height={16} aria-hidden="true" className="shrink-0">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.55-.2-2.27H12v4.3h6.44a5.5 5.5 0 0 1-2.39 3.61v3h3.87c2.26-2.08 3.57-5.15 3.57-8.64Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.94-2.91l-3.87-3c-1.07.72-2.44 1.15-4.07 1.15-3.13 0-5.78-2.11-6.73-4.95H1.28v3.1A12 12 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.29A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.56.37-2.29V6.61H1.28A12 12 0 0 0 0 12c0 1.94.46 3.77 1.28 5.39l3.99-3.1Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.76c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.61l3.99 3.1c.95-2.84 3.6-4.95 6.73-4.95Z"
      />
    </svg>
  );
}

function getSectionNav(pathname: string) {
  if (pathname.startsWith("/studio")) {
    return { label: copy.shell.studioNavLabel, title: "Creator Studio", items: STUDIO_NAV };
  }
  if (pathname.startsWith("/settings")) {
    return { label: copy.shell.settingsNavLabel, title: "Settings", items: SETTINGS_NAV };
  }
  if (pathname.startsWith("/admin") || pathname.startsWith("/mod")) {
    return { label: copy.shell.adminNavLabel, title: "Operations", items: ADMIN_NAV };
  }
  return null;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  return parts
    .slice(0, 2)
    .map((p) => p.charAt(0).toUpperCase())
    .join("");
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
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [installDismissed, setInstallDismissed] = useState(false);
  const [resendingEmail, setResendingEmail] = useState(false);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const bypassShell =
    pathname === ROUTES.home ||
    pathname.startsWith("/cook/") ||
    (pathname.startsWith("/dawat/") && pathname.endsWith("/run"));

  const hideSidebar =
    bypassShell ||
    pathname === ROUTES.login ||
    pathname === ROUTES.register ||
    pathname.startsWith("/auth/");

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
      setMobileSearchOpen(true);
      requestAnimationFrame(() => searchInputRef.current?.focus());
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [bypassShell]);

  useEffect(() => {
    if (mobileSearchOpen) {
      requestAnimationFrame(() => searchInputRef.current?.focus());
    }
  }, [mobileSearchOpen]);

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
    setMobileSearchOpen(false);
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

  const primarySidebarItems: SidebarItem[] = [
    { href: ROUTES.feed, label: "Home", icon: Home, prefetch: false },
    { href: ROUTES.explore, label: "Explore", icon: Compass },
    { href: ROUTES.trending, label: "Trending", icon: Flame },
    { href: ROUTES.fridge, label: "Fridge", icon: Refrigerator },
  ];

  const librarySidebarItems: SidebarItem[] = [
    { href: ROUTES.saved, label: "Saved", icon: Bookmark, prefetch: false },
    { href: ROUTES.cookbooks, label: "Cookbooks", icon: BookOpen, prefetch: false },
    { href: ROUTES.downloads, label: "Downloads", icon: Download, prefetch: false },
    { href: ROUTES.lists, label: "Shopping Lists", icon: ShoppingCart, prefetch: false },
    {
      href: ROUTES.notifications,
      label: "Notifications",
      icon: Bell,
      prefetch: false,
      badge: unreadCount > 0 ? unreadCount : undefined,
    },
  ];

  const creatorSidebarItems: SidebarItem[] = [
    { href: ROUTES.studio, label: "Studio", icon: Mic, prefetch: false },
    { href: ROUTES.dawat, label: "Dawat", icon: UtensilsCrossed, prefetch: false },
    { href: ROUTES.vaults, label: "Vaults", icon: Lock, prefetch: false },
  ];

  const renderSidebarGroup = (items: SidebarItem[], heading?: string) => (
    <div className="space-y-1">
      {heading && !sidebarCollapsed ? (
        <div className="px-3 pb-1 pt-1 text-[11px] font-extrabold uppercase tracking-[0.08em] text-[color:var(--ink-muted,var(--text))] opacity-75">
          {heading}
        </div>
      ) : null}
      {items.map((item) => {
        const Icon = item.icon;
        const active =
          item.href === ROUTES.feed
            ? pathname === ROUTES.feed
            : pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.href}
            href={item.href}
            prefetch={item.prefetch}
            title={sidebarCollapsed ? item.label : undefined}
            aria-current={active ? "page" : undefined}
            className={`group relative flex min-h-[44px] items-center rounded-[14px] transition-colors duration-150 ${
              sidebarCollapsed ? "flex-col justify-center gap-1 px-1 py-2" : "gap-3.5 px-3 py-2.5"
            } ${
              active
                ? "bg-[var(--ink)] text-[color:var(--ink-inverse,var(--text-inverse))] font-bold shadow-xs"
                : "text-[color:var(--ink,var(--text))] font-semibold hover:bg-[var(--cream)]/70"
            }`}
          >
            {active && !sidebarCollapsed ? (
              <span
                aria-hidden="true"
                className="h-4 w-1 rounded-full bg-[var(--accent)] shrink-0"
              />
            ) : null}
            <Icon
              aria-hidden="true"
              strokeWidth={active ? 2.25 : 1.85}
              className={`h-5 w-5 shrink-0 ${
                active ? "text-[color:var(--accent)]" : "text-[color:var(--ink,var(--text))]"
              }`}
            />
            <span
              className={
                sidebarCollapsed
                  ? "max-w-full truncate text-[10px] font-bold leading-tight"
                  : "truncate text-[14px] leading-snug"
              }
            >
              {item.label}
            </span>
            {!sidebarCollapsed && item.badge ? (
              <span className="ml-auto inline-flex min-w-[20px] items-center justify-center rounded-full bg-[var(--accent)] px-1.5 py-0.5 text-[11px] font-extrabold text-[#0B0B0C]">
                {item.badge > 99 ? "99+" : item.badge}
              </span>
            ) : null}
          </Link>
        );
      })}
    </div>
  );

  const userDisplayName = user?.display_name || user?.handle || "Account";

  return (
    <div className="min-h-screen flex flex-col bg-[var(--canvas)] text-[color:var(--ink,var(--text))] pb-[84px] lg:pb-0">
      <SkipLink href="#main-content" label={copy.shell.skipToMain} />

      <header className="sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--surface)]/88 backdrop-blur-[14px] backdrop-saturate-150">
        <div className="relative flex h-14 w-full items-center justify-between gap-2 px-3 sm:px-4 lg:h-16 lg:gap-4 lg:px-5">
          {/* Left: Sidebar toggle (desktop) + Brand */}
          <div className="flex items-center gap-2 shrink-0 lg:gap-3">
            {!hideSidebar ? (
              <button
                type="button"
                onClick={() => setSidebarCollapsed((v) => !v)}
                aria-label={sidebarCollapsed ? "Expand navigation rail" : "Collapse navigation rail"}
                aria-expanded={!sidebarCollapsed}
                className="hidden lg:inline-flex h-10 w-10 items-center justify-center rounded-full text-[color:var(--ink,var(--text))] transition-colors duration-150 hover:bg-[var(--cream)]/80 active:scale-[0.96]"
              >
                <MenuIcon aria-hidden="true" strokeWidth={2} className="h-5 w-5" />
              </button>
            ) : null}
            <Link
              href={`${ROUTES.home}?landing=1`}
              className="inline-flex items-center gap-2.5 whitespace-nowrap text-lg font-extrabold tracking-[-0.045em] text-[color:var(--ink,var(--text))] lg:text-[19px]"
            >
              <BrandPotIcon />
              <span>{copy.brandName}</span>
            </Link>
          </div>

          {/* Center: YouTube-style centered pill Search bar (always visible on lg+, full-width overlay on mobile when toggled) */}
          <div
            className={
              mobileSearchOpen
                ? "absolute inset-0 z-20 flex items-center gap-2 bg-[var(--surface)] px-3 lg:static lg:inset-auto lg:z-auto lg:flex-1 lg:max-w-[540px] lg:bg-transparent lg:px-0"
                : "hidden lg:flex lg:flex-1 lg:max-w-[540px] lg:items-center lg:gap-2"
            }
          >
            {mobileSearchOpen ? (
              <button
                type="button"
                onClick={() => {
                  setMobileSearchOpen(false);
                  setSearchOpen(false);
                }}
                aria-label="Close search"
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[color:var(--ink,var(--text))] hover:bg-[var(--cream)]/70 lg:hidden"
              >
                <ArrowLeft aria-hidden="true" strokeWidth={2} className="h-5 w-5" />
              </button>
            ) : null}

            <div className="relative flex flex-1 min-w-0 items-center gap-2">
              <form
                onSubmit={handleSearchSubmit}
                role="search"
                className="flex flex-1 min-w-0 items-center overflow-hidden rounded-full border-[1.5px] border-[var(--border)] bg-[var(--canvas)] transition-colors duration-150 focus-within:border-[var(--accent)] focus-within:bg-[var(--surface)]"
              >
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
                  onBlur={() => setTimeout(() => setSearchOpen(false), 160)}
                  placeholder="Search recipes, dishes, voices..."
                  aria-expanded={searchOpen && suggestions.length > 0}
                  aria-controls="global-search-suggestions"
                  autoComplete="off"
                  className="min-h-[42px] w-full min-w-0 flex-1 bg-transparent pl-4 pr-2 text-[15px] font-medium text-[color:var(--ink,var(--text))] placeholder:text-[color:var(--ink-muted,var(--text))] placeholder:opacity-60 focus:outline-none"
                />
                {searchValue ? (
                  <button
                    type="button"
                    aria-label={copy.shell.clearSearch}
                    onClick={() => {
                      setSearchValue("");
                      setSearchOpen(false);
                      searchInputRef.current?.focus();
                    }}
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[color:var(--ink-muted,var(--text))] hover:bg-[var(--surface-2)]"
                  >
                    <X aria-hidden="true" strokeWidth={2} className="h-4 w-4" />
                  </button>
                ) : null}
                <button
                  type="submit"
                  aria-label="Search"
                  className="inline-flex h-[42px] shrink-0 items-center justify-center border-l border-[var(--border)] bg-[var(--surface-2)] px-4 text-[color:var(--ink,var(--text))] transition-colors duration-150 hover:bg-[var(--cream)]"
                >
                  <Search aria-hidden="true" strokeWidth={2.1} className="h-[18px] w-[18px]" />
                </button>
              </form>

              <Link
                href={ROUTES.fridge}
                title="Cook from fridge"
                aria-label="Cook from fridge"
                className="hidden lg:inline-flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-full border-[1.5px] border-[var(--border)] bg-[var(--cream)] text-[color:var(--ink,var(--text))] transition-all duration-150 hover:border-[var(--accent)] hover:bg-[var(--butter)] active:scale-[0.96]"
              >
                <Refrigerator aria-hidden="true" strokeWidth={2} className="h-[18px] w-[18px]" />
              </Link>

              {searchOpen && debouncedQuery.length >= 2 && suggestions.length > 0 ? (
                <ul
                  id="global-search-suggestions"
                  role="listbox"
                  aria-label="Search suggestions"
                  className="absolute left-0 right-0 top-full z-40 mt-2 rounded-[22px] border-[1.5px] border-[var(--border-strong)] bg-[var(--surface)] p-2 text-sm shadow-[var(--shadow-float)]"
                >
                  {suggestions.map((item) => {
                    const target =
                      item.slug && item.type === "recipe"
                        ? `/r/${item.slug}`
                        : `${ROUTES.search}?q=${encodeURIComponent(item.text)}`;
                    return (
                      <li
                        key={`${item.type}-${item.id ?? item.text}`}
                        role="option"
                        aria-selected={false}
                      >
                        <Link
                          href={target}
                          onMouseDown={(e) => {
                            e.preventDefault();
                            setSearchOpen(false);
                            setMobileSearchOpen(false);
                            router.push(target);
                          }}
                          className="flex min-h-[44px] items-center justify-between gap-2 rounded-[14px] px-3 py-1.5 hover:bg-[var(--cream)]/70"
                        >
                          <span className="truncate font-bold text-[color:var(--ink,var(--text))]">
                            {item.text}
                          </span>
                          <Badge>{item.type}</Badge>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              ) : null}
            </div>
          </div>

          {/* Right: Create + Notifications + LightSwitchCord + Auth */}
          <div className="flex items-center gap-1.5 shrink-0 sm:gap-2">
            {/* Mobile search trigger */}
            <button
              type="button"
              onClick={() => setMobileSearchOpen(true)}
              aria-label="Open search"
              className="inline-flex h-11 w-11 items-center justify-center rounded-full text-[color:var(--ink,var(--text))] transition-colors hover:bg-[var(--cream)]/70 lg:hidden"
            >
              <Search aria-hidden="true" strokeWidth={2} className="h-5 w-5" />
            </button>

            {/* Creator AI Credits pill (xl+) */}
            {isAuthenticated && isCreator && creditsBalance !== undefined ? (
              <Link
                href="/studio/ai"
                prefetch={false}
                aria-label={copy.shell.creditsLabel}
                className="hidden xl:inline-flex"
              >
                <Badge tone="warn">{`${copy.shell.creditsLabel}: ${creditsBalance}`}</Badge>
              </Link>
            ) : null}

            {/* Desktop vibrant Tomato + Create pill */}
            <Link
              href={ROUTES.studio}
              prefetch={false}
              className="hidden lg:inline-flex h-10 items-center gap-1.5 whitespace-nowrap rounded-full bg-[var(--accent)] px-4 text-sm font-bold text-[#0B0B0C] shadow-[0_4px_14px_rgba(242,112,92,0.28)] transition-all duration-150 hover:bg-[var(--accent-press)] active:scale-[0.97]"
            >
              <Plus aria-hidden="true" strokeWidth={2.5} className="h-4 w-4" />
              <span>{copy.nav.create}</span>
            </Link>

            {/* Notifications bell */}
            <Link
              href={ROUTES.notifications}
              prefetch={false}
              aria-label={`${copy.nav.notifications}${unreadCount > 0 ? ` (${unreadCount})` : ""}`}
              className="relative inline-flex h-11 w-11 items-center justify-center rounded-full text-[color:var(--ink,var(--text))] transition-colors duration-150 hover:bg-[var(--cream)]/70"
            >
              <Bell aria-hidden="true" strokeWidth={2} className="h-5 w-5" />
              {unreadCount > 0 ? (
                <span
                  aria-hidden="true"
                  className="absolute right-1.5 top-1.5 inline-flex min-w-[18px] h-[18px] items-center justify-center rounded-full bg-[var(--accent)] px-1 text-[10px] font-extrabold leading-none text-[#0B0B0C] ring-2 ring-[var(--surface)]"
                >
                  {unreadCount > 99 ? "99+" : unreadCount}
                </span>
              ) : null}
            </Link>

            {/* Light switch cord (md+) */}
            <div data-testid="desktop-cord-slot" className="hidden md:flex items-center">
              <LightSwitchCord />
            </div>

            {/* Auth: Sign in with Google pill OR User Avatar dropdown */}
            {isAuthenticated && user ? (
              <Menu
                trigger={
                  <button
                    type="button"
                    aria-label={copy.shell.accountMenuLabel}
                    className="inline-flex h-10 min-w-[40px] items-center gap-2 rounded-full border-[1.5px] border-[var(--border)] bg-[var(--surface-2)] pl-1 pr-1 lg:pr-3 text-sm font-bold text-[color:var(--ink,var(--text))] transition-colors duration-150 hover:border-[var(--border-strong)] hover:bg-[var(--cream)]/70"
                  >
                    <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[var(--cream)] text-xs font-extrabold text-[color:var(--ink,var(--text))] border border-[var(--border)]">
                      {getInitials(userDisplayName)}
                    </span>
                    <span className="hidden xl:inline max-w-[120px] truncate">
                      {userDisplayName}
                    </span>
                  </button>
                }
                items={accountMenuItems}
              />
            ) : (
              <Link
                href={ROUTES.login}
                className="inline-flex h-10 items-center gap-2 whitespace-nowrap rounded-full border-[1.5px] border-[var(--border-strong)] bg-[var(--surface)] px-3.5 text-sm font-bold text-[color:var(--ink,var(--text))] transition-all duration-150 hover:bg-[var(--cream)] active:scale-[0.97]"
              >
                <GoogleMiniMark />
                <span>Sign in</span>
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* Status & PWA banners */}
      <div aria-live="polite" className="space-y-1">
        {!online ? (
          <div
            role="status"
            className="border-b border-[var(--border)] bg-[var(--butter)] px-4 py-2.5 text-sm font-bold text-[color:var(--butter-text,var(--text))] lg:px-6"
          >
            <div className="mx-auto flex max-w-[var(--content-max)] flex-wrap items-center justify-between gap-2">
              <span>{copy.common.offlineNotice}</span>
              <Link href={ROUTES.downloads} prefetch={false} className="underline">
                {copy.shell.offlineBannerLink}
              </Link>
            </div>
          </div>
        ) : null}

        {canPromptSwUpdate ? (
          <div
            role="status"
            className="border-b border-[var(--border)] bg-[var(--basil,var(--sage))] px-4 py-2.5 text-sm font-bold text-[color:var(--basil-text,var(--text))] lg:px-6"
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
            className="border-b border-[var(--border)] bg-[var(--cream)] px-4 py-2.5 text-sm font-bold text-[color:var(--ink,var(--text))] lg:px-6"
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
            className="border-b border-[var(--border)] bg-[var(--surface-2)] px-4 py-2.5 text-sm font-bold text-[color:var(--ink,var(--text))] lg:px-6"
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

      {/* Body: Persistent YouTube Left Sidebar Rail + Main Content */}
      <div className="flex w-full flex-1 min-w-0">
        {!hideSidebar ? (
          <aside
            aria-label="Sidebar navigation"
            className={`hidden lg:flex lg:flex-col shrink-0 sticky top-16 h-[calc(100vh-4rem)] overflow-y-auto border-r border-[var(--border)] bg-[var(--surface)]/75 py-3 transition-[width] duration-200 ease-out ${
              sidebarCollapsed ? "w-[76px] px-1.5" : "w-[232px] px-3"
            }`}
          >
            <nav aria-label="Primary navigation" className="flex flex-1 flex-col">
              {renderSidebarGroup(primarySidebarItems)}
              <hr className="my-3 border-[var(--border)]" />
              {renderSidebarGroup(librarySidebarItems, "Library")}
              <hr className="my-3 border-[var(--border)]" />
              {renderSidebarGroup(creatorSidebarItems, "Creator & Family")}
            </nav>
          </aside>
        ) : null}

        <div className="flex min-w-0 flex-1 flex-col">
          <div
            id="main-content"
            tabIndex={-1}
            className="mx-auto w-full max-w-[1440px] flex-1 min-w-0 px-4 py-5 sm:px-6 lg:px-8 lg:py-6"
          >
            {/* Contextual sub-navigation for Studio / Settings / Admin without duplicating sidebars */}
            {sectionNav ? (
              <div className="mb-6 flex flex-col gap-2.5 rounded-[22px] border border-[var(--border)] bg-[var(--surface)] px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-2 shrink-0">
                  <span
                    aria-hidden="true"
                    className="h-2 w-2 rounded-full bg-[var(--accent)]"
                  />
                  <span className="text-xs font-extrabold uppercase tracking-[0.08em] text-[color:var(--ink-muted,var(--text))]">
                    {sectionNav.title}
                  </span>
                </div>
                <nav
                  aria-label={sectionNav.label}
                  className="rv-scrollbar-hide flex items-center gap-1.5 overflow-x-auto pb-0.5 sm:pb-0"
                >
                  {sectionNav.items.map((item) => {
                    const active = pathname === item.href;
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        prefetch={false}
                        aria-current={active ? "page" : undefined}
                        className={`inline-flex min-h-[38px] shrink-0 items-center whitespace-nowrap rounded-full px-3.5 py-1.5 text-sm font-bold transition-colors duration-150 ${
                          active
                            ? "bg-[var(--ink)] text-[color:var(--ink-inverse,var(--text-inverse))]"
                            : "bg-[var(--canvas)] text-[color:var(--ink,var(--text))] hover:bg-[var(--cream)]"
                        }`}
                      >
                        {item.label}
                      </Link>
                    );
                  })}
                </nav>
              </div>
            ) : null}

            {children}
          </div>

          <footer className="mt-10 border-t border-[var(--border)] bg-[var(--surface)] pt-10 pb-28 text-sm text-[color:var(--ink,var(--text))] lg:pb-10">
            <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">
              <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr]">
                <div className="space-y-3">
                  <Link
                    href={`${ROUTES.home}?landing=1`}
                    className="inline-flex items-center gap-2.5 text-xl font-extrabold tracking-[-0.045em] text-[color:var(--ink,var(--text))]"
                  >
                    <BrandPotIcon />
                    <span>{copy.brandName}</span>
                  </Link>
                  <p className="max-w-[32ch] text-sm font-medium text-[color:var(--ink-muted,var(--text))]">
                    Cook along step by step with real home cooks talking you through every dish.
                  </p>
                </div>

                <div className="space-y-2.5">
                  <h2 className="text-base font-extrabold tracking-[-0.03em]">Listen</h2>
                  <div className="flex flex-col gap-2 text-sm font-semibold">
                    <Link href={ROUTES.explore} className="hover:underline">
                      Explore
                    </Link>
                    <Link href={ROUTES.trending} className="hover:underline">
                      Trending
                    </Link>
                    <Link href={ROUTES.fridge} className="hover:underline">
                      What&apos;s in my fridge
                    </Link>
                    <Link href={ROUTES.howItWorks} className="hover:underline">
                      How it works
                    </Link>
                  </div>
                </div>

                <div className="space-y-2.5">
                  <h2 className="text-base font-extrabold tracking-[-0.03em]">Create</h2>
                  <div className="flex flex-col gap-2 text-sm font-semibold">
                    <Link href={ROUTES.studioNewRecipe} prefetch={false} className="hover:underline">
                      Share a recipe
                    </Link>
                    <Link href={ROUTES.studio} prefetch={false} className="hover:underline">
                      Creator Studio
                    </Link>
                    <Link href={ROUTES.dawat} prefetch={false} className="hover:underline">
                      Dawat planner
                    </Link>
                    <Link href={ROUTES.vaults} prefetch={false} className="hover:underline">
                      Family vaults
                    </Link>
                  </div>
                </div>

                <div className="space-y-2.5">
                  <h2 className="text-base font-extrabold tracking-[-0.03em]">Company</h2>
                  <div className="flex flex-col gap-2 text-sm font-semibold">
                    <Link href={ROUTES.about} className="hover:underline">
                      About
                    </Link>
                    <Link href={ROUTES.guidelines} className="hover:underline">
                      Guidelines
                    </Link>
                    <Link href={ROUTES.terms} className="hover:underline">
                      Terms
                    </Link>
                    <Link href={ROUTES.privacy} className="hover:underline">
                      Privacy
                    </Link>
                    <Link href={ROUTES.contact} className="hover:underline">
                      Contact
                    </Link>
                  </div>
                </div>
              </div>

              <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-[var(--border)] pt-6 text-xs font-bold">
                <span>{`© ${copy.brandName}`}</span>
                <Link href={`${ROUTES.home}?landing=1`} className="hover:underline">
                  Back to landing
                </Link>
              </div>
            </div>
          </footer>
        </div>
      </div>

      {/* Mini player */}
      {playerRecipeId || (cookingRecipeId && cookingTimers.length > 0) ? (
        <aside
          aria-label={copy.shell.miniPlayerLabel}
          className="fixed bottom-[76px] left-3 right-3 z-30 rounded-[var(--radius-sheet)] border-2 border-[var(--border-strong)] bg-[var(--surface)] p-4 text-sm text-[color:var(--ink,var(--text))] shadow-[var(--shadow-float)] lg:bottom-5 lg:left-5 lg:right-auto lg:w-[420px]"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="truncate font-extrabold tracking-[-0.02em]">
                {playerTitle ?? copy.brandName}
              </div>
              <div className="text-xs font-bold tabular-nums">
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
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => setPlayerPlaying(!playerPlaying)}
                  >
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
                className="ui-touch-target inline-flex items-center px-2 font-bold underline"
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

      {/* Mobile YouTube-style 5-tab bottom navigation (< 1024px) */}
      <nav
        aria-label={copy.shell.mobileNavLabel}
        className="fixed bottom-0 left-0 right-0 z-30 grid grid-cols-5 items-center border-t border-[var(--border)] bg-[var(--surface)]/92 px-1 pb-[env(safe-area-inset-bottom)] backdrop-blur-[14px] backdrop-saturate-150 lg:hidden"
      >
        {[
          {
            key: "home",
            href: ROUTES.feed,
            label: "Home",
            icon: Home,
            active: pathname === ROUTES.feed,
            prefetch: false as const,
            isCenterCreate: false,
          },
          {
            key: "explore",
            href: ROUTES.explore,
            label: "Explore",
            icon: Compass,
            active: pathname === ROUTES.explore || pathname === ROUTES.trending,
            prefetch: undefined,
            isCenterCreate: false,
          },
          {
            key: "create",
            href: ROUTES.studio,
            label: "Create",
            icon: Plus,
            active: pathname.startsWith("/studio"),
            prefetch: false as const,
            isCenterCreate: true,
          },
          {
            key: "saved",
            href: ROUTES.saved,
            label: "Saved",
            icon: Bookmark,
            active: pathname === ROUTES.saved || pathname.startsWith("/cookbooks"),
            prefetch: false as const,
            isCenterCreate: false,
          },
          {
            key: "you",
            href: isAuthenticated ? "/settings/profile" : ROUTES.login,
            label: "You",
            icon: User,
            active: pathname.startsWith("/settings") || pathname.startsWith("/u/"),
            prefetch: false as const,
            isCenterCreate: false,
          },
        ].map((tab) => {
          const TabIcon = tab.icon;
          if (tab.isCenterCreate) {
            return (
              <Link
                key={tab.key}
                href={tab.href}
                prefetch={tab.prefetch}
                aria-label="Create"
                aria-current={tab.active ? "page" : undefined}
                className="flex min-h-[56px] items-center justify-center py-1.5"
              >
                <span className="inline-flex h-11 w-12 items-center justify-center rounded-full bg-[var(--accent)] text-[#0B0B0C] shadow-[0_4px_14px_rgba(242,112,92,0.34)] transition-transform duration-150 active:scale-[0.94]">
                  <TabIcon aria-hidden="true" strokeWidth={2.6} className="h-5 w-5" />
                </span>
              </Link>
            );
          }

          return (
            <Link
              key={tab.key}
              href={tab.href}
              prefetch={tab.prefetch}
              data-saved-tab={tab.href === ROUTES.saved ? "true" : undefined}
              aria-current={tab.active ? "page" : undefined}
              className={`flex min-h-[56px] min-w-[44px] flex-col items-center justify-center gap-0.5 py-1.5 text-[11px] transition-colors duration-150 ${
                tab.active
                  ? "font-extrabold text-[color:var(--ink,var(--text))]"
                  : "font-semibold text-[color:var(--ink-muted,var(--text))] opacity-80"
              }`}
            >
              <TabIcon
                aria-hidden="true"
                strokeWidth={tab.active ? 2.4 : 1.8}
                className="h-5 w-5"
              />
              <span className="leading-tight">{tab.label}</span>
              <span
                aria-hidden="true"
                className={`h-1 w-1 rounded-full transition-opacity ${
                  tab.active ? "bg-[var(--accent)] opacity-100" : "opacity-0"
                }`}
              />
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
