"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import {
  ArrowUpRight,
  Bookmark,
  Download,
  Eye,
  Flame,
  Headphones,
  MessageSquare,
  Mic,
  Plus,
  Sparkles,
  TrendingUp,
  Users,
  Wrench,
} from "lucide-react";
import { copy, ROUTES } from "@cookalong/config";
import { Badge, Button, ErrorState, Skeleton } from "@cookalong/ui";
import { ReorderList, usePersistedOrder } from "@/components/reorder";
import { UnverifiedGate } from "@/features/auth/components/UnverifiedGate";
import { studioKeys } from "@/lib/query-keys";
import { getRecipeCoverUrl, STUDIO_AUDIO_HERO_IMAGE } from "@/lib/recipeMedia";

interface StudioDashboardData {
  channel_name: string;
  days: number;
  unanswered_questions: number;
  totals: {
    views: number;
    listen_seconds: number;
    cooks_completed: number;
    followers_gained: number;
    saves: number;
    downloads: number;
  };
  top_recipes: Array<{
    recipe_id: string;
    slug: string;
    title: string;
    status: string;
    views: number;
    cook_through_rate: number;
  }>;
  insights: Array<{
    id: string;
    recipe_id: string;
    recipe_title: string;
    step_position: number;
    message: string;
  }>;
}

