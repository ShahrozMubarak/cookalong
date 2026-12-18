"use client";

import { Bookmark, Pause, Play, Soup, Salad, Croissant, Coffee, CookingPot, CakeSlice } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { copy, ROUTES } from "@cookalong/config";
import { Badge, Button, useToast } from "@cookalong/ui";
import { analyticsClient } from "@/lib/analytics";
import { SPRING, useReducedMotionPolicy } from "@/lib/motion";
import { useSession } from "@/lib/session";
import { useOfflineStore } from "@/stores/offlineStore";
import { usePlayerStore } from "@/stores/playerStore";

export interface RecipeCardItem {
  id: string;
  slug: string;
  title: string;
  summary?: string;
  difficulty: string;
  total_min: number;
  cover_url?: string | null;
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

const TINT_TONES = ["var(--butter)", "var(--sage)", "var(--blush)", "var(--cream)"] as const;

export function pickAmbientTint(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  return TINT_TONES[Math.abs(hash) % TINT_TONES.length] ?? "var(--cream)";
}

export function triggerSaveFly(sourceEl: HTMLElement | null, reducedMotion: boolean): void {
  if (typeof document === "undefined") return;
  const target =
    document.querySelector<HTMLElement>('[data-saved-tab="true"]') ??
    document.querySelector<HTMLElement>('a[href="/saved"]');
  if (!target) return;

  const bumpTarget = () => {
    target.classList.remove("saved-tab-bump");
    // Force reflow so class re-application replays once
    void target.offsetWidth;
    target.classList.add("saved-tab-bump");
    window.setTimeout(() => target.classList.remove("saved-tab-bump"), 380);
  };

  if (reducedMotion || !sourceEl || typeof sourceEl.getBoundingClientRect !== "function") {
    bumpTarget();
    return;
  }

  const from = sourceEl.getBoundingClientRect();
  const to = target.getBoundingClientRect();
  if (from.width === 0 || to.width === 0) {
    bumpTarget();
    return;
  }

  const token = document.createElement("span");
  token.setAttribute("aria-hidden", "true");
  token.style.position = "fixed";
  token.style.left = `${from.left + from.width * 0.5 - 10}px`;
  token.style.top = `${from.top + from.height * 0.5 - 10}px`;
  token.style.width = "20px";
  token.style.height = "20px";
  token.style.borderRadius = "9999px";
  token.style.background = "var(--ink)";
  token.style.zIndex = "90";
  token.style.pointerEvents = "none";
  token.style.transition = "transform 340ms cubic-bezier(0.22, 1, 0.36, 1), opacity 340ms ease";
  document.body.appendChild(token);

  requestAnimationFrame(() => {
    const dx = to.left + to.width * 0.5 - (from.left + from.width * 0.5);
    const dy = to.top + to.height * 0.5 - (from.top + from.height * 0.5);
    token.style.transform = `translate3d(${dx}px, ${dy}px, 0) scale(0.45)`;
    token.style.opacity = "0.2";
  });

  window.setTimeout(() => {
    token.remove();
    bumpTarget();
  }, 360);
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
  const reducedMotion = useReducedMotionPolicy();
  const { status: sessionStatus } = useSession();
  const downloaded = useOfflineStore((s) => s.downloads[recipe.id]?.status === "ready");
  const playerRecipeId = usePlayerStore((s) => s.recipeId);
  const playerPlaying = usePlayerStore((s) => s.playing);
  const loadRecipe = usePlayerStore((s) => s.loadRecipe);
  const setPlayerPlaying = usePlayerStore((s) => s.setPlaying);

  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [quickOpen, setQuickOpen] = useState(false);

  const cardRef = useRef<HTMLElement | null>(null);
  const coverRef = useRef<HTMLAnchorElement | null>(null);
  const trackedRef = useRef(false);
  const touchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const isPreviewPlaying = playerRecipeId === recipe.id && playerPlaying;
  const [failedCover, setFailedCover] = useState<string | null>(null);
  const CoverIcon = /tea|coffee|chai|smoothie/i.test(recipe.title) ? Coffee
    : /bread|toast|naan|roti/i.test(recipe.title) ? Croissant
    : /cake|dessert|pudding/i.test(recipe.title) ? CakeSlice
    : /salad|slaw/i.test(recipe.title) ? Salad
    : /soup|ramen|noodle/i.test(recipe.title) ? Soup : CookingPot;
  const ambientTint = pickAmbientTint(recipe.cuisine?.slug ?? recipe.id);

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
    if (saving) return;
    const prev = saved;
    const next = !prev;
    setSaved(next);
    setSaving(true);
    const res = await fetch(`/api/v1/recipes/${encodeURIComponent(recipe.id)}/save`, {
      method: prev ? "DELETE" : "POST",
      credentials: "include",
    }).catch(() => null);
    setSaving(false);
    if (!res?.ok) {
      setSaved(prev);
      notify({ title: copy.errors.unknown, tone: "error" });
      return;
    }
    if (next) triggerSaveFly(coverRef.current, reducedMotion);
    void analyticsClient.track({ kind: "save", recipeId: recipe.id });
  };

