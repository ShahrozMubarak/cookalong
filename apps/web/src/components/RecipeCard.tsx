"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { copy, ROUTES } from "@cookalong/config";
import { Badge, Button, useToast } from "@cookalong/ui";
import { analyticsClient } from "@/lib/analytics";
import { useSession } from "@/lib/session";
import { useOfflineStore } from "@/stores/offlineStore";

export interface RecipeCardItem {
  id: string;
  slug: string;
  title: string;
  summary?: string;
  difficulty: string;
  total_min: number;
  cover_media_id?: string | null;
  cover_is_ai?: boolean;
  creator: {
    id: string;
    handle: string;
    display_name: string;
  };
  allergens?: string[];
  diets?: string[];
  cuisine?: { slug: string; name: string } | null;
}

export function RecipeCard({
  recipe,
  rank,
  ratingAvg,
  reasonLabel,
  missingCount,
  onAfterClick,
  extraFooter,
}: {
  recipe: RecipeCardItem;
  rank?: number;
  ratingAvg?: number;
  reasonLabel?: string;
  missingCount?: number;
  onAfterClick?: () => void;
  extraFooter?: React.ReactNode;
}) {
  const router = useRouter();
  const { notify } = useToast();
  const { status: sessionStatus } = useSession();
  const downloaded = useOfflineStore((s) => s.downloads[recipe.id]?.status === "ready");
  const [saved, setSaved] = useState(false);
  const [quickOpen, setQuickOpen] = useState(false);

  const cardRef = useRef<HTMLElement | null>(null);
  const trackedRef = useRef(false);
  const touchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const el = cardRef.current;
    if (!el || trackedRef.current || typeof IntersectionObserver === "undefined") return;
    let dwellTimer: ReturnType<typeof setTimeout> | null = null;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry || trackedRef.current) return;
        if (entry.isIntersecting && entry.intersectionRatio >= 0.5) {
          if (!dwellTimer) {
            dwellTimer = setTimeout(() => {
              if (!trackedRef.current) {
                trackedRef.current = true;
                void analyticsClient.track({
                  kind: "impression",
                  recipeId: recipe.id,
                  dedupeKey: `impression:${recipe.id}`,
                });
              }
            }, 1000);
          }
        } else if (dwellTimer) {
          clearTimeout(dwellTimer);
          dwellTimer = null;
        }
      },
      { threshold: 0.5 },
    );

    observer.observe(el);
    return () => {
      if (dwellTimer) clearTimeout(dwellTimer);
      observer.disconnect();
    };
  }, [recipe.id]);

  const handleToggleSave = async () => {
    if (sessionStatus !== "authed") {
      router.push(`${ROUTES.login}?returnTo=${encodeURIComponent(`/r/${recipe.slug}`)}`);
      return;
    }
    const prev = saved;
    setSaved(!prev);
    const res = await fetch(`/api/v1/recipes/${encodeURIComponent(recipe.id)}/save`, {
      method: prev ? "DELETE" : "POST",
      credentials: "include",
    }).catch(() => null);
    if (!res?.ok) {
      setSaved(prev);
      notify({ title: copy.errors.unknown, tone: "error" });
      return;
    }
    void analyticsClient.track({ kind: "save", recipeId: recipe.id });
  };

  const handleShare = async () => {
    const url = typeof window !== "undefined" ? `${window.location.origin}/r/${recipe.slug}` : `/r/${recipe.slug}`;
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(url).catch(() => undefined);
    }
    notify({ title: copy.recipe.linkCopied, tone: "success" });
    setQuickOpen(false);
  };

  return (
    <article
      ref={cardRef}
      data-testid="recipe-card"
      onTouchStart={() => {
        touchTimerRef.current = setTimeout(() => setQuickOpen(true), 550);
      }}
      onTouchEnd={() => {
        if (touchTimerRef.current) {
          clearTimeout(touchTimerRef.current);
          touchTimerRef.current = null;
        }
      }}
      onTouchMove={() => {
        if (touchTimerRef.current) {
          clearTimeout(touchTimerRef.current);
          touchTimerRef.current = null;
        }
      }}
      className="border border-[var(--ui-border)] bg-[var(--ui-bg)] flex flex-col justify-between"
    >
      <div>
        <Link
          href={`/r/${recipe.slug}`}
          onClick={onAfterClick}
          className="block aspect-[4/3] border-b border-[var(--ui-border)] bg-[var(--ui-surface)] p-3 relative"
        >
          <div className="flex flex-wrap gap-1">
            {rank !== undefined ? <Badge tone="info">{`#${rank}`}</Badge> : null}
            {recipe.cover_is_ai ? <Badge tone="warn">{copy.common.aiGeneratedFlag}</Badge> : null}
            {downloaded ? <Badge tone="info">{copy.discovery.downloadedBadge}</Badge> : null}
            {missingCount !== undefined ? (
              <Badge>{missingCount === 0 ? "All ingredients ready" : `Missing ${missingCount}`}</Badge>
            ) : null}
          </div>
          <span className="sr-only">{recipe.title}</span>
        </Link>

        <div className="p-3 space-y-1.5">
          {reasonLabel ? <div className="text-xs text-[var(--ui-muted)]">{reasonLabel}</div> : null}
          <h3 className="font-semibold text-base leading-snug">
            <Link href={`/r/${recipe.slug}`} onClick={onAfterClick} className="hover:underline">
              {recipe.title}
            </Link>
          </h3>
          <div className="text-xs text-[var(--ui-muted)] flex flex-wrap items-center gap-2">
            <Link href={`/u/${recipe.creator.handle}`} className="underline">
              {recipe.creator.display_name}
            </Link>
            <span>{`${recipe.total_min} min`}</span>
            <span>{recipe.difficulty}</span>
            {ratingAvg !== undefined ? <span>{`${ratingAvg.toFixed(1)} ★`}</span> : null}
          </div>
          {recipe.summary ? <p className="text-xs text-[var(--ui-muted)] line-clamp-2">{recipe.summary}</p> : null}
        </div>
      </div>

      <div className="px-3 pb-3 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Button
            type="button"
            variant={saved ? "primary" : "secondary"}
            aria-pressed={saved}
            onClick={() => void handleToggleSave()}
          >
            {saved ? copy.recipe.saved : copy.recipe.save}
          </Button>
          <Button
            type="button"
            variant="ghost"
            aria-label={`More actions for ${recipe.title}`}
            onClick={() => setQuickOpen((v) => !v)}
          >
            ⋯
          </Button>
        </div>
        {quickOpen ? (
          <div className="flex flex-wrap gap-2 border-t border-[var(--ui-border)] pt-2 text-xs">
            <Button type="button" variant="ghost" onClick={() => void handleShare()}>
              {copy.recipe.share}
            </Button>
            <Link href={`/cook/${recipe.id}`} className="ui-touch-target inline-flex items-center px-2 underline">
              {copy.recipe.startCooking}
            </Link>
          </div>
        ) : null}
        {extraFooter}
      </div>
    </article>
  );
}