export function StudioOverviewClient() {
  const [days, setDays] = useState<7 | 28 | 90>(28);

  const dashboardQuery = useQuery({
    queryKey: studioKeys.dashboard(days),
    queryFn: async () => {
      const res = await fetch(`/api/v1/studio/dashboard?days=${days}`, {
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to load Studio overview.");
      return (await res.json()) as StudioDashboardData;
    },
  });

  const data = dashboardQuery.data;

  type StudioWidgetId = "metrics" | "unanswered" | "latest_recipes" | "insights";
  const widgetDescriptors = useMemo(
    () => [
      { id: "metrics" as const, label: "Channel metrics" },
      { id: "unanswered" as const, label: copy.studio.openInbox },
      { id: "latest_recipes" as const, label: copy.studio.latestRecipesHeading },
      { id: "insights" as const, label: copy.studio.insightsHeading },
    ],
    [],
  );
  const { orderedIds: orderedWidgetIds, setOrder: setWidgetOrder } = usePersistedOrder(
    "cookalong.layout.studio.v1",
    widgetDescriptors.map((w) => w.id),
  );
  const orderedWidgets = useMemo(() => {
    const byId = new Map(widgetDescriptors.map((w) => [w.id, w]));
    return orderedWidgetIds
      .map((id) => byId.get(id as StudioWidgetId))
      .filter((w): w is (typeof widgetDescriptors)[number] => w !== undefined);
  }, [orderedWidgetIds, widgetDescriptors]);

  return (
    <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 space-y-6 text-sm">
      <UnverifiedGate actionLabel="publish recipes" />

      {/* Warm editorial Studio header */}
      <header className="relative overflow-hidden rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-4 min-w-0">
            <div className="relative hidden h-16 w-24 shrink-0 overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--cream)] sm:block">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={STUDIO_AUDIO_HERO_IMAGE}
                alt="Voice kitchen recording studio"
                className="h-full w-full object-cover"
              />
            </div>
            <div className="min-w-0">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-[var(--blush,#F6D2C9)]/75 px-2.5 py-0.5 text-[11px] font-extrabold text-[var(--blush-text,#7C2D22)] mb-1">
                <Mic aria-hidden="true" className="h-3 w-3" />
                <span>Creator Voice Studio</span>
              </div>
              <h1 className="type-h1 text-[color:var(--text)]">{copy.studio.overviewTitle}</h1>
              {data ? (
                <p className="text-xs font-bold text-[var(--ink-muted,#524E48)] mt-0.5">
                  {data.channel_name}
                </p>
              ) : null}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div role="group" aria-label="Analytics range" className="flex gap-1 rounded-full bg-[var(--surface-2)] p-1 border border-[var(--border)]">
              {([7, 28, 90] as const).map((d) => (
                <Button
                  key={d}
                  type="button"
                  variant={days === d ? "primary" : "ghost"}
                  aria-pressed={days === d}
                  onClick={() => setDays(d)}
                  className="!min-h-[36px] !px-3.5 !py-1 text-xs"
                >
                  {`${d}d`}
                </Button>
              ))}
            </div>

            <Link
              href={`${ROUTES.studioNewRecipe}?mode=magic`}
              className="ui-touch-target inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--cream,#F3E7D3)] px-4 text-xs sm:text-sm font-bold text-[color:var(--text)] transition-transform duration-150 hover:scale-[1.02] active:scale-[0.97]"
            >
              <Mic aria-hidden="true" className="h-4 w-4 text-[var(--accent-text,#C83E2B)]" />
              <span>Record Audio</span>
            </Link>

            <Link
              href={ROUTES.studioNewRecipe}
              className="ui-touch-target inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-[var(--accent,#F2705C)] px-5 text-xs sm:text-sm font-extrabold text-[#0B0B0C] shadow-[0_6px_18px_rgba(242,112,92,0.32)] transition-transform duration-150 hover:scale-[1.02] active:scale-[0.97]"
            >
              <Plus aria-hidden="true" className="h-4 w-4" />
              <span>{copy.studio.newRecipeCta}</span>
            </Link>
          </div>
        </div>
      </header>

      {dashboardQuery.isPending ? <Skeleton className="h-48 w-full" /> : null}
      {dashboardQuery.isError ? (
        <ErrorState message={copy.errors.unknown} onRetry={() => void dashboardQuery.refetch()} />
      ) : null}

      {data ? (
        <ReorderList
          dataTestId="studio-widgets-reorder"
          listLabel={copy.reorder.customizeOrderLabel}
          className="space-y-6"
          items={orderedWidgets}
          getId={(w) => w.id}
          getLabel={(w) => w.label}
          onReorder={(next) => setWidgetOrder(next.map((w) => w.id))}
          renderItem={(widget, _idx, controls) => (
            <div
              data-studio-widget={widget.id}
              className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 space-y-4 shadow-[0_4px_16px_rgba(11,11,12,0.04)]"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                {widget.id === "metrics" ? (
                  <div className="inline-flex items-center gap-2">
                    <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[var(--butter,#F6E3A1)] text-[var(--butter-text,#6B4E08)]">
                      <TrendingUp aria-hidden="true" className="h-4 w-4" />
                    </span>
                    <span className="font-extrabold text-base text-[color:var(--text)]">
                      Channel metrics
                    </span>
                  </div>
                ) : widget.id === "unanswered" ? (
                  <div className="inline-flex items-center gap-2">
                    <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[var(--blush,#F6D2C9)] text-[var(--blush-text,#7C2D22)]">
                      <MessageSquare aria-hidden="true" className="h-4 w-4" />
                    </span>
                    <span className="font-extrabold text-base text-[color:var(--text)]">
                      {`${data.unanswered_questions} ${copy.studio.unansweredPrefix}`}
                    </span>
                  </div>
                ) : widget.id === "latest_recipes" ? (
                  <div className="flex items-center gap-3">
                    <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[var(--basil,#BFD8B4)] text-[var(--basil-text,#225430)]">
                      <Flame aria-hidden="true" className="h-4 w-4" />
                    </span>
                    <h2 className="font-extrabold text-base text-[color:var(--text)]">
                      {copy.studio.latestRecipesHeading}
                    </h2>
                    <Link
                      href="/studio/recipes"
                      className="inline-flex items-center gap-1 rounded-full bg-[var(--cream,#F3E7D3)] px-3 py-1 text-xs font-bold text-[color:var(--text)] hover:opacity-90"
                    >
                      <span>All recipes</span>
                      <ArrowUpRight aria-hidden="true" className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                ) : (
                  <div className="inline-flex items-center gap-2">
                    <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[var(--cream,#F3E7D3)] text-[var(--accent-text,#C83E2B)]">
                      <Sparkles aria-hidden="true" className="h-4 w-4" />
                    </span>
                    <h2 className="font-extrabold text-base text-[color:var(--text)]">
                      {copy.studio.insightsHeading}
                    </h2>
                  </div>
                )}

                <div className="flex items-center gap-1.5">
                  {controls.moveUpButton}
                  {controls.moveDownButton}
                  {controls.dragHandle}
                </div>
              </div>

              {widget.id === "metrics" ? (
                <section aria-label="Channel metrics" className="space-y-4">
                  <div
                    data-testid="studio-hero-metric"
                    className="flex flex-wrap items-end justify-between gap-4 rounded-2xl border border-[var(--border)] bg-[var(--cream,#F3E7D3)]/55 p-4 sm:p-5"
                  >
                    <div>
                      <div className="text-xs font-extrabold uppercase tracking-wider text-[var(--accent-text,#C83E2B)]">
                        {`Views (${days}d)`}
                      </div>
                      <div className="mt-1 text-[clamp(2.25rem,5vw,3.75rem)] font-extrabold leading-none tracking-[-0.03em] tabular-nums text-[color:var(--text)]">
                        {data.totals.views.toLocaleString()}
                      </div>
                    </div>
                    <svg
                      role="img"
                      aria-label="Channel views trend sparkline"
                      viewBox="0 0 120 36"
                      className="h-10 w-36 shrink-0 text-[var(--accent-text,#C83E2B)]"
                    >
                      <polyline
                        fill="none"
                        stroke="currentColor"
                        strokeWidth={2.75}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        points="4,28 24,22 44,25 68,14 92,16 114,6"
                      />
                      <circle cx="114" cy="6" r="4.5" fill="var(--accent)" />
                    </svg>
                  </div>

                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                    {[
                      {
                        label: "Views",
                        value: data.totals.views.toLocaleString(),
                        icon: Eye,
                        bg: "bg-[var(--cream,#F3E7D3)]/65",
                        iconColor: "text-[var(--accent-text,#C83E2B)]",
                      },
                      {
                        label: "Listening time",
                        value: `${Math.round(data.totals.listen_seconds / 60).toLocaleString()} min`,
                        icon: Headphones,
                        bg: "bg-[var(--blush,#F6D2C9)]/55",
                        iconColor: "text-[var(--blush-text,#7C2D22)]",
                      },
                      {
                        label: "Cooks completed",
                        value: data.totals.cooks_completed.toLocaleString(),
                        icon: Flame,
                        bg: "bg-[var(--butter,#F6E3A1)]/55",
                        iconColor: "text-[var(--butter-text,#6B4E08)]",
                      },
                      {
                        label: "Followers gained",
                        value: `+${data.totals.followers_gained}`,
                        icon: Users,
                        bg: "bg-[var(--basil,#BFD8B4)]/55",
                        iconColor: "text-[var(--basil-text,#225430)]",
                      },
                      {
                        label: "Saves",
                        value: data.totals.saves.toLocaleString(),
                        icon: Bookmark,
                        bg: "bg-[var(--cream,#F3E7D3)]/65",
                        iconColor: "text-[var(--butter-text,#6B4E08)]",
                      },
                      {
                        label: "Downloads",
                        value: data.totals.downloads.toLocaleString(),
                        icon: Download,
                        bg: "bg-[var(--basil,#BFD8B4)]/45",
                        iconColor: "text-[var(--basil-text,#225430)]",
                      },
                    ].map((tile) => {
                      const Icon = tile.icon;
                      return (
                        <div
                          key={tile.label}
                          className={`rounded-2xl border border-[var(--border)]/70 ${tile.bg} p-3.5 space-y-1.5`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-xs font-bold text-[color:var(--text)]">
                              {tile.label}
                            </span>
                            <Icon aria-hidden="true" className={`h-3.5 w-3.5 ${tile.iconColor}`} />
                          </div>
                          <div className="text-xl font-extrabold tabular-nums text-[color:var(--text)]">
                            {tile.value}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              ) : null}

              {widget.id === "unanswered" ? (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[var(--blush,#F6D2C9)]/40 p-4">
                  <p className="text-xs font-semibold text-[var(--blush-text,#7C2D22)]">
                    Reply to home cooks asking questions on your voice steps to boost cook-through rate.
                  </p>
                  <Link
                    href="/studio/inbox"
                    className="ui-touch-target inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[var(--ink)] px-4 text-xs font-bold text-[color:var(--text-inverse)]"
                  >
                    <MessageSquare aria-hidden="true" className="h-3.5 w-3.5" />
                    <span>{copy.studio.openInbox}</span>
                  </Link>
                </div>
              ) : null}

              {widget.id === "latest_recipes" ? (
                <ul className="space-y-3">
                  {data.top_recipes.map((r) => (
                    <li
                      key={r.recipe_id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border)]/70 bg-[var(--surface-2)]/70 p-2.5"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="h-14 w-24 shrink-0 overflow-hidden rounded-xl bg-[var(--cream)]">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={getRecipeCoverUrl({ slug: r.slug, id: r.recipe_id })}
                            alt={r.title}
                            className="h-full w-full object-cover"
                          />
                        </div>
                        <div className="min-w-0 space-y-0.5">
                          <Link
                            href={`/studio/recipes/${r.recipe_id}/edit`}
                            className="block truncate font-extrabold text-[color:var(--text)] hover:text-[var(--accent-text,#C83E2B)] hover:underline"
                          >
                            {r.title}
                          </Link>
                          <div className="text-xs font-semibold text-[var(--ink-muted,#524E48)] tabular-nums">
                            {`${r.views} views · ${r.cook_through_rate}% cook-through`}
                          </div>
                        </div>
                      </div>
                      <Badge tone={r.status === "published" ? "info" : "neutral"}>{r.status}</Badge>
                    </li>
                  ))}
                </ul>
              ) : null}

              {widget.id === "insights" ? (
                <ul className="space-y-2.5">
                  {data.insights.map((ins) => (
                    <li
                      key={ins.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--butter,#F6E3A1)]/35 p-3.5"
                    >
                      <div className="space-y-0.5 min-w-0 flex-1">
                        <div className="font-extrabold text-[color:var(--text)]">
                          {ins.recipe_title}
                        </div>
                        <p className="text-xs font-semibold text-[var(--butter-text,#6B4E08)]">
                          {ins.message}
                        </p>
                      </div>
                      <Link
                        href={`/studio/recipes/${ins.recipe_id}/edit?tab=steps&step=${ins.step_position}`}
                        className="ui-touch-target inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[var(--ink)] px-3.5 text-xs font-bold text-[color:var(--text-inverse)]"
                      >
                        <Wrench aria-hidden="true" className="h-3.5 w-3.5" />
                        <span>{copy.studio.fixThis}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          )}
        />
      ) : null}
    </main>
  );
}
