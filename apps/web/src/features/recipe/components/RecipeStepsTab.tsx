"use client";

import Link from "next/link";
import { ArrowRight, Flame, Pause, Play, Sparkles, Timer, Volume2 } from "lucide-react";
import { copy } from "@cookalong/config";
import { Badge, Button, Chip } from "@cookalong/ui";
import { getStepImageUrl } from "@/lib/recipeMedia";
import type { MockRecipeDetail } from "@/mocks/fixtures/recipes";
import { usePlayerStore } from "@/stores/playerStore";

export function RecipeStepsTab({ recipe }: { recipe: MockRecipeDetail }) {
  const playerRecipeId = usePlayerStore((s) => s.recipeId);
  const playerStepIndex = usePlayerStore((s) => s.stepIndex);
  const playerPlaying = usePlayerStore((s) => s.playing);
  const loadRecipe = usePlayerStore((s) => s.loadRecipe);
  const setStepIndex = usePlayerStore((s) => s.setStepIndex);
  const setPlaying = usePlayerStore((s) => s.setPlaying);

  function handlePlayStep(idx: number) {
    if (playerRecipeId !== recipe.id) {
      loadRecipe({
        recipeId: recipe.id,
        recipeSlug: recipe.slug,
        recipeTitle: recipe.title,
        stepIndex: idx,
        totalSteps: recipe.steps.length,
      });
      setPlaying(true);
      return;
    }
    if (playerStepIndex === idx) {
      setPlaying(!playerPlaying);
      return;
    }
    setStepIndex(idx);
    setPlaying(true);
  }

  return (
    <section aria-label={copy.recipe.tabs.steps} className="space-y-4">
      <ol className="space-y-4">
        {recipe.steps.map((step, idx) => {
          // Honesty Rule 6: unapproved AI images must never render on public pages
          const visibleMedia = step.media.filter((m) => m.source !== "ai" || m.approved);
          const approvedCues = step.cues.filter((c) => c.approved);
          const isStepPlaying =
            playerRecipeId === recipe.id && playerStepIndex === idx && playerPlaying;

          const primaryApprovedVariantUrl = (() => {
            const first = visibleMedia[0]?.media?.variants;
            if (Array.isArray(first)) {
              for (const entry of first) {
                if (entry && typeof entry === "object" && "url" in entry) {
                  const candidate = (entry as { url?: unknown }).url;
                  if (typeof candidate === "string") return candidate;
                }
              }
            } else if (first && typeof first === "object") {
              for (const v of Object.values(first as Record<string, unknown>)) {
                if (typeof v === "string") return v;
              }
            }
            return null;
          })();
          const stageImageUrl = getStepImageUrl(
            idx,
            `${step.title ?? ""} ${step.text}`,
            primaryApprovedVariantUrl,
          );

          return (
            <li
              key={step.id}
              className={`rounded-2xl border p-4 sm:p-5 transition-colors ${
                isStepPlaying
                  ? "border-[var(--accent,#F2705C)] bg-[var(--cream,#F3E7D3)]/50"
                  : "border-[var(--border)] bg-[var(--surface)]"
              }`}
            >
              <div className="flex flex-col gap-4 sm:flex-row">
                {/* 16:9 Real Cooking-Stage Thumbnail */}
                <div className="relative aspect-video w-full shrink-0 overflow-hidden rounded-xl bg-[var(--cream)] sm:w-44 md:w-52">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={stageImageUrl}
                    alt={visibleMedia[0]?.alt_text || `Step ${step.position} cooking stage`}
                    className="h-full w-full object-cover"
                  />
                  <span className="absolute left-2.5 top-2.5 inline-flex h-7 min-w-[28px] items-center justify-center rounded-full bg-[var(--accent,#F2705C)] px-2 text-xs font-extrabold text-[#0B0B0C] shadow-sm">
                    {step.position}
                  </span>
                  {step.timer_seconds ? (
                    <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-md bg-black/78 px-2 py-0.5 text-[11px] font-bold tabular-nums text-white">
                      <Timer aria-hidden="true" className="h-3 w-3 text-[#F6E3A1]" />
                      {`${Math.max(1, Math.round(step.timer_seconds / 60))}m`}
                    </span>
                  ) : null}
                </div>

                {/* Step Details & Controls */}
                <div className="min-w-0 flex-1 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <h2 className="text-base font-extrabold tracking-[-0.015em] text-[color:var(--text)]">
                      {`Step ${step.position}${step.title ? `: ${step.title}` : ""}`}
                    </h2>

                    <div className="flex flex-wrap items-center gap-2">
                      {step.timer_seconds ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[var(--butter,#F6E3A1)] px-2.5 py-1 text-xs font-bold text-[var(--butter-text,#6B4E08)]">
                          <Timer aria-hidden="true" className="h-3.5 w-3.5" />
                          {`${Math.round(step.timer_seconds / 60)} min ${step.timer_label || "timer"}`}
                        </span>
                      ) : null}

                      {step.audio_media_id ? (
                        <Button
                          type="button"
                          variant={isStepPlaying ? "accent" : "secondary"}
                          aria-pressed={isStepPlaying}
                          onClick={() => handlePlayStep(idx)}
                          className="!min-h-[38px] !px-3.5 !py-1.5 text-xs"
                        >
                          {isStepPlaying ? (
                            <Pause aria-hidden="true" className="h-3.5 w-3.5" />
                          ) : (
                            <Play aria-hidden="true" className="h-3.5 w-3.5" />
                          )}
                          <span>
                            {isStepPlaying
                              ? copy.recipe.pausePreview
                              : `${copy.recipe.playStepClip} ${step.position}`}
                          </span>
                        </Button>
                      ) : null}
                    </div>
                  </div>

                  <p className="text-sm leading-relaxed text-[color:var(--text)]">{step.text}</p>

                  {step.tip ? (
                    <div className="flex items-start gap-2 rounded-xl bg-[var(--butter,#F6E3A1)]/45 px-3 py-2 text-xs font-semibold text-[var(--butter-text,#6B4E08)]">
                      <Sparkles aria-hidden="true" className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      <span>{`Tip: ${step.tip}`}</span>
                    </div>
                  ) : null}

                  {visibleMedia.length > 0 ? (
                    <div className="flex flex-wrap gap-2">
                      {visibleMedia.map((item) => {
                        const isAi = item.source === "ai" || Boolean(item.media?.ai_generated);
                        return (
                          <div
                            key={item.id}
                            className="inline-flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-1.5 text-xs"
                          >
                            <span className="font-semibold text-[color:var(--text)]">
                              {item.alt_text || `Step ${step.position} photo`}
                            </span>
                            {isAi ? <Badge tone="warn">{copy.common.aiGeneratedFlag}</Badge> : null}
                          </div>
                        );
                      })}
                    </div>
                  ) : null}

                  {approvedCues.length > 0 ? (
                    <div className="flex flex-wrap gap-2">
                      {approvedCues.map((cue) => (
                        <Chip key={cue.id}>
                          <span className="inline-flex items-center gap-1">
                            <Volume2 aria-hidden="true" className="h-3 w-3 text-[var(--accent-text,#C83E2B)]" />
                            {`${cue.kind}: ${cue.text}`}
                          </span>
                        </Chip>
                      ))}
                    </div>
                  ) : null}

                  <div className="pt-0.5">
                    <Link
                      href={`/cook/${recipe.id}?step=${step.position}`}
                      className="ui-touch-target inline-flex items-center gap-1.5 text-xs font-bold text-[var(--accent-text,#C83E2B)] hover:underline"
                    >
                      <Flame aria-hidden="true" className="h-3.5 w-3.5" />
                      <span>{copy.recipe.jumpIntoStep}</span>
                      <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
