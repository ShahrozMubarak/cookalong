"use client";

import Link from "next/link";
import { copy } from "@cookalong/config";
import { Badge, Button, Dialog, Sheet } from "@cookalong/ui";
import type { MockRecipeDetail } from "@/mocks/fixtures/recipes";

const SHORTCUTS = [
  { key: "Space", action: "Play / pause audio" },
  { key: "← / →", action: "Previous / next step" },
  { key: "R", action: "Replay current step" },
  { key: "T", action: "Start step timer" },
  { key: "S", action: "Open steps list" },
  { key: "?", action: "Toggle shortcuts help" },
  { key: "Esc", action: "Exit confirmation" },
];

export function CookingDialogs({
  recipe,
  currentStepIndex,
  stepsOpen,
  onStepsOpenChange,
  onSelectStep,
  exitOpen,
  onExitOpenChange,
  onConfirmLeave,
  shortcutsOpen,
  onShortcutsOpenChange,
}: {
  recipe: MockRecipeDetail;
  currentStepIndex: number;
  stepsOpen: boolean;
  onStepsOpenChange: (open: boolean) => void;
  onSelectStep: (idx: number) => void;
  exitOpen: boolean;
  onExitOpenChange: (open: boolean) => void;
  onConfirmLeave: () => void;
  shortcutsOpen: boolean;
  onShortcutsOpenChange: (open: boolean) => void;
}) {
  return (
    <>
      <Sheet
        open={stepsOpen}
        onOpenChange={onStepsOpenChange}
        title={copy.cooking.stepsList}
      >
        <ol className="space-y-2 text-sm">
          {recipe.steps.map((step, idx) => {
            const isCurrent = idx === currentStepIndex;
            const isDone = idx < currentStepIndex;
            const durationSec = Math.round(
              ((step.audio_end_ms ?? 12_000) - (step.audio_start_ms ?? 0)) / 1000,
            );
            return (
              <li key={step.id}>
                <button
                  type="button"
                  onClick={() => {
                    onSelectStep(idx);
                    onStepsOpenChange(false);
                  }}
                  aria-current={isCurrent ? "step" : undefined}
                  className="ui-touch-target w-full border border-[var(--ui-border)] p-3 text-left flex items-center justify-between gap-2"
                >
                  <div>
                    <div className="font-medium">{`Step ${step.position}: ${step.title}`}</div>
                    <div className="text-xs text-[var(--ui-muted)]">{`${durationSec}s`}</div>
                  </div>
                  <div className="flex items-center gap-1">
                    {isCurrent ? <Badge tone="info">Current</Badge> : null}
                    {isDone ? <Badge>Done</Badge> : null}
                  </div>
                </button>
              </li>
            );
          })}
        </ol>
      </Sheet>

      <Dialog
        open={exitOpen}
        onOpenChange={onExitOpenChange}
        title={copy.cooking.exitDialogTitle}
        description={copy.cooking.exitDialogBody}
      >
        <div className="flex flex-wrap gap-2">
          <Button type="button" onClick={() => onExitOpenChange(false)}>
            {copy.cooking.keepCooking}
          </Button>
          <Button type="button" variant="secondary" onClick={onConfirmLeave}>
            {copy.cooking.leaveCooking}
          </Button>
        </div>
      </Dialog>

      <Dialog
        open={shortcutsOpen}
        onOpenChange={onShortcutsOpenChange}
        title={copy.cooking.shortcutsTitle}
      >
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
          {SHORTCUTS.map((s) => (
            <div key={s.key} className="contents">
              <dt className="font-mono font-semibold">{s.key}</dt>
              <dd>{s.action}</dd>
            </div>
          ))}
        </dl>
      </Dialog>
    </>
  );
}

export function CookingCompletionSkeleton({
  recipe,
  onCookAgain,
}: {
  recipe: MockRecipeDetail;
  onCookAgain: () => void;
}) {
  return (
    <main className="mx-auto max-w-xl p-6 space-y-6">
      <section aria-label={copy.cooking.completedTitle} className="border border-[var(--ui-border)] p-6 space-y-4">
        <h1 className="text-2xl font-semibold">{copy.cooking.completedTitle}</h1>
        <p className="text-sm text-[var(--ui-muted)]">{`${recipe.title} · ${copy.cooking.completedSubtitle}`}</p>
        <div className="flex flex-wrap gap-3">
          <Button type="button" onClick={onCookAgain}>
            {copy.cooking.cookAgain}
          </Button>
          <Link
            href={`/r/${recipe.slug}`}
            className="ui-touch-target inline-flex items-center border border-[var(--ui-border)] px-4 text-sm font-medium"
          >
            {copy.cooking.backToRecipe}
          </Link>
        </div>
      </section>
    </main>
  );
}
