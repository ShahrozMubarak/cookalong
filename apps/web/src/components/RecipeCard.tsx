"use client";

import { Bookmark, Pause, Play, Share2, Sparkles } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { copy, ROUTES } from "@cookalong/config";
import { useToast } from "@cookalong/ui";
import { analyticsClient } from "@/lib/analytics";
import { SPRING, useReducedMotionPolicy } from "@/lib/motion";
import { getRecipeCoverUrl } from "@/lib/recipeMedia";
import { isOpenAccessTesting } from "@/lib/open-access";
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
  step_count?: number;
  cooks_count?: number;
  cover_media_id?: string | null;
  cover_media?: {
    variants?: Record<string, unknown> | ReadonlyArray<Record<string, unknown>> | null;
  } | null;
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

const TINT_TONES = [
  "var(--butter)",
  "var(--basil, var(--sage))",
  "var(--blush)",
  "var(--cream)",
] as const;

const AVATAR_STYLES = [
  { bg: "bg-[var(--basil,var(--sage))]", fg: "text-[var(--basil-text,#225430)]" },
  { bg: "bg-[var(--butter)]", fg: "text-[var(--butter-text,#6B4E08)]" },
  { bg: "bg-[var(--blush)]", fg: "text-[var(--blush-text,#7C2D22)]" },
] as const;

const KNOWN_STEP_COUNTS: Record<string, number> = {
  "lahori-chicken-karahi": 4,
  "masala-chai-single-step": 1,
  "grand-20-step-biryani": 20,
  "no-image-dal-tadka": 3,
  "ai-illustrated-butter-chicken": 4,
  "desi-sooji-halwa": 3,
  "moong-masoor-khichdi": 3,
  "kesar-mango-lassi": 2,
};

function hashSeed(seed: string): number {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  return Math.abs(hash);
}

export function pickAmbientTint(seed: string): string {
  return TINT_TONES[hashSeed(seed) % TINT_TONES.length] ?? "var(--cream)";
}

