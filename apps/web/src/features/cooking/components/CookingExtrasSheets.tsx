"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { copy } from "@cookalong/config";
import {
  Badge,
  Button,
  Checkbox,
  ErrorState,
  Sheet,
  Skeleton,
  Switch,
  Textarea,
  useToast,
} from "@cookalong/ui";
import { analyticsClient } from "@/lib/analytics";
import { recipeKeys } from "@/lib/query-keys";
import { useSession } from "@/lib/session";
import type { MockRecipeDetail } from "@/mocks/fixtures/recipes";
import { useCookingStore, type UnitPreference } from "@/stores/cookingStore";
import { useOfflineStore } from "@/stores/offlineStore";
import { useUiStore } from "@/stores/uiStore";
import { VoiceOrb, type VoiceOrbState } from "@/features/voice";

const RESCUE_PROBLEMS: Array<{ code: string; label: string }> = [
  { code: "too_salty", label: "Too salty" },
  { code: "too_spicy", label: "Too spicy" },
  { code: "too_thin", label: "Too thin" },
  { code: "too_thick", label: "Too thick" },
  { code: "burnt_bottom", label: "Burnt bottom" },
  { code: "split_sauce", label: "Split sauce" },
  { code: "flat_flavor", label: "Bland / flat flavor" },
  { code: "undercooked_meat", label: "Undercooked" },
  { code: "overcooked_veg", label: "Overcooked" },
  { code: "bitter", label: "Bitter / off-balance" },
];

interface ScaledRow {
  id: string;
  display_text: string;
  optional?: boolean;
  desi_translation?: { display_text: string } | null;
}

interface RescueTip {
  id: string | null;
  problem: string;
  step_position: number | null;
  text: string;
  source: "creator" | "curated" | "ai";
}

interface FaqStepGroup {
  step_id: string;
  items: Array<{
    question: { id: string; body: string; author: { display_name: string } };
    answers: Array<{ id: string; body: string; is_creator_answer: boolean; author: { display_name: string } }>;
  }>;
}

interface StepComment {
  id: string;
  body: string;
  pinned?: boolean;
  has_creator_answer?: boolean;
  author: { display_name: string };
  replies?: Array<{ id: string; body: string; author?: { display_name?: string } }>;
}

