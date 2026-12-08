"use client";

import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { copy } from "@cookalong/config";
import { Badge, Button, Dialog, Input, useToast } from "@cookalong/ui";
import { uploadStudioMedia } from "@/lib/studio/uploadManager";
import { island } from "@/lib/island";
import { recipeKeys, studioKeys } from "@/lib/query-keys";
import type { BuilderRecipe, BuilderTab } from "../builder/types";

interface EstimateResponse {
  estimated_credits: number;
  estimated_cost_usd: number;
  breakdown: {
    transcribe: number;
    structure: number;
    images: number;
    sfx: number;
  };
  balance: number;
  sufficient: boolean;
  daily_budget_remaining_usd: number;
  budget_ok: boolean;
}

interface AiJobData {
  id: string;
  recipe_id: string;
  kind: string;
  status: "queued" | "running" | "paused_budget" | "succeeded" | "failed" | "cancelled";
  progress: number;
  credits_charged: number;
  error?: { code?: string; message: string } | null;
  children?: Array<{
    id: string;
    kind: string;
    status: "queued" | "running" | "paused_budget" | "succeeded" | "failed" | "cancelled";
    progress: number;
    error?: { code?: string; message: string } | null;
  }>;
}

interface ReviewResponse {
  recipe_id: string;
  status: string;
  title: string;
  auto_approve_ai_images: boolean;
  images_pending: number;
  cues_pending: number;
  readiness: {
    ready_to_publish: boolean;
    blockers: Array<{ code: string; path: string; message: string }>;
  };
  steps: Array<{
    step_id: string;
    position: number;
    title: string;
    media: Array<{
      id: string;
      step_id: string;
      media_id: string;
      source: "creator" | "ai";
      alt_text: string;
      approved: boolean;
      ai_generated: boolean;
      ai_model: string | null;
      ai_prompt_hash: string | null;
    }>;
    cues: Array<{
      id: string;
      kind: string;
      text: string;
      source: "creator" | "ai";
      approved: boolean;
      suggestion_message: string | null;
    }>;
  }>;
}

const ASSIST_STAGE_OPTIONS = [
  "transcribe",
  "plan_visuals",
  "gen_images",
  "suggest_sfx",
  "enrich_metadata",
] as const;

