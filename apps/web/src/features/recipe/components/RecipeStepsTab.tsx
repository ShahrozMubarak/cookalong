"use client";

import Link from "next/link";
import { copy } from "@cookalong/config";
import { Badge, Button, Chip } from "@cookalong/ui";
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

          return (
            <li
              key={step.id}
              className="border border-[var(--ui-border)] bg-[var(--ui-bg)] p-4 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-semibold">
                  {`Step ${step.position}${step.title ? `: ${step.title}` : ""}`}
                </h2>
                <div className="flex flex-wrap items-center gap-2">
                  {step.timer_seconds ? (
                    <Badge>{`${Math.round(step.timer_seconds / 60)} min ${step.timer_label || "timer"}`}</Badge>
                  ) : null}
                  {step.audio_media_id ? (
                    <Button
                      type="button"
                      variant="secondary"
                      aria-pressed={isStepPlaying}
                      onClick={() => handlePlayStep(idx)}
                    >
                      {isStepPlaying ? copy.recipe.pausePreview : `${copy.recipe.playStepClip} ${step.position}`}
                    </Button>
                  ) : null}
                </div>
              </div>

              <p className="text-sm">{step.text}</p>

              {step.tip ? (
                <p className="text-xs text-[var(--ui-muted)]">{`Tip: ${step.tip}`}</p>
              ) : null}

              {visibleMedia.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {visibleMedia.map((item) => {
                    const isAi = item.source === "ai" || Boolean(item.media?.ai_generated);
                    return (
                      <div
                        key={item.id}
                        className="border border-[var(--ui-border)] bg-[var(--ui-surface)] p-2 text-xs space-y-1"
                      >
                        <div>{item.alt_text || `Step ${step.position} photo`}</div>
                        {isAi ? <Badge tone="warn">{copy.common.aiGeneratedFlag}</Badge> : null}
                      </div>
                    );
                  })}
                </div>
              ) : null}

              {approvedCues.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {approvedCues.map((cue) => (
                    <Chip key={cue.id}>{`${cue.kind}: ${cue.text}`}</Chip>
                  ))}
                </div>
              ) : null}

              <div>
                <Link
                  href={`/cook/${recipe.id}?step=${step.position}`}
                  className="ui-touch-target inline-flex items-center text-sm underline"
                >
                  {copy.recipe.jumpIntoStep}
                </Link>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
