"use client";

import { useMutation, useQueries, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import {
  CheckCircle2,
  ImagePlus,
  Mic,
  Sparkles,
  Trash2,
  Upload,
  Volume2,
  Wand2,
} from "lucide-react";
import { copy } from "@cookalong/config";
import { Badge, Button, useToast } from "@cookalong/ui";
import {
  COOKING_STEP_IMAGES,
  getRecipeCoverUrl,
  getStepImageUrl,
  STUDIO_AUDIO_HERO_IMAGE,
} from "@/lib/recipeMedia";
import { uploadStudioMedia, type MediaAssetResult } from "@/lib/studio/uploadManager";
import { recipeKeys } from "@/lib/query-keys";
import type { BuilderRecipe } from "../builder/types";
import { WaveformMarkerEditor } from "./WaveformMarkerEditor";

export function MediaTabPanel({
  recipe,
  onJumpToSteps,
  onRecipeRefresh,
}: {
  recipe: BuilderRecipe;
  onJumpToSteps: (stepPosition?: number) => void;
  onRecipeRefresh: () => void;
}) {
  const queryClient = useQueryClient();
  const { notify } = useToast();
  const [uploadErrors, setUploadErrors] = useState<Record<string, string | null>>({});
  const [stagePreviewByStep, setStagePreviewByStep] = useState<Record<string, string>>({});

  const coverUrl = getRecipeCoverUrl({ slug: recipe.slug, id: recipe.id });

  const audioIds = recipe.steps
    .map((s) => s.audio_media_id)
    .filter((id): id is string => Boolean(id));

  const mediaQueries = useQueries({
    queries: audioIds.map((mediaId) => ({
      queryKey: ["studio", "media", mediaId],
      queryFn: async () => {
        const res = await fetch(`/api/v1/media/${encodeURIComponent(mediaId)}`, {
          credentials: "include",
        });
        if (!res.ok) return null;
        return (await res.json()) as MediaAssetResult;
      },
    })),
  });

  const mediaMap = new Map<string, MediaAssetResult>();
  mediaQueries.forEach((q, idx) => {
    const id = audioIds[idx];
    if (id && q.data) mediaMap.set(id, q.data);
  });

  const denoiseMutation = useMutation({
    mutationFn: async (mediaId: string) => {
      const res = await fetch(`/api/v1/media/${encodeURIComponent(mediaId)}/denoise`, {
        method: "POST",
        credentials: "include",
      });
      if (!res.ok) throw new Error("Denoise failed.");
      return (await res.json()) as MediaAssetResult;
    },
    onSuccess: (updated) => {
      queryClient.setQueryData(["studio", "media", updated.id], updated);
      notify({ title: "Clip denoised", tone: "success" });
    },
    onError: () => notify({ title: copy.errors.unknown, tone: "error" }),
  });

  const deleteMediaMutation = useMutation({
    mutationFn: async (mediaId: string) => {
      const res = await fetch(`/api/v1/media/${encodeURIComponent(mediaId)}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (!res.ok) throw new Error("Delete failed.");
    },
    onSuccess: () => {
      notify({ title: "Media removed", tone: "info" });
      void queryClient.invalidateQueries({ queryKey: recipeKeys.detail(recipe.id) });
      onRecipeRefresh();
    },
  });

  async function handleStepPhotoSelected(stepId: string, file: File | undefined) {
    setUploadErrors((c) => ({ ...c, [stepId]: null }));
    if (!file) return;
    const res = await uploadStudioMedia({ file, kind: "image", stepId });
    if (!res.ok) {
      setUploadErrors((c) => ({ ...c, [stepId]: res.error }));
      return;
    }
    const targetStep = recipe.steps.find((s) => s.id === stepId);
    if (!targetStep) return;

    const updatedSteps = recipe.steps.map((s) =>
      s.id === stepId
        ? {
            id: s.id,
            position: s.position,
            title: s.title,
            text: s.text,
            audio_media_id: s.audio_media_id,
            timer_seconds: s.timer_seconds,
            timer_label: s.timer_label,
            tip: s.tip,
            is_passive: s.is_passive,
            heat: s.heat,
            media: [
              ...s.media.map((m) => ({
                id: m.id,
                media_id: m.media_id,
                position: m.position,
                show_at_ms: m.show_at_ms,
                hide_at_ms: m.hide_at_ms,
                alt_text: m.alt_text,
              })),
              {
                media_id: res.media.id,
                position: s.media.length + 1,
                show_at_ms: 0,
                hide_at_ms: null,
                alt_text: `${s.title} photo`,
              },
            ],
          }
        : {
            id: s.id,
            position: s.position,
            title: s.title,
            text: s.text,
            audio_media_id: s.audio_media_id,
            timer_seconds: s.timer_seconds,
            timer_label: s.timer_label,
            tip: s.tip,
            is_passive: s.is_passive,
            heat: s.heat,
            media: s.media.map((m) => ({
              id: m.id,
              media_id: m.media_id,
              position: m.position,
              show_at_ms: m.show_at_ms,
              hide_at_ms: m.hide_at_ms,
              alt_text: m.alt_text,
            })),
          },
    );

    await fetch(`/api/v1/recipes/${encodeURIComponent(recipe.id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ steps: updatedSteps }),
    });
    notify({ title: "Step photo attached", tone: "success" });
    onRecipeRefresh();
  }

  return (
    <div className="space-y-6 text-sm">
      {/* Visual Culinary Media Gallery Overview */}
      <section
        aria-label="Recipe visual gallery"
        className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[var(--blush,#F6D2C9)] text-[var(--accent-text,#C83E2B)]">
              <ImagePlus aria-hidden="true" className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-base font-extrabold text-[color:var(--text)]">
                Culinary Media & Audio Gallery
              </h2>
              <p className="text-xs text-[var(--ink-muted,#524E48)]">
                Visual dish cover, studio voice track, and step-by-step cooking visuals
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="accent"
            onClick={() => onJumpToSteps(1)}
            className="!min-h-[40px] !px-4 !py-1.5 text-xs"
          >
            <Mic aria-hidden="true" className="h-3.5 w-3.5" />
            <span>Record step audio</span>
          </Button>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {/* Dish Cover Tile */}
          <div className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface-2)]">
            <div className="relative aspect-video w-full overflow-hidden bg-[var(--cream)]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={coverUrl} alt={`${recipe.title} cover`} className="h-full w-full object-cover" />
              <span className="absolute left-2 top-2 rounded-full bg-[var(--accent,#F2705C)] px-2 py-0.5 text-[10px] font-extrabold text-[#0B0B0C]">
                Cover photo
              </span>
            </div>
            <div className="p-2.5 text-xs font-bold truncate text-[color:var(--text)]">
              {recipe.title}
            </div>
          </div>

          {/* Studio Voice Tile */}
          <div className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface-2)]">
            <div className="relative aspect-video w-full overflow-hidden bg-[var(--cream)]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={STUDIO_AUDIO_HERO_IMAGE}
                alt="Cooking audio studio setup"
                className="h-full w-full object-cover"
              />
              <span className="absolute left-2 top-2 rounded-full bg-black/75 px-2 py-0.5 text-[10px] font-bold text-white">
                {`${audioIds.length}/${recipe.steps.length} audio clips`}
              </span>
            </div>
            <div className="p-2.5 text-xs font-bold truncate text-[color:var(--text)]">
              Voice narration tracks
            </div>
          </div>

          {/* Cooking Stage Library Tiles */}
          {COOKING_STEP_IMAGES.slice(0, 2).map((stage) => (
            <div
              key={stage.id}
              className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface-2)]"
            >
              <div className="relative aspect-video w-full overflow-hidden bg-[var(--cream)]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={stage.src} alt={stage.caption} className="h-full w-full object-cover" />
                <span className="absolute left-2 top-2 rounded-full bg-[var(--basil,#BFD8B4)] px-2 py-0.5 text-[10px] font-extrabold text-[var(--basil-text,#225430)]">
                  {stage.label}
                </span>
              </div>
              <div className="p-2.5 text-xs font-semibold truncate text-[var(--ink-muted,#524E48)]">
                {stage.caption}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Per-step Audio Quality Coach, Visual Preview & Waveform Editor */}
      {recipe.steps.map((step, idx) => {
        const audio = step.audio_media_id ? mediaMap.get(step.audio_media_id) : undefined;
        const warnings = Array.isArray(audio?.quality_report?.warnings)
          ? (audio.quality_report.warnings as string[])
          : [];
        const stepThumb =
          stagePreviewByStep[step.id] ?? getStepImageUrl(idx, `${step.title} ${step.text}`);

        return (
          <section
            key={step.id}
            className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5 space-y-4"
          >
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex items-start gap-3.5 min-w-0">
                <div className="relative h-16 w-28 shrink-0 overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--cream)]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={stepThumb}
                    alt={`Step ${step.position} visual preview`}
                    className="h-full w-full object-cover"
                  />
                  <span className="absolute left-1.5 top-1.5 inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[var(--accent,#F2705C)] px-1.5 text-[10px] font-extrabold text-[#0B0B0C]">
                    {step.position}
                  </span>
                </div>
                <div className="min-w-0">
                  <h3 className="font-extrabold text-base text-[color:var(--text)]">
                    {`Step ${step.position}: ${step.title}`}
                  </h3>
                  <p className="text-xs text-[var(--ink-muted,#524E48)] line-clamp-2 mt-0.5">
                    {step.text || "Attach voice instructions and visual stage markers."}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2 shrink-0">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => onJumpToSteps(step.position)}
                  className="!min-h-[38px] !px-3.5 !py-1.5 text-xs"
                >
                  <Mic aria-hidden="true" className="h-3.5 w-3.5 text-[var(--accent-text,#C83E2B)]" />
                  <span>{copy.uploads.reRecordCta}</span>
                </Button>
                {audio ? (
                  <>
                    <Button
                      type="button"
                      variant="secondary"
                      disabled={denoiseMutation.isPending}
                      onClick={() => denoiseMutation.mutate(audio.id)}
                      className="!min-h-[38px] !px-3.5 !py-1.5 text-xs !bg-[var(--basil,#BFD8B4)]/60 !text-[var(--basil-text,#225430)]"
                    >
                      <Wand2 aria-hidden="true" className="h-3.5 w-3.5" />
                      <span>{copy.uploads.denoiseCta}</span>
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      disabled={deleteMediaMutation.isPending}
                      onClick={() => deleteMediaMutation.mutate(audio.id)}
                      className="!min-h-[38px] !px-3 !py-1.5 text-xs"
                    >
                      <Trash2 aria-hidden="true" className="h-3.5 w-3.5" />
                      <span>{copy.uploads.deleteMediaCta}</span>
                    </Button>
                  </>
                ) : null}
              </div>
            </div>

            {audio ? (
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-2)] p-3.5 space-y-2.5 text-xs">
                <div className="flex items-center gap-1.5 font-extrabold text-[color:var(--text)]">
                  <Volume2 aria-hidden="true" className="h-4 w-4 text-[var(--accent-text,#C83E2B)]" />
                  <span>{copy.uploads.qualityCoachHeading}</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Badge tone="neutral">{`Loudness: ${audio.loudness_lufs ?? -16} LUFS`}</Badge>
                  <Badge tone="info">{`Peak: ${audio.true_peak_db ?? -1.5} dB`}</Badge>
                  <Badge tone={warnings.length > 0 ? "warn" : "info"}>
                    {`Noise: ${Math.round((audio.noise_score ?? 0) * 100)}%`}
                  </Badge>
                </div>
                {warnings.length > 0 ? (
                  <ul className="list-disc pl-5 font-semibold text-[var(--butter-text,#6B4E08)]">
                    {warnings.map((w) => (
                      <li key={w}>{w}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="inline-flex items-center gap-1.5 font-semibold text-[var(--basil-text,#225430)]">
                    <CheckCircle2 aria-hidden="true" className="h-3.5 w-3.5" />
                    <span>Audio levels look clear for cooking playback.</span>
                  </p>
                )}
              </div>
            ) : (
              <p className="rounded-xl bg-[var(--cream,#F3E7D3)]/45 px-3 py-2 text-xs font-medium text-[var(--ink-muted,#524E48)]">
                No step audio attached yet.
              </p>
            )}

            {/* Upload custom step photo + Visual Stage Quick Picker */}
            <div className="grid grid-cols-1 gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface-2)]/60 p-3.5 lg:grid-cols-2">
              <label className="block space-y-1.5 text-xs">
                <span className="inline-flex items-center gap-1.5 font-bold text-[color:var(--text)]">
                  <Upload aria-hidden="true" className="h-3.5 w-3.5 text-[var(--accent-text,#C83E2B)]" />
                  <span>{`${copy.uploads.uploadPhotoLabel} (Step ${step.position})`}</span>
                </span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => void handleStepPhotoSelected(step.id, e.target.files?.[0])}
                  className="block w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-2.5 py-2 text-xs"
                />
                {uploadErrors[step.id] ? (
                  <p role="alert" className="font-bold text-red-600">
                    {uploadErrors[step.id]}
                  </p>
                ) : null}
              </label>

              <div className="space-y-1.5 text-xs">
                <span className="inline-flex items-center gap-1.5 font-bold text-[color:var(--text)]">
                  <Sparkles aria-hidden="true" className="h-3.5 w-3.5 text-[var(--butter-text,#6B4E08)]" />
                  <span>Visual Stage Photo Picker</span>
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {COOKING_STEP_IMAGES.map((stage) => {
                    const active = stepThumb === stage.src;
                    return (
                      <button
                        key={stage.id}
                        type="button"
                        onClick={() =>
                          setStagePreviewByStep((c) => ({ ...c, [step.id]: stage.src }))
                        }
                        className={`inline-flex items-center gap-1.5 rounded-full border p-1 pr-2.5 text-[11px] font-bold transition-colors ${
                          active
                            ? "border-[var(--accent,#F2705C)] bg-[var(--blush,#F6D2C9)]/65 text-[var(--blush-text,#7C2D22)]"
                            : "border-[var(--border)] bg-[var(--surface)] text-[color:var(--text)] hover:bg-[var(--cream,#F3E7D3)]"
                        }`}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={stage.src} alt="" className="h-5 w-8 rounded-full object-cover" />
                        <span>{stage.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {audio || step.media.length > 0 ? (
              <WaveformMarkerEditor
                peaks={audio?.peaks ?? []}
                durationMs={audio?.duration_ms ?? 12_000}
                mediaItems={step.media}
                onUpdated={onRecipeRefresh}
              />
            ) : null}
          </section>
        );
      })}
    </div>
  );
}