export function AiTabPanel({
  recipe,
  onJumpToTab,
  onRecipeRefresh,
}: {
  recipe: BuilderRecipe;
  onJumpToTab: (tab: BuilderTab, stepPosition?: number) => void;
  onRecipeRefresh: () => void;
}) {
  const queryClient = useQueryClient();
  const { notify } = useToast();

  const [selectedStages, setSelectedStages] = useState<string[]>([...ASSIST_STAGE_OPTIONS]);
  const [estimateOpen, setEstimateOpen] = useState(false);
  const [pendingMode, setPendingMode] = useState<"magic" | "assist">("magic");
  const [estimateData, setEstimateData] = useState<EstimateResponse | null>(null);
  const [quotaError, setQuotaError] = useState<string | null>(null);
  const [activeJobId, setActiveJobId] = useState<string | null>(null);
  const [promptOverrides, setPromptOverrides] = useState<Record<string, string>>({});
  const [quickTitle, setQuickTitle] = useState(recipe.title);
  const refreshedJobRef = useRef<string | null>(null);

  useEffect(() => {
    setQuickTitle(recipe.title);
  }, [recipe.title]);

  const creditsQuery = useQuery({
    queryKey: ["studio", "ai-credits"],
    queryFn: async () => {
      const res = await fetch("/api/v1/me/ai/credits", { credentials: "include" });
      if (!res.ok) return { balance: 0, tier: "free" };
      return (await res.json()) as { balance: number; tier: string };
    },
  });

  const jobsListQuery = useQuery({
    queryKey: studioKeys.recipeJobs(recipe.id),
    queryFn: async () => {
      const res = await fetch(`/api/v1/recipes/${encodeURIComponent(recipe.id)}/ai/jobs`, {
        credentials: "include",
      });
      if (!res.ok) return { data: [] as AiJobData[] };
      return (await res.json()) as { data: AiJobData[] };
    },
  });

  const latestJobFromList = jobsListQuery.data?.data[jobsListQuery.data.data.length - 1] ?? null;
  const effectiveJobId = activeJobId ?? latestJobFromList?.id ?? null;

  const jobDetailQuery = useQuery({
    queryKey: ["studio", "ai-job-detail", effectiveJobId],
    enabled: Boolean(effectiveJobId),
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      return status === "queued" || status === "running" ? 200 : false;
    },
    queryFn: async () => {
      const res = await fetch(`/api/v1/ai/jobs/${encodeURIComponent(effectiveJobId!)}`, {
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to load AI job.");
      return (await res.json()) as AiJobData;
    },
  });

  const activeJob = jobDetailQuery.data ?? latestJobFromList;

  const reviewQuery = useQuery({
    queryKey: studioKeys.recipeReview(recipe.id),
    queryFn: async () => {
      const res = await fetch(`/api/v1/recipes/${encodeURIComponent(recipe.id)}/ai/review`, {
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to load AI review.");
      return (await res.json()) as ReviewResponse;
    },
  });

  useEffect(() => {
    if (!activeJob) return;
    const activityId = `ai-build:${activeJob.id}`;
    if (activeJob.status === "queued" || activeJob.status === "running") {
      const runningChild = activeJob.children?.find((c) => c.status === "running");
      const stageLabel = runningChild?.kind ?? activeJob.kind;
      island.show({
        id: activityId,
        kind: "progress",
        data: {
          title: copy.island.aiBuildTitle,
          subtitle: stageLabel,
          progress: Math.round(activeJob.progress),
        },
      });
      return;
    }
    island.end(activityId);
  }, [activeJob]);

  useEffect(() => {
    const jobId = activeJob?.id;
    return () => {
      if (jobId) {
        island.end(`ai-build:${jobId}`);
      }
    };
  }, [activeJob?.id]);

  useEffect(() => {
    if (activeJob?.status === "succeeded" && refreshedJobRef.current !== activeJob.id) {
      refreshedJobRef.current = activeJob.id;
      void queryClient.invalidateQueries({ queryKey: studioKeys.recipeReview(recipe.id) });
      void queryClient.invalidateQueries({ queryKey: recipeKeys.detail(recipe.id) });
      void queryClient.invalidateQueries({ queryKey: studioKeys.aiUsage() });
      void queryClient.invalidateQueries({ queryKey: ["studio", "ai-credits"] });
      onRecipeRefresh();
    }
  }, [activeJob?.id, activeJob?.status, onRecipeRefresh, queryClient, recipe.id]);

  const estimateMutation = useMutation({
    mutationFn: async (mode: "magic" | "assist") => {
      setQuotaError(null);
      const includeStructure = mode === "magic";
      const includeImages = mode === "magic" || selectedStages.includes("gen_images");
      const includeSfx = mode === "magic" || selectedStages.includes("suggest_sfx");
      const res = await fetch("/api/v1/ai/estimate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          recipe_id: recipe.id,
          duration_ms: 120_000,
          include_structure: includeStructure,
          include_images: includeImages,
          include_sfx: includeSfx,
          estimated_images: includeImages ? 2 : 0,
        }),
      });
      if (!res.ok) throw new Error("Estimate failed.");
      return (await res.json()) as EstimateResponse;
    },
    onSuccess: (data, mode) => {
      setPendingMode(mode);
      setEstimateData(data);
      setEstimateOpen(true);
    },
    onError: () => notify({ title: copy.errors.unknown, tone: "error" }),
  });

  const buildMutation = useMutation({
    mutationFn: async () => {
      setQuotaError(null);
      const audioMediaId =
        recipe.steps.find((s) => Boolean(s.audio_media_id))?.audio_media_id ??
        "20000000-0000-4000-8000-000000000151";
      const res = await fetch(`/api/v1/recipes/${encodeURIComponent(recipe.id)}/ai/build`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          audio_media_id: audioMediaId,
          ...(pendingMode === "assist" ? { steps: selectedStages } : {}),
          duration_ms: 120_000,
          estimated_images: 2,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (res.status === 402) {
        setQuotaError(
          typeof json?.detail === "string" ? json.detail : "Out of monthly AI credits.",
        );
        return null;
      }
      if (!res.ok) throw new Error("Failed to start AI build.");
      return json as AiJobData;
    },
    onSuccess: (job) => {
      if (!job) return;
      setEstimateOpen(false);
      setActiveJobId(job.id);
      void queryClient.invalidateQueries({ queryKey: studioKeys.recipeJobs(recipe.id) });
      void queryClient.invalidateQueries({ queryKey: studioKeys.aiUsage() });
      void queryClient.invalidateQueries({ queryKey: ["studio", "ai-credits"] });
    },
    onError: () => notify({ title: copy.errors.unknown, tone: "error" }),
  });

  const retryMutation = useMutation({
    mutationFn: async (jobId: string) => {
      const res = await fetch(`/api/v1/ai/jobs/${encodeURIComponent(jobId)}/retry`, {
        method: "POST",
        credentials: "include",
      });
      if (!res.ok) throw new Error("Retry failed.");
      return (await res.json()) as AiJobData;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["studio", "ai-job-detail", effectiveJobId] });
    },
  });

  const cancelMutation = useMutation({
    mutationFn: async (jobId: string) => {
      const res = await fetch(`/api/v1/ai/jobs/${encodeURIComponent(jobId)}/cancel`, {
        method: "POST",
        credentials: "include",
      });
      if (!res.ok) throw new Error("Cancel failed.");
      return (await res.json()) as AiJobData;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["studio", "ai-job-detail", effectiveJobId] });
    },
  });

  const mediaActionMutation = useMutation({
    mutationFn: async ({
      stepMediaId,
      action,
      promptOverride,
    }: {
      stepMediaId: string;
      action: "approve" | "reject" | "regenerate";
      promptOverride?: string;
    }) => {
      const res = await fetch(
        `/api/v1/step-media/${encodeURIComponent(stepMediaId)}/${action}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: action === "regenerate" ? JSON.stringify({ prompt_override: promptOverride }) : undefined,
        },
      );
      if (res.status === 402) {
        throw new Error("Insufficient credits to regenerate.");
      }
      if (!res.ok) throw new Error("Action failed.");
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: studioKeys.recipeReview(recipe.id) });
      void queryClient.invalidateQueries({ queryKey: recipeKeys.detail(recipe.id) });
      void queryClient.invalidateQueries({ queryKey: studioKeys.aiUsage() });
      void queryClient.invalidateQueries({ queryKey: ["studio", "ai-credits"] });
      onRecipeRefresh();
    },
    onError: (err) => notify({ title: err instanceof Error ? err.message : copy.errors.unknown, tone: "error" }),
  });

  async function handleSwapWithCreatorPhoto(stepMediaId: string, file: File | undefined) {
    if (!file) return;
    const uploaded = await uploadStudioMedia({ file, kind: "image" });
    if (!uploaded.ok) {
      notify({ title: uploaded.error, tone: "error" });
      return;
    }
    const res = await fetch(`/api/v1/step-media/${encodeURIComponent(stepMediaId)}/swap`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({
        media_id: uploaded.media.id,
        alt_text: `Creator photo (${file.name})`,
      }),
    });
    if (!res.ok) {
      notify({ title: copy.errors.unknown, tone: "error" });
      return;
    }
    notify({ title: "Replaced AI visual with your photo", tone: "success" });
    void queryClient.invalidateQueries({ queryKey: studioKeys.recipeReview(recipe.id) });
    void queryClient.invalidateQueries({ queryKey: recipeKeys.detail(recipe.id) });
    onRecipeRefresh();
  }

  async function handleCueAction(cueId: string, approve: boolean) {
    const res = approve
      ? await fetch(`/api/v1/cues/${encodeURIComponent(cueId)}/approve`, {
          method: "POST",
          credentials: "include",
        })
      : await fetch(`/api/v1/cues/${encodeURIComponent(cueId)}`, {
          method: "DELETE",
          credentials: "include",
        });
    if (res.ok) {
      void queryClient.invalidateQueries({ queryKey: studioKeys.recipeReview(recipe.id) });
      onRecipeRefresh();
    }
  }

  async function saveQuickTitle() {
    await fetch(`/api/v1/recipes/${encodeURIComponent(recipe.id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ title: quickTitle }),
    });
    onRecipeRefresh();
  }

  const review = reviewQuery.data;
  const hasReviewItems = Boolean(
    review?.steps.some((s) => s.media.length > 0 || s.cues.length > 0),
  );

  return (
    <div className="space-y-6 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--ui-border)] pb-3">
        <h2 className="text-base font-semibold">{copy.aiStudio.heading}</h2>
        <div className="flex flex-wrap items-center gap-3">
          <Badge>{`Credits: ${creditsQuery.data?.balance ?? 0}`}</Badge>
          <Link href="/studio/ai" className="underline text-xs">
            {copy.aiStudio.quotaLinkLabel}
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <section className="border border-[var(--ui-border)] p-4 space-y-3">
          <h3 className="font-semibold">{copy.aiStudio.magicCardTitle}</h3>
          <p className="text-xs text-[var(--ui-muted)]">{copy.aiStudio.magicCardDesc}</p>
          <Button
            type="button"
            disabled={estimateMutation.isPending}
            onClick={() => estimateMutation.mutate("magic")}
          >
            {`${copy.aiStudio.estimateCta} (Magic)`}
          </Button>
        </section>

        <section className="border border-[var(--ui-border)] p-4 space-y-3">
          <h3 className="font-semibold">{copy.aiStudio.assistCardTitle}</h3>
          <p className="text-xs text-[var(--ui-muted)]">{copy.aiStudio.assistCardDesc}</p>
          <div className="flex flex-wrap gap-3 text-xs">
            {ASSIST_STAGE_OPTIONS.map((stage) => {
              const checked = selectedStages.includes(stage);
              return (
                <label key={stage} className="flex items-center gap-1">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(e) =>
                      setSelectedStages((cur) =>
                        e.target.checked ? [...cur, stage] : cur.filter((x) => x !== stage),
                      )
                    }
                  />
                  <span>{stage}</span>
                </label>
              );
            })}
          </div>
          <Button
            type="button"
            variant="secondary"
            disabled={selectedStages.length === 0 || estimateMutation.isPending}
            onClick={() => estimateMutation.mutate("assist")}
          >
            {`${copy.aiStudio.estimateCta} (Assist)`}
          </Button>
        </section>
      </div>

      {activeJob ? (
        <section aria-label={copy.aiStudio.progressHeading} className="border border-[var(--ui-border)] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="font-semibold">{`${copy.aiStudio.progressHeading} (${activeJob.progress}%)`}</div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={activeJob.status === "failed" ? "warn" : activeJob.status === "succeeded" ? "info" : "neutral"}>
                {activeJob.status}
              </Badge>
              {activeJob.status === "queued" || activeJob.status === "running" ? (
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => cancelMutation.mutate(activeJob.id)}
                >
                  {copy.aiStudio.cancelJobCta}
                </Button>
              ) : null}
              {activeJob.status === "failed" ? (
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => retryMutation.mutate(activeJob.id)}
                >
                  {copy.aiStudio.retryStageCta}
                </Button>
              ) : null}
            </div>
          </div>

          {/* Visual waveform-splitting timeline mirroring real AI build job states (no pot) */}
          <div
            data-testid="ai-waveform-split"
            className="grid grid-cols-2 gap-2 rounded-[var(--radius-control)] bg-[var(--surface-2)] p-3 sm:grid-cols-4"
          >
            {(activeJob.children ?? []).map((stage, idx) => {
              const done = stage.status === "succeeded";
              const running = stage.status === "running";
              return (
                <div
                  key={`wave-block-${stage.id}`}
                  data-stage-kind={stage.kind}
                  data-stage-status={stage.status}
                  className={`flex items-center justify-between gap-2 rounded-[10px] px-2.5 py-2 text-xs font-bold ${
                    done
                      ? "bg-[var(--ink)] text-[color:var(--text-inverse)]"
                      : "border border-[var(--border)] bg-[var(--surface)] text-[color:var(--text)]"
                  }`}
                >
                  <span className="truncate">{`${idx + 1}. ${stage.kind}`}</span>
                  <span aria-hidden="true" className="inline-flex items-center gap-[2px]">
                    {[8, 14, 10].map((h, barIdx) => (
                      <span
                        key={barIdx}
                        style={{ height: `${done ? h : Math.round(h * 0.5)}px` }}
                        className={`w-[2.5px] rounded-full ${
                          running || (done && barIdx === 1) ? "bg-[var(--accent)]" : "bg-current"
                        }`}
                      />
                    ))}
                  </span>
                </div>
              );
            })}
          </div>

          <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4 text-xs">
            {(activeJob.children ?? []).map((stage) => (
              <li key={stage.id} className="border border-[var(--ui-border)] p-2 flex items-center justify-between gap-1">
                <span>{stage.kind}</span>
                <Badge tone={stage.status === "failed" ? "warn" : stage.status === "succeeded" ? "info" : "neutral"}>
                  {stage.status}
                </Badge>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {hasReviewItems && review ? (
        <section className="border border-[var(--ui-border)] p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-semibold">{copy.aiStudio.reviewHeading}</h3>
            <div className="flex flex-wrap gap-2">
              <Badge tone={review.images_pending > 0 ? "warn" : "info"}>
                {`Images pending: ${review.images_pending}`}
              </Badge>
              <Badge>{`Cues pending: ${review.cues_pending}`}</Badge>
            </div>
          </div>

          <div className="flex flex-wrap items-end gap-2">
            <div className="min-w-[220px] flex-1">
              <Input
                label="Review title"
                value={quickTitle}
                onChange={(e) => setQuickTitle(e.target.value)}
              />
            </div>
            <Button type="button" variant="secondary" onClick={() => void saveQuickTitle()}>
              Update title
            </Button>
          </div>

          <div className="space-y-4">
            {review.steps.map((step) => (
              <div key={step.step_id} className="border border-[var(--ui-border)] p-3 space-y-3">
                <div className="font-semibold">{`Step ${step.position}: ${step.title}`}</div>
                {step.media.map((item) => (
                  <div key={item.id} className="border border-[var(--ui-border)] p-3 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-medium">{item.alt_text || "Step visual"}</span>
                      <div className="flex flex-wrap gap-1">
                        {item.ai_generated || item.source === "ai" ? (
                          <Badge tone="info">{copy.common.aiGeneratedFlag}</Badge>
                        ) : (
                          <Badge>Creator photo</Badge>
                        )}
                        <Badge tone={item.approved ? "info" : "warn"}>
                          {item.approved ? "Approved" : "Needs review"}
                        </Badge>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-end gap-2">
                      {!item.approved ? (
                        <Button
                          type="button"
                          onClick={() =>
                            mediaActionMutation.mutate({ stepMediaId: item.id, action: "approve" })
                          }
                        >
                          {copy.aiStudio.approveMedia}
                        </Button>
                      ) : null}
                      <Button
                        type="button"
                        variant="ghost"
                        onClick={() =>
                          mediaActionMutation.mutate({ stepMediaId: item.id, action: "reject" })
                        }
                      >
                        {copy.aiStudio.rejectMedia}
                      </Button>
                      {item.ai_generated || item.source === "ai" ? (
                        <>
                          <Input
                            label="Regenerate prompt"
                            value={promptOverrides[item.id] ?? ""}
                            onChange={(e) =>
                              setPromptOverrides((c) => ({ ...c, [item.id]: e.target.value }))
                            }
                            placeholder="Optional prompt tweak..."
                          />
                          <Button
                            type="button"
                            variant="secondary"
                            onClick={() =>
                              mediaActionMutation.mutate({
                                stepMediaId: item.id,
                                action: "regenerate",
                                promptOverride: promptOverrides[item.id],
                              })
                            }
                          >
                            {copy.aiStudio.regenerateMedia}
                          </Button>
                        </>
                      ) : null}
                      <label className="text-xs space-y-1">
                        <span className="block font-medium">{copy.aiStudio.replacePhotoLabel}</span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          onChange={(e) =>
                            void handleSwapWithCreatorPhoto(item.id, e.target.files?.[0])
                          }
                        />
                      </label>
                    </div>
                  </div>
                ))}

                {step.cues.map((cue) => (
                  <div
                    key={cue.id}
                    className="border border-[var(--ui-border)] p-2 flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <span className="font-medium">{`${cue.kind.toUpperCase()}: ${cue.text}`}</span>
                      {cue.source === "ai" ? (
                        <Badge tone={cue.approved ? "info" : "neutral"}>
                          {cue.approved ? "Approved cue" : "AI cue"}
                        </Badge>
                      ) : null}
                    </div>
                    <div className="flex gap-2">
                      {!cue.approved ? (
                        <Button
                          type="button"
                          variant="secondary"
                          onClick={() => void handleCueAction(cue.id, true)}
                        >
                          {copy.aiStudio.approveCue}
                        </Button>
                      ) : null}
                      <Button
                        type="button"
                        variant="ghost"
                        onClick={() => void handleCueAction(cue.id, false)}
                      >
                        {copy.aiStudio.rejectCue}
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-3 pt-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => onJumpToTab("preview")}
            >
              {copy.aiStudio.previewCookingCta}
            </Button>
            <Button type="button" onClick={() => onJumpToTab("publish")}>
              {copy.aiStudio.continuePublishCta}
            </Button>
          </div>
        </section>
      ) : null}

      <Dialog
        open={estimateOpen}
        onOpenChange={setEstimateOpen}
        title={copy.aiStudio.estimateDialogTitle}
        description="Review estimated credits before starting the AI pipeline."
      >
        {estimateData ? (
          <div className="space-y-3 text-sm">
            <div className="border border-[var(--ui-border)] p-3 space-y-1 text-xs">
              <div>{`Estimated cost: ${estimateData.estimated_credits} credits ($${estimateData.estimated_cost_usd.toFixed(4)})`}</div>
              <div>{`Your balance: ${estimateData.balance} credits`}</div>
              <div>{`Breakdown — transcribe: ${estimateData.breakdown.transcribe}, structure: ${estimateData.breakdown.structure}, images: ${estimateData.breakdown.images}, sfx: ${estimateData.breakdown.sfx}`}</div>
            </div>

            {!estimateData.sufficient || quotaError ? (
              <div role="alert" className="border border-red-400 p-3 text-xs text-red-700 space-y-2">
                <div className="font-semibold">{copy.aiStudio.quotaExceededTitle}</div>
                <p>{quotaError ?? "Your current credit balance is below the estimate."}</p>
                <Link href="/studio/ai" className="underline">
                  {copy.aiStudio.quotaLinkLabel}
                </Link>
              </div>
            ) : null}

            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setEstimateOpen(false)}>
                Cancel
              </Button>
              <Button
                type="button"
                disabled={!estimateData.sufficient || buildMutation.isPending}
                onClick={() => buildMutation.mutate()}
              >
                {copy.aiStudio.startBuildCta}
              </Button>
            </div>
          </div>
        ) : null}
      </Dialog>
    </div>
  );
}
