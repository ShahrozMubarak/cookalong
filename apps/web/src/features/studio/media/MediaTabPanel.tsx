"use client";

import { useMutation, useQueries, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { copy } from "@cookalong/config";
import { Badge, Button, useToast } from "@cookalong/ui";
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
    <div className="space-y-5 text-sm">
      {recipe.steps.map((step) => {
        const audio = step.audio_media_id ? mediaMap.get(step.audio_media_id) : undefined;
        const warnings = Array.isArray(audio?.quality_report?.warnings)
          ? (audio.quality_report.warnings as string[])
          : [];

        return (
          <section key={step.id} className="border border-[var(--ui-border)] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-semibold">{`Step ${step.position}: ${step.title}`}</h3>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => onJumpToSteps(step.position)}
                >
                  {copy.uploads.reRecordCta}
                </Button>
                {audio ? (
                  <>
                    <Button
                      type="button"
                      variant="secondary"
                      disabled={denoiseMutation.isPending}
                      onClick={() => denoiseMutation.mutate(audio.id)}
                    >
                      {copy.uploads.denoiseCta}
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      disabled={deleteMediaMutation.isPending}
                      onClick={() => deleteMediaMutation.mutate(audio.id)}
                    >
                      {copy.uploads.deleteMediaCta}
                    </Button>
                  </>
                ) : null}
              </div>
            </div>

            {audio ? (
              <div className="border border-[var(--ui-border)] bg-[var(--ui-surface)] p-3 space-y-2 text-xs">
                <div className="font-semibold">{copy.uploads.qualityCoachHeading}</div>
                <div className="flex flex-wrap gap-2">
                  <Badge>{`Loudness: ${audio.loudness_lufs ?? -16} LUFS`}</Badge>
                  <Badge>{`Peak: ${audio.true_peak_db ?? -1.5} dB`}</Badge>
                  <Badge>{`Noise: ${Math.round((audio.noise_score ?? 0) * 100)}%`}</Badge>
                </div>
                {warnings.length > 0 ? (
                  <ul className="list-disc pl-5 text-amber-700">
                    {warnings.map((w) => (
                      <li key={w}>{w}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-[var(--ui-muted)]">Audio levels look clear for cooking playback.</p>
                )}
              </div>
            ) : (
              <p className="text-xs text-[var(--ui-muted)]">No step audio attached yet.</p>
            )}

            <label className="block space-y-1 text-xs">
              <span className="font-medium">{`${copy.uploads.uploadPhotoLabel} (Step ${step.position})`}</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => void handleStepPhotoSelected(step.id, e.target.files?.[0])}
                className="block"
              />
              {uploadErrors[step.id] ? (
                <p role="alert" className="text-red-600">
                  {uploadErrors[step.id]}
                </p>
              ) : null}
            </label>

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