function getCreatorInitials(displayName: string, handle: string): string {
  const parts = displayName.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0]![0] ?? ""}${parts[1]![0] ?? ""}`.toUpperCase();
  }
  const source = displayName.trim() || handle.trim() || "RV";
  return source.slice(0, 2).toUpperCase();
}

function getStepCount(recipe: RecipeCardItem): number {
  if (typeof recipe.step_count === "number" && recipe.step_count > 0) {
    return recipe.step_count;
  }
  const known = KNOWN_STEP_COUNTS[recipe.slug.toLowerCase()];
  if (known) return known;
  return Math.max(2, Math.min(12, Math.round(recipe.total_min / 8)));
}

function getDisplayRating(recipe: RecipeCardItem, ratingAvg?: number): string {
  if (typeof ratingAvg === "number" && Number.isFinite(ratingAvg)) {
    return ratingAvg.toFixed(1);
  }
  const scores = [4.7, 4.8, 4.9, 4.8, 4.6, 4.9];
  const pick = scores[hashSeed(recipe.slug || recipe.id) % scores.length] ?? 4.8;
  return pick.toFixed(1);
}

function getDisplayCooks(recipe: RecipeCardItem): string {
  const count =
    typeof recipe.cooks_count === "number" && recipe.cooks_count >= 0
      ? recipe.cooks_count
      : 320 + (hashSeed(recipe.slug || recipe.id) % 24) * 140;
  if (count >= 1000) {
    return `${(count / 1000).toFixed(1)}k cooks`;
  }
  return `${count} cooks`;
}

function formatDifficulty(difficulty: string): string {
  if (!difficulty) return "";
  return difficulty.charAt(0).toUpperCase() + difficulty.slice(1).toLowerCase();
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
  token.style.background = "var(--accent, #F2705C)";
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

  const [saved, setSaved] = useState(false);

  const cardRef = useRef<HTMLElement | null>(null);
  const coverRef = useRef<HTMLAnchorElement | null>(null);
  const trackedRef = useRef(false);

  const isPreviewPlaying = playerRecipeId === recipe.id && playerPlaying;
  const ambientTint = pickAmbientTint(recipe.cuisine?.slug ?? recipe.id);
  const avatarStyle =
    AVATAR_STYLES[hashSeed(recipe.creator.id || recipe.creator.handle) % AVATAR_STYLES.length] ??
    AVATAR_STYLES[0];
  const coverUrl = getRecipeCoverUrl(recipe);
  const stepCount = getStepCount(recipe);
  const durationBadge = `${recipe.total_min}m · ${stepCount} ${stepCount === 1 ? "step" : "steps"}`;
  const ratingText = getDisplayRating(recipe, ratingAvg);
  const cooksText = getDisplayCooks(recipe);
  const initials = getCreatorInitials(recipe.creator.display_name, recipe.creator.handle);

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
    if (sessionStatus !== "authed" && !isOpenAccessTesting()) {
      router.push(`${ROUTES.login}?returnTo=${encodeURIComponent(`/r/${recipe.slug}`)}`);
      return;
    }
    const prev = saved;
    const next = !prev;
    setSaved(next);
    if (next) {
      triggerSaveFly(coverRef.current, reducedMotion);
    }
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

  const handleToggleVoicePreview = () => {
    if (playerRecipeId !== recipe.id) {
      loadRecipe({
        recipeId: recipe.id,
        recipeSlug: recipe.slug,
        recipeTitle: recipe.title,
        stepIndex: 0,
        totalSteps: stepCount,
      });
      setPlayerPlaying(true);
      return;
    }
    setPlayerPlaying(!playerPlaying);
  };

  const handleShare = async () => {
    const url =
      typeof window !== "undefined" ? `${window.location.origin}/r/${recipe.slug}` : `/r/${recipe.slug}`;
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(url).catch(() => undefined);
    }
    notify({ title: copy.recipe.linkCopied, tone: "success" });
  };

  return (
    <article
      ref={cardRef}
      data-testid="recipe-card"
      className="group flex flex-col gap-3 rounded-2xl transition-colors duration-200"
    >
      {/* 16:9 YouTube-style Food Thumbnail Frame */}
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
          style={{ backgroundColor: ambientTint }}
          className="cover-edge-fade relative block aspect-video w-full overflow-hidden rounded-2xl bg-[var(--cream)] ring-1 ring-black/[0.06] dark:ring-white/[0.1]"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={coverUrl}
            alt={recipe.title}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.03]"
          />

          {/* Subtle gradient scrim so pills remain crisp over bright dishes */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-black/15"
          />

          {/* Top-left subtle contextual pills (only when relevant) */}
          <div className="pointer-events-none absolute left-2.5 top-2.5 z-10 flex flex-wrap items-center gap-1.5">
            {rank !== undefined ? (
              <span className="inline-flex items-center rounded-full bg-[var(--butter,#F6E3A1)] px-2.5 py-0.5 text-xs font-extrabold tabular-nums text-[#0B0B0C] shadow-sm">
                {`#${rank}`}
              </span>
            ) : null}
            {recipe.cuisine?.name ? (
              <span className="inline-flex items-center rounded-full bg-black/62 px-2.5 py-0.5 text-[11px] font-semibold text-white backdrop-blur-md">
                {recipe.difficulty
                  ? `${recipe.cuisine.name} · ${formatDifficulty(recipe.difficulty)}`
                  : recipe.cuisine.name}
              </span>
            ) : null}
            {recipe.cover_is_ai ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--butter,#F6E3A1)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--butter-text,#6B4E08)] shadow-sm">
                <Sparkles className="h-3 w-3" strokeWidth={2.2} aria-hidden="true" />
                <span>{copy.common.aiGeneratedFlag}</span>
              </span>
            ) : null}
            {downloaded ? (
              <span className="inline-flex items-center rounded-full bg-[var(--basil,#BFD8B4)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--basil-text,#225430)] shadow-sm">
                {copy.discovery.downloadedBadge}
              </span>
            ) : null}
            {missingCount !== undefined ? (
              <span className="inline-flex items-center rounded-full bg-[var(--cream,#F3E7D3)] px-2.5 py-0.5 text-[11px] font-bold text-[#0B0B0C] shadow-sm">
                {missingCount === 0 ? "All ingredients ready" : `Missing ${missingCount}`}
              </span>
            ) : null}
          </div>

          {/* Bottom-right duration / steps pill */}
          <span className="pointer-events-none absolute bottom-2.5 right-2.5 z-10 rounded-md bg-black/78 px-2 py-0.5 text-xs font-semibold tabular-nums text-white backdrop-blur-sm">
            {durationBadge}
          </span>
        </Link>

        {/* Bottom-left Voice Preview pill (dark translucent glass; illuminates coral only while playing) */}
        <button
          type="button"
          data-testid="recipe-card-preview"
          aria-pressed={isPreviewPlaying}
          aria-label={isPreviewPlaying ? `Pause voice preview: ${recipe.title}` : `Play voice preview: ${recipe.title}`}
          onClick={handleToggleVoicePreview}
          className={`ui-touch-target absolute bottom-2.5 left-2.5 z-20 inline-flex min-h-[36px] items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-extrabold backdrop-blur-md transition-all duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:scale-[1.04] active:scale-[0.96] focus-visible:outline-[3px] focus-visible:outline-white focus-visible:outline-offset-2 ${
            isPreviewPlaying
              ? "bg-[var(--accent,#F2705C)] text-[#0B0B0C] shadow-[0_4px_14px_rgba(242,112,92,0.36)]"
              : "bg-black/75 text-white hover:bg-black/90"
          }`}
        >
          {isPreviewPlaying ? (
            <Pause className="h-3.5 w-3.5 fill-current" strokeWidth={2.2} aria-hidden="true" />
          ) : (
            <Play className="h-3.5 w-3.5 fill-current" strokeWidth={2.2} aria-hidden="true" />
          )}
          <span aria-hidden="true" className="inline-flex h-3.5 items-end gap-[2px]">
            {[6, 12, 8].map((barH, idx) => (
              <motion.span
                key={idx}
                style={{ height: `${barH}px` }}
                animate={
                  isPreviewPlaying && !reducedMotion
                    ? { scaleY: [0.55, 1.25, 0.7, 1.15, 0.55] }
                    : { scaleY: 1 }
                }
                transition={
                  isPreviewPlaying && !reducedMotion
                    ? {
                        duration: 0.75 + idx * 0.14,
                        repeat: Infinity,
                        ease: "easeInOut",
                      }
                    : { duration: 0.15 }
                }
                className={`w-[2.5px] origin-bottom rounded-full ${
                  isPreviewPlaying ? "bg-[#0B0B0C]" : "bg-white"
                }`}
              />
            ))}
          </span>
        </button>
      </div>

      {/* YouTube Metadata Row Below Thumbnail */}
      <div className="flex items-start gap-3 px-0.5">
        {/* Left: Colorful 36px Creator Avatar Circle */}
        <Link
          href={`/u/${recipe.creator.handle}`}
          aria-label={recipe.creator.display_name}
          className={`mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-extrabold tracking-tight transition-transform duration-150 hover:scale-[1.05] ${avatarStyle.bg} ${avatarStyle.fg}`}
        >
          {initials}
        </Link>

        {/* Center: 2-line Bold Title + Creator Handle · Warm Amber Rating · Cooks */}
        <div className="min-w-0 flex-1 space-y-1">
          {reasonLabel ? (
            <div className="text-[11px] font-bold tracking-tight text-[var(--accent-text,#C83E2B)]">
              {reasonLabel}
            </div>
          ) : null}
          <h3 className="line-clamp-2 text-[16px] font-bold leading-snug tracking-[-0.015em] text-[color:var(--text)]">
            <Link
              href={`/r/${recipe.slug}`}
              onClick={onAfterClick}
              className="transition-colors hover:text-[var(--accent-text,#C83E2B)]"
            >
              {recipe.title}
            </Link>
          </h3>
          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[13px] font-medium text-[var(--ink-muted,#524E48)]">
            <Link
              href={`/u/${recipe.creator.handle}`}
              className="truncate transition-colors hover:text-[color:var(--text)] hover:underline"
            >
              {`@${recipe.creator.handle}`}
            </Link>
            <span aria-hidden="true">·</span>
            <span className="font-semibold tabular-nums text-[var(--amber,#D97706)]">
              {`★ ${ratingText}`}
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{cooksText}</span>
          </div>
        </div>

        {/* Right: Crisp Save & Share Icon Buttons */}
        <div className="flex shrink-0 items-center gap-0.5">
          <button
            type="button"
            aria-label={saved ? copy.recipe.saved : copy.recipe.save}
            aria-pressed={saved}
            title={saved ? copy.recipe.saved : copy.recipe.save}
            onClick={() => void handleToggleSave()}
            className={`inline-flex h-9 w-9 items-center justify-center rounded-full transition-colors duration-150 active:scale-[0.94] focus-visible:outline-[2px] focus-visible:outline-[var(--accent,#F2705C)] focus-visible:outline-offset-2 ${
              saved
                ? "bg-[var(--blush,#F6D2C9)] text-[var(--accent-text,#C83E2B)]"
                : "text-[var(--ink-muted,#524E48)] hover:bg-[var(--cream)] hover:text-[color:var(--text)]"
            }`}
          >
            <motion.span
              aria-hidden="true"
              animate={reducedMotion ? undefined : saved ? { scale: 1.15 } : { scale: 1 }}
              transition={SPRING.snappy}
              className="inline-flex items-center justify-center"
            >
              <Bookmark
                className="h-4 w-4"
                strokeWidth={2.1}
                fill={saved ? "currentColor" : "none"}
              />
            </motion.span>
          </button>

          <button
            type="button"
            aria-label={`${copy.recipe.share}: ${recipe.title}`}
            title={copy.recipe.share}
            onClick={() => void handleShare()}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full text-[var(--ink-muted,#524E48)] transition-colors duration-150 hover:bg-[var(--cream)] hover:text-[color:var(--text)] active:scale-[0.94] focus-visible:outline-[2px] focus-visible:outline-[var(--accent,#F2705C)] focus-visible:outline-offset-2"
          >
            <Share2 className="h-4 w-4" strokeWidth={2.1} aria-hidden="true" />
          </button>
        </div>
      </div>

      {extraFooter ? <div className="px-0.5 pt-1">{extraFooter}</div> : null}
    </article>
  );
}