  const handleToggleVoicePreview = () => {
    if (playerRecipeId !== recipe.id) {
      loadRecipe({
        recipeId: recipe.id,
        recipeSlug: recipe.slug,
        recipeTitle: recipe.title,
        stepIndex: 0,
        totalSteps: 1,
      });
      setPlayerPlaying(true);
      return;
    }
    setPlayerPlaying(!playerPlaying);
  };

  const handleShare = async () => {
    const url =
      typeof window !== "undefined" ? `${window.location.origin}/r/${recipe.slug}` : `/r/${recipe.slug}`;
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      notify({ title: "Couldn’t copy the link. Check clipboard access and try again.", tone: "error" });
      return;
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
      onTouchCancel={() => {
        if (touchTimerRef.current) clearTimeout(touchTimerRef.current);
        touchTimerRef.current = null;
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
      className="flex flex-col justify-between bg-transparent"
    >
      <div>
        <div className="relative">
          <Link
            ref={coverRef}
            href={`/r/${recipe.slug}`}
            onClick={(e) => {
              if (!reducedMotion) {
                (e.currentTarget as HTMLElement).style.viewTransitionName = `recipe-cover-${recipe.slug}`;
              }
              onAfterClick?.();
            }}
            className="cover-edge-fade relative block aspect-video overflow-hidden rounded-[24px] bg-[var(--surface-2)] p-3.5"
          >
            <span
              aria-hidden="true"
              style={{
                background: `radial-gradient(circle at 50% 45%, ${ambientTint}, transparent 74%)`,
              }}
              className="pointer-events-none absolute inset-0"
            />
            {recipe.cover_url && recipe.cover_url !== failedCover ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img alt="" src={recipe.cover_url} loading="lazy" className="absolute inset-0 h-full w-full object-cover"
                onError={() => setFailedCover(recipe.cover_url ?? null)} />
            ) : (
              <div aria-hidden="true" className="absolute inset-0 grid place-items-center">
                <CoverIcon className="h-2/5 w-auto -rotate-6 text-[var(--ink)]" strokeWidth={1.25} />
                <span className="absolute bottom-4 left-4 max-w-[55%] truncate text-sm font-bold">{recipe.cuisine?.name}</span>
              </div>
            )}
            <div className="relative z-10 flex flex-wrap gap-1.5">
              {rank !== undefined ? <Badge tone="info">{`#${rank}`}</Badge> : null}
              {recipe.cover_is_ai ? <Badge tone="warn">{copy.common.aiGeneratedFlag}</Badge> : null}
              {downloaded ? <Badge tone="info">{copy.discovery.downloadedBadge}</Badge> : null}
              {missingCount !== undefined ? (
                <Badge>
                  {missingCount === 0 ? "All ingredients ready" : `Missing ${missingCount}`}
                </Badge>
              ) : null}
            </div>
            <span className="sr-only">{recipe.title}</span>
          </Link>

          {/* Mini voice preview button with 3-bar waveform */}
          <button
            type="button"
            data-testid="recipe-card-preview"
            aria-pressed={isPreviewPlaying}
            aria-label={`${isPreviewPlaying ? copy.recipe.pausePreview : copy.recipe.listenPreview}: ${recipe.title}`}
            onClick={handleToggleVoicePreview}
            className="ui-touch-target absolute bottom-3 right-3 z-20 inline-flex min-h-[40px] items-center gap-2 rounded-[var(--radius-pill)] bg-[var(--ink)] px-3 py-1.5 text-xs font-bold text-[color:var(--text-inverse)] transition-transform duration-150 active:scale-[0.97] focus-visible:outline-[3px] focus-visible:outline-[var(--text)] focus-visible:outline-offset-2"
          >
            {isPreviewPlaying ? (
              <Pause className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
            ) : (
              <Play className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
            )}
            <span aria-hidden="true" className="inline-flex items-center gap-[2px]">
              {[6, 12, 8].map((barH, idx) => (
                <span
                  key={idx}
                  style={{ height: `${barH}px` }}
                  className={`w-[2px] rounded-full ${
                    idx === 1 && isPreviewPlaying ? "bg-[var(--accent)]" : "bg-current"
                  }`}
                />
              ))}
            </span>
          </button>
        </div>

        <div className="space-y-1.5 px-1 pt-3">
          {reasonLabel ? (
            <div className="text-xs font-bold text-[color:var(--text)]">{reasonLabel}</div>
          ) : null}
          <h3 className="text-lg font-bold leading-snug tracking-tight text-[color:var(--text)]">
            <Link href={`/r/${recipe.slug}`} onClick={onAfterClick} className="hover:underline">
              {recipe.title}
            </Link>
          </h3>
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold tabular-nums text-[color:var(--text)]">
            <Link href={`/u/${recipe.creator.handle}`} className="underline">
              {recipe.creator.display_name}
            </Link>
            <span>{`${recipe.total_min} min`}</span>
            <span>{recipe.difficulty}</span>
            {typeof ratingAvg === "number" ? <span>{`${ratingAvg.toFixed(1)} ★`}</span> : null}
          </div>
          {recipe.summary ? (
            <p className="hidden sm:line-clamp-2 text-sm font-medium text-[color:var(--text)]">
              {recipe.summary}
            </p>
          ) : null}
        </div>
      </div>

      <div className="space-y-2 px-1 pt-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Button
            type="button"
            variant={saved ? "primary" : "secondary"}
            aria-pressed={saved}
            disabled={saving}
            aria-busy={saving}
            onClick={() => void handleToggleSave()}
          >
            <motion.span
              aria-hidden="true"
              animate={
                reducedMotion
                  ? undefined
                  : saved
                    ? { scale: 1.12 }
                    : { scale: 1 }
              }
              transition={SPRING.snappy}
              className="mr-1.5 inline-flex items-center"
            >
              <Bookmark
                className="h-3.5 w-3.5"
                strokeWidth={2}
                fill={saved ? "currentColor" : "none"}
              />
            </motion.span>
            {saved ? copy.recipe.saved : copy.recipe.save}
          </Button>
          <Button
            type="button"
            variant="ghost"
            aria-expanded={quickOpen}
            aria-label={`More actions for ${recipe.title}`}
            onClick={() => setQuickOpen((v) => !v)}
          >
            ⋯
          </Button>
        </div>
        {quickOpen ? (
          <div className="flex flex-wrap gap-2 border-t border-[var(--border)] pt-2 text-xs">
            <Button type="button" variant="ghost" onClick={() => void handleShare()}>
              {copy.recipe.share}
            </Button>
            <Link
              href={`/cook/${recipe.id}`}
              className="ui-touch-target inline-flex items-center px-2 font-bold text-[color:var(--text)] underline"
            >
              {copy.recipe.startCooking}
            </Link>
          </div>
        ) : null}
        {extraFooter}
      </div>
    </article>
  );
}