export function CookingExtrasSheets({
  recipe,
  activeStep,
  ingredientsOpen,
  onIngredientsOpenChange,
  rescueOpen,
  onRescueOpenChange,
  askOpen,
  onAskOpenChange,
  moreOpen,
  onMoreOpenChange,
  voiceAvailable,
  voiceStatus,
  sfxEnabled,
  onSfxEnabledChange,
  keepAwakePref,
  onKeepAwakePrefChange,
  voiceOrbState = "idle",
  voiceLevel = 0,
}: {
  recipe: MockRecipeDetail;
  activeStep: MockRecipeDetail["steps"][number];
  ingredientsOpen: boolean;
  onIngredientsOpenChange: (open: boolean) => void;
  rescueOpen: boolean;
  onRescueOpenChange: (open: boolean) => void;
  askOpen: boolean;
  onAskOpenChange: (open: boolean) => void;
  moreOpen: boolean;
  onMoreOpenChange: (open: boolean) => void;
  voiceAvailable: boolean;
  voiceStatus: "off" | "listening" | "paused_for_audio" | "unsupported";
  sfxEnabled: boolean;
  onSfxEnabledChange: (enabled: boolean) => void;
  keepAwakePref: boolean;
  onKeepAwakePrefChange: (enabled: boolean) => void;
  voiceOrbState?: VoiceOrbState;
  voiceLevel?: number;
}) {
  const { notify } = useToast();
  const queryClient = useQueryClient();
  const { status: sessionStatus } = useSession();
  const online = useOfflineStore((s) => s.online);

  const servings = useCookingStore((s) => s.servings);
  const setServings = useCookingStore((s) => s.setServings);
  const unitSystem = useCookingStore((s) => s.unitSystem);
  const setUnitSystem = useCookingStore((s) => s.setUnitSystem);
  const checkedIngredients = useCookingStore((s) => s.checkedIngredients);
  const toggleIngredient = useCookingStore((s) => s.toggleIngredient);
  const autoAdvance = useCookingStore((s) => s.autoAdvance);
  const setAutoAdvance = useCookingStore((s) => s.setAutoAdvance);
  const voiceEnabled = useCookingStore((s) => s.voiceEnabled);
  const setVoiceEnabled = useCookingStore((s) => s.setVoiceEnabled);

  const textSize = useUiStore((s) => s.textSize);
  const setTextSize = useUiStore((s) => s.setTextSize);
  const alwaysShowTranscript = useUiStore((s) => s.alwaysShowTranscript);
  const setAlwaysShowTranscript = useUiStore((s) => s.setAlwaysShowTranscript);
  const kitchenMode = useUiStore((s) => s.kitchenMode);
  const setKitchenMode = useUiStore((s) => s.setKitchenMode);

  const [selectedProblem, setSelectedProblem] = useState<string | null>(null);
  const [rescueResult, setRescueResult] = useState<{
    problem: string;
    food_safety: boolean;
    tips: RescueTip[];
  } | null>(null);
  const [questionDraft, setQuestionDraft] = useState("");
  const [showVoiceHelp, setShowVoiceHelp] = useState(false);

  const scaledQuery = useQuery({
    queryKey: recipeKeys.scaled(recipe.id, servings, unitSystem, false),
    enabled: ingredientsOpen && online,
    queryFn: async () => {
      const qs = new URLSearchParams({
        servings: String(servings),
        unit_system: unitSystem,
      });
      const res = await fetch(
        `/api/v1/recipes/${encodeURIComponent(recipe.id)}/scaled?${qs.toString()}`,
        { credentials: "include" },
      );
      if (!res.ok) throw new Error("Could not scale ingredients");
      return (await res.json()) as { warnings?: string[]; ingredients: ScaledRow[] };
    },
  });

  const rescueMutation = useMutation({
    mutationFn: async (problem: string) => {
      const res = await fetch(`/api/v1/recipes/${encodeURIComponent(recipe.id)}/rescue`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ problem, step_position: activeStep.position }),
      });
      if (!res.ok) throw new Error("Rescue tips unavailable right now.");
      return (await res.json()) as { problem: string; food_safety: boolean; tips: RescueTip[] };
    },
    onSuccess: (data) => {
      setRescueResult(data);
      void analyticsClient.track({
        kind: "rescue_open",
        recipeId: recipe.id,
        stepId: activeStep.id,
        stepPosition: activeStep.position,
      });
    },
  });

  const faqQuery = useQuery({
    queryKey: recipeKeys.faq(recipe.id),
    enabled: askOpen && online,
    queryFn: async () => {
      const res = await fetch(`/api/v1/recipes/${encodeURIComponent(recipe.id)}/faq`, {
        credentials: "include",
      });
      if (!res.ok) throw new Error("Could not load step FAQ");
      return (await res.json()) as { steps: FaqStepGroup[] };
    },
  });

  const commentsQuery = useQuery({
    queryKey: recipeKeys.comments(recipe.id, activeStep.id),
    enabled: askOpen && online,
    queryFn: async () => {
      const qs = new URLSearchParams({ step_id: activeStep.id, kind: "question" });
      const res = await fetch(
        `/api/v1/recipes/${encodeURIComponent(recipe.id)}/comments?${qs.toString()}`,
        { credentials: "include" },
      );
      if (!res.ok) throw new Error("Could not load step questions");
      return (await res.json()) as { data: StepComment[] };
    },
  });

  const askMutation = useMutation({
    mutationFn: async (body: string) => {
      const res = await fetch(`/api/v1/recipes/${encodeURIComponent(recipe.id)}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          step_id: activeStep.id,
          kind: "question",
          body,
        }),
      });
      if (!res.ok) throw new Error("Could not post question");
      return res.json();
    },
    onSuccess: () => {
      setQuestionDraft("");
      void analyticsClient.track({
        kind: "question",
        recipeId: recipe.id,
        stepId: activeStep.id,
        stepPosition: activeStep.position,
      });
      void queryClient.invalidateQueries({
        queryKey: recipeKeys.comments(recipe.id, activeStep.id),
      });
    },
    onError: () => {
      notify({ title: copy.errors.unknown, tone: "error" });
    },
  });

  const handleReportProblem = async () => {
    if (sessionStatus !== "authed") {
      notify({ title: "Log in to submit a recipe report.", tone: "info" });
      return;
    }
    const res = await fetch("/api/v1/reports", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({
        target_kind: "recipe",
        target_id: recipe.id,
        reason: `Cooking mode step ${activeStep.position} report`,
      }),
    }).catch(() => null);
    if (res?.ok) {
      notify({ title: copy.recipe.reportedToast, tone: "success" });
    } else {
      notify({ title: copy.errors.unknown, tone: "error" });
    }
  };

  const ingredientRows: ScaledRow[] =
    scaledQuery.data?.ingredients ??
    recipe.ingredients.map((item) => ({
      id: item.id,
      display_text: item.raw_text,
      optional: item.optional,
      desi_translation: null,
    }));

  const stepFaqs =
    faqQuery.data?.steps.find((group) => group.step_id === activeStep.id)?.items ?? [];

  const speakTip = (text: string) => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      const utterance = new SpeechSynthesisUtterance(text);
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(utterance);
    }
  };

  return (
    <>
      <Sheet
        open={ingredientsOpen}
        onOpenChange={onIngredientsOpenChange}
        title={copy.cooking.ingredientsTitle}
      >
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border border-[var(--ui-border)] p-3">
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium">{copy.recipe.servingsLabel}</span>
              <Button
                type="button"
                variant="secondary"
                aria-label="Decrease cooking servings"
                onClick={() => setServings(Math.max(1, servings - 1))}
              >
                −
              </Button>
              <span data-testid="cooking-servings-value" className="min-w-[2ch] text-center font-semibold">
                {servings}
              </span>
              <Button
                type="button"
                variant="secondary"
                aria-label="Increase cooking servings"
                onClick={() => setServings(Math.min(50, servings + 1))}
              >
                +
              </Button>
            </div>

            <div role="group" aria-label={copy.recipe.unitsLabel} className="flex flex-wrap gap-1">
              {(["metric", "us", "desi"] as UnitPreference[]).map((opt) => (
                <Button
                  key={opt}
                  type="button"
                  variant={unitSystem === opt ? "primary" : "secondary"}
                  aria-pressed={unitSystem === opt}
                  onClick={() => setUnitSystem(opt)}
                >
                  {copy.recipe.unitOptions[opt]}
                </Button>
              ))}
            </div>
          </div>

          {scaledQuery.isFetching ? <Skeleton className="h-24 w-full" /> : null}

          <ul className="divide-y divide-[var(--ui-border)] border border-[var(--ui-border)]">
            {ingredientRows.map((row) => (
              <li key={row.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                <Checkbox
                  label={row.display_text}
                  checked={checkedIngredients.includes(row.id)}
                  onCheckedChange={() => toggleIngredient(row.id)}
                />
                {row.desi_translation ? <Badge>{row.desi_translation.display_text}</Badge> : null}
              </li>
            ))}
          </ul>
        </div>
      </Sheet>

      <Sheet
        open={rescueOpen}
        onOpenChange={onRescueOpenChange}
        title={copy.cooking.rescueTitle}
      >
        <div className="space-y-4">
          <p className="text-sm text-[var(--ui-muted)]">{copy.cooking.rescueSubtitle}</p>
          <div className="flex flex-wrap gap-2" role="group" aria-label={copy.cooking.rescueTitle}>
            {RESCUE_PROBLEMS.map((item) => (
              <Button
                key={item.code}
                type="button"
                variant={selectedProblem === item.code ? "primary" : "secondary"}
                aria-pressed={selectedProblem === item.code}
                onClick={() => {
                  setSelectedProblem(item.code);
                  rescueMutation.mutate(item.code);
                }}
              >
                {item.label}
              </Button>
            ))}
          </div>

          {rescueMutation.isPending ? <Skeleton className="h-20 w-full" /> : null}
          {rescueMutation.isError ? <ErrorState message={copy.errors.unknown} /> : null}

          {rescueResult ? (
            <div className="space-y-3" data-testid="rescue-tips-panel">
              {rescueResult.food_safety ? (
                <div role="alert" className="border border-[var(--ui-border)] p-3 text-sm font-semibold">
                  {copy.cooking.rescueSafetyWarning}
                </div>
              ) : null}
              <ul className="space-y-2">
                {rescueResult.tips.map((tip, idx) => (
                  <li
                    key={tip.id ?? `${tip.problem}-${idx}`}
                    className="border border-[var(--ui-border)] p-3 text-sm space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <Badge>{tip.source}</Badge>
                      {typeof window !== "undefined" && "speechSynthesis" in window ? (
                        <Button type="button" variant="ghost" onClick={() => speakTip(tip.text)}>
                          Read tip
                        </Button>
                      ) : null}
                    </div>
                    <p>{tip.text}</p>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      </Sheet>

      <Sheet
        open={askOpen}
        onOpenChange={onAskOpenChange}
        title={`${copy.cooking.askTitle} · Step ${activeStep.position}`}
      >
        <div className="space-y-5">
          {!online ? (
            <p className="border border-[var(--ui-border)] p-3 text-sm">
              Posting and loading step Q&amp;A requires an internet connection. Your draft stays saved below.
            </p>
          ) : null}

          <section aria-label={copy.cooking.faqHeading} className="space-y-2">
            <h3 className="text-sm font-semibold">{copy.cooking.faqHeading}</h3>
            {stepFaqs.length > 0 ? (
              <ul className="space-y-2">
                {stepFaqs.map((item) => (
                  <li key={item.question.id} className="border border-[var(--ui-border)] p-3 text-sm space-y-2">
                    <div className="flex items-center gap-2">
                      <Badge tone="info">{copy.recipe.pinnedBadge}</Badge>
                      <span className="font-medium">{item.question.body}</span>
                    </div>
                    {item.answers.map((ans) => (
                      <p key={ans.id} className="text-xs text-[var(--ui-muted)]">
                        {`${ans.author.display_name}: ${ans.body}`}
                      </p>
                    ))}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-[var(--ui-muted)]">No pinned FAQ for this step.</p>
            )}
          </section>

          <section aria-label={copy.cooking.questionsHeading} className="space-y-2">
            <h3 className="text-sm font-semibold">{copy.cooking.questionsHeading}</h3>
            {commentsQuery.isFetching ? <Skeleton className="h-14 w-full" /> : null}
            {(commentsQuery.data?.data?.length ?? 0) > 0 ? (
              <ul className="space-y-2">
                {commentsQuery.data!.data.map((comment) => (
                  <li key={comment.id} className="border border-[var(--ui-border)] p-3 text-sm space-y-1">
                    <div className="font-medium">{comment.body}</div>
                    <div className="text-xs text-[var(--ui-muted)]">{comment.author.display_name}</div>
                    {comment.replies?.[0] ? (
                      <p className="text-xs">{`Answer: ${comment.replies[0].body}`}</p>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-[var(--ui-muted)]">{copy.cooking.noStepQuestions}</p>
            )}
          </section>

          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              const text = questionDraft.trim();
              if (!text || !online) return;
              askMutation.mutate(text);
            }}
          >
            <Textarea
              label={copy.cooking.askTitle}
              placeholder={copy.cooking.askPlaceholder}
              value={questionDraft}
              onChange={(e) => setQuestionDraft(e.target.value)}
            />
            <Button
              type="submit"
              disabled={!online || askMutation.isPending || questionDraft.trim().length === 0}
            >
              {copy.cooking.askSubmit}
            </Button>
          </form>
        </div>
      </Sheet>

      <Sheet
        open={moreOpen}
        onOpenChange={onMoreOpenChange}
        title={copy.cooking.moreTitle}
      >
        <div className="space-y-5">
          <Switch
            label={copy.cooking.autoAdvanceLabel}
            checked={autoAdvance}
            onCheckedChange={setAutoAdvance}
          />

          <Switch
            label={copy.cooking.keepAwakeLabel}
            checked={keepAwakePref}
            onCheckedChange={onKeepAwakePrefChange}
          />

          <Switch
            label={copy.cooking.soundEffectsLabel}
            checked={sfxEnabled}
            onCheckedChange={onSfxEnabledChange}
          />

          <Switch
            label={copy.cooking.showTranscriptLabel}
            checked={alwaysShowTranscript}
            onCheckedChange={setAlwaysShowTranscript}
          />

          <div className="space-y-1">
            <Switch
              label={copy.theme.kitchenModeLabel}
              checked={kitchenMode}
              onCheckedChange={setKitchenMode}
            />
            <p className="text-xs text-[color:var(--text)]">{copy.theme.kitchenModeHint}</p>
          </div>

          <div className="space-y-2">
            <span className="block text-sm font-medium">{copy.cooking.textSizeLabel}</span>
            <div role="group" aria-label={copy.cooking.textSizeLabel} className="flex flex-wrap gap-2">
              {(
                [
                  { id: "normal", label: "Normal" },
                  { id: "large", label: "Large" },
                  { id: "xl", label: "XL" },
                ] as const
              ).map((opt) => (
                <Button
                  key={opt.id}
                  type="button"
                  variant={textSize === opt.id ? "primary" : "secondary"}
                  aria-pressed={textSize === opt.id}
                  onClick={() => setTextSize(opt.id)}
                >
                  {opt.label}
                </Button>
              ))}
            </div>
          </div>

          {voiceAvailable ? (
            <div className="space-y-2 border border-[var(--ui-border)] p-3">
              <div className="flex items-center justify-between gap-2">
                <Switch
                  label={copy.cooking.voiceControlLabel}
                  checked={voiceEnabled}
                  onCheckedChange={setVoiceEnabled}
                />
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setShowVoiceHelp((v) => !v)}
                >
                  ?
                </Button>
              </div>
              <div className="flex flex-col items-center py-2">
                <VoiceOrb
                  size={120}
                  state={voiceOrbState}
                  level={voiceLevel}
                  onToggle={() => setVoiceEnabled(!voiceEnabled)}
                  showPrivacyCue
                />
              </div>
              {voiceEnabled ? (
                <Badge tone="info">
                  {voiceStatus === "paused_for_audio"
                    ? copy.cooking.voicePausedDuringAudio
                    : copy.cooking.voiceListening}
                </Badge>
              ) : null}
              {showVoiceHelp ? (
                <p className="text-xs text-[var(--ui-muted)]">{copy.cooking.voiceControlHint}</p>
              ) : null}
            </div>
          ) : null}

          <div className="pt-2 border-t border-[var(--ui-border)]">
            <Button type="button" variant="secondary" onClick={() => void handleReportProblem()}>
              {copy.cooking.reportProblem}
            </Button>
          </div>
        </div>
      </Sheet>
    </>
  );
}
