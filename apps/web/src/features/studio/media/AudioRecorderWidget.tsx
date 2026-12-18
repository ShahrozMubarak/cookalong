"use client";

import { useEffect, useRef, useState } from "react";
import {
  Check,
  Mic,
  Pause,
  Play,
  Radio,
  RotateCcw,
  Sparkles,
  Square,
  Trash2,
  Volume2,
} from "lucide-react";
import { copy } from "@cookalong/config";
import { Badge, Button } from "@cookalong/ui";
import { STUDIO_AUDIO_HERO_IMAGE } from "@/lib/recipeMedia";
import {
  clearRecoveryRecord,
  createStepRecorder,
  enumerateAudioInputs,
  getRecoveryRecord,
  recoverLastRecording,
  type RecorderDeviceInfo,
  type StepRecorderController,
} from "@/lib/studio/recorder";
import { uploadStudioMedia } from "@/lib/studio/uploadManager";
import { useRecorderStore } from "@/stores/recorderStore";

export function AudioRecorderWidget({
  stepId,
  stepLabel,
  magicChecklist = false,
  onUploaded,
}: {
  stepId: string;
  stepLabel: string;
  magicChecklist?: boolean;
  onUploaded: (mediaId: string) => void;
}) {
  const recStatus = useRecorderStore((s) => s.status);
  const level = useRecorderStore((s) => s.level);
  const elapsedMs = useRecorderStore((s) => s.elapsedMs);
  const deviceId = useRecorderStore((s) => s.deviceId);
  const setDeviceId = useRecorderStore((s) => s.setDeviceId);
  const setStatus = useRecorderStore((s) => s.setStatus);
  const resetMeter = useRecorderStore((s) => s.reset);

  const [devices, setDevices] = useState<RecorderDeviceInfo[]>([]);
  const [silenceWarn, setSilenceWarn] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [hasRecoverable, setHasRecoverable] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [showChecklist, setShowChecklist] = useState(magicChecklist);
  const [activeThisWidget, setActiveThisWidget] = useState(false);

  const controllerRef = useRef<StepRecorderController | null>(null);

  useEffect(() => {
    setHasRecoverable(Boolean(getRecoveryRecord()));
    void enumerateAudioInputs().then(setDevices);
  }, []);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const setReviewBlob = (blob: Blob) => {
    setRecordedBlob(blob);
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    if (typeof URL.createObjectURL === "function") {
      setPreviewUrl(URL.createObjectURL(blob));
    }
    setStatus("review");
    setActiveThisWidget(true);
  };

  async function handleStart() {
    setError(null);
    setSilenceWarn(false);
    setActiveThisWidget(true);
    const ctrl = createStepRecorder({ onSilenceChange: setSilenceWarn });
    controllerRef.current = ctrl;
    try {
      await ctrl.start(deviceId);
      const updatedDevices = await enumerateAudioInputs();
      if (updatedDevices.length) setDevices(updatedDevices);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to start microphone.");
      setActiveThisWidget(false);
      resetMeter();
    }
  }

  async function handleStop() {
    if (!controllerRef.current) return;
    try {
      const result = await controllerRef.current.stop();
      setReviewBlob(result.blob);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to stop recording.");
    }
  }

  function handleRecover() {
    const recovered = recoverLastRecording();
    if (!recovered) return;
    setReviewBlob(recovered.blob);
    setHasRecoverable(false);
  }

  async function handleUseRecording() {
    if (!recordedBlob) return;
    setUploading(true);
    setError(null);
    const ext = recordedBlob.type.includes("mp4") ? "m4a" : "webm";
    const file = new File([recordedBlob], `step-${stepId.slice(0, 6)}.${ext}`, {
      type: recordedBlob.type.split(";")[0] || "audio/webm",
    });
    const res = await uploadStudioMedia({ file, kind: "audio", stepId });
    setUploading(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    clearRecoveryRecord();
    setHasRecoverable(false);
    setRecordedBlob(null);
    setPreviewUrl(null);
    setActiveThisWidget(false);
    resetMeter();
    onUploaded(res.media.id);
  }

  const showLiveControls = activeThisWidget && (recStatus === "recording" || recStatus === "paused");
  const statusLabel = showLiveControls
    ? recStatus === "recording"
      ? "Recording live"
      : "Paused"
    : recordedBlob
      ? "Take ready to attach"
      : "Kitchen voice studio";

  return (
    <section
      aria-label={`Audio recorder for ${stepLabel}`}
      className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] text-xs shadow-sm"
    >
      {/* Editorial Kitchen-Audio Studio Visual Banner */}
      <div className="relative h-32 w-full overflow-hidden bg-[var(--cream)] sm:h-36">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={STUDIO_AUDIO_HERO_IMAGE}
          alt={`Kitchen voice recording setup for ${stepLabel}`}
          className="h-full w-full object-cover"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-r from-black/82 via-black/55 to-black/30"
        />

        <div className="absolute inset-0 flex flex-col justify-between p-3.5 text-white">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-extrabold backdrop-blur-md ${
                showLiveControls && recStatus === "recording"
                  ? "bg-[var(--accent,#F2705C)] text-[#0B0B0C]"
                  : recordedBlob
                    ? "bg-[var(--basil,#BFD8B4)] text-[#16351E]"
                    : "bg-black/60 text-white"
              }`}
            >
              <Radio
                aria-hidden="true"
                className={`h-3 w-3 ${showLiveControls && recStatus === "recording" ? "animate-pulse" : ""}`}
              />
              <span>{statusLabel}</span>
              {showLiveControls ? (
                <span className="ml-1 tabular-nums">{`${Math.round(elapsedMs / 1000)}s`}</span>
              ) : null}
            </span>

            <button
              type="button"
              onClick={() => setShowChecklist((v) => !v)}
              className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-bold text-white backdrop-blur-md transition-colors hover:bg-white/25"
            >
              <Sparkles aria-hidden="true" className="h-3 w-3 text-[#F6E3A1]" />
              <span>{copy.recorder.magicChecklistTitle}</span>
            </button>
          </div>

          {/* Live / decorative waveform overlay */}
          <div className="flex items-end justify-between gap-3">
            <div className="min-w-0">
              <div className="font-extrabold text-sm text-white truncate">
                {copy.recorder.micExplainerTitle}
              </div>
              <p className="text-[11px] text-white/80 line-clamp-1">
                {copy.recorder.micExplainerBody}
              </p>
            </div>
            <div aria-hidden="true" className="hidden sm:flex h-8 items-end gap-[3px] shrink-0">
              {Array.from({ length: 18 }, (_, i) => {
                const wave = 0.25 + 0.75 * Math.abs(Math.sin(i * 0.65 + (showLiveControls ? elapsedMs / 250 : 0)));
                const amp = showLiveControls ? Math.max(0.2, Math.min(1, level * 1.4 * wave + 0.15)) : wave * 0.55;
                return (
                  <span
                    key={i}
                    style={{ height: `${Math.round(6 + amp * 24)}px` }}
                    className={`w-1 rounded-full transition-all duration-100 ${
                      showLiveControls && recStatus === "recording"
                        ? "bg-[var(--accent,#F2705C)]"
                        : "bg-[#F6E3A1]/85"
                    }`}
                  />
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Controls body */}
      <div className="space-y-3 p-3.5">
        {showChecklist ? (
          <ul className="rounded-xl border border-[var(--border)] bg-[var(--butter,#F6E3A1)]/35 p-3 space-y-1 list-disc pl-6 text-[var(--butter-text,#6B4E08)] font-medium">
            {copy.recorder.magicChecklistItems.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        ) : null}

        {hasRecoverable && !recordedBlob ? (
          <div className="rounded-xl border border-[var(--border)] bg-[var(--cream,#F3E7D3)]/70 p-2.5 flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-semibold text-[color:var(--text)]">
              <RotateCcw aria-hidden="true" className="h-3.5 w-3.5 text-[var(--accent-text,#C83E2B)]" />
              {copy.recorder.recoverBanner}
            </span>
            <Button
              type="button"
              variant="secondary"
              onClick={handleRecover}
              className="!min-h-[36px] !px-3 !py-1 text-xs"
            >
              {copy.recorder.recoverCta}
            </Button>
          </div>
        ) : null}

        {devices.length > 0 ? (
          <label className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[color:var(--text)]">
            <Volume2 aria-hidden="true" className="h-3.5 w-3.5 text-[var(--accent-text,#C83E2B)]" />
            <span>{copy.recorder.deviceLabel}:</span>
            <select
              aria-label={copy.recorder.deviceLabel}
              value={deviceId ?? devices[0]?.deviceId ?? ""}
              onChange={(e) => setDeviceId(e.target.value)}
              className="rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-1.5 text-xs font-medium text-[color:var(--text)]"
            >
              {devices.map((d) => (
                <option key={d.deviceId} value={d.deviceId}>
                  {d.label}
                </option>
              ))}
            </select>
          </label>
        ) : null}

        {showLiveControls ? (
          <div className="space-y-2 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Badge tone={recStatus === "recording" ? "warn" : "neutral"}>
                {recStatus === "recording" ? "Recording" : "Paused"}
              </Badge>
              <span className="font-mono font-bold tabular-nums text-[color:var(--text)]">
                {`${Math.round(elapsedMs / 1000)}s`}
              </span>
            </div>
            <div
              role="meter"
              aria-label="Microphone level"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(level * 100)}
              className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--cream,#F3E7D3)]"
            >
              <div
                className="h-full rounded-full bg-[var(--accent,#F2705C)] transition-[width] duration-75"
                style={{ width: `${Math.round(level * 100)}%` }}
              />
            </div>
            {silenceWarn ? (
              <p role="status" className="font-bold text-[var(--accent-text,#C83E2B)]">
                {copy.recorder.silenceWarning}
              </p>
            ) : null}
          </div>
        ) : null}

        {recordedBlob ? (
          <div className="space-y-2.5 rounded-xl border border-[var(--border)] bg-[var(--basil,var(--sage))]/25 p-3">
            {previewUrl ? <audio controls src={previewUrl} className="w-full" /> : null}
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="accent"
                disabled={uploading}
                onClick={() => void handleUseRecording()}
                className="!min-h-[40px] !px-4 !py-1.5 text-xs"
              >
                <Check aria-hidden="true" className="h-3.5 w-3.5" />
                <span>{uploading ? copy.common.loading : copy.recorder.useRecording}</span>
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  setRecordedBlob(null);
                  setPreviewUrl(null);
                  setActiveThisWidget(false);
                  resetMeter();
                }}
                className="!min-h-[40px] !px-3.5 !py-1.5 text-xs"
              >
                <Trash2 aria-hidden="true" className="h-3.5 w-3.5" />
                <span>{copy.recorder.discardRecording}</span>
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            {!showLiveControls ? (
              <Button
                type="button"
                variant="accent"
                onClick={() => void handleStart()}
                className="!min-h-[42px] !px-4 !py-2 text-xs shadow-[0_6px_16px_rgba(242,112,92,0.3)]"
              >
                <Mic aria-hidden="true" className="h-4 w-4" />
                <span>{copy.recorder.startRecording}</span>
              </Button>
            ) : (
              <>
                {recStatus === "recording" ? (
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => controllerRef.current?.pause()}
                    className="!min-h-[40px] !px-3.5 !py-1.5 text-xs"
                  >
                    <Pause aria-hidden="true" className="h-3.5 w-3.5" />
                    <span>{copy.recorder.pauseRecording}</span>
                  </Button>
                ) : (
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => controllerRef.current?.resume()}
                    className="!min-h-[40px] !px-3.5 !py-1.5 text-xs"
                  >
                    <Play aria-hidden="true" className="h-3.5 w-3.5" />
                    <span>{copy.recorder.resumeRecording}</span>
                  </Button>
                )}
                <Button
                  type="button"
                  variant="primary"
                  onClick={() => void handleStop()}
                  className="!min-h-[40px] !px-4 !py-1.5 text-xs"
                >
                  <Square aria-hidden="true" className="h-3.5 w-3.5 fill-current text-[var(--accent,#F2705C)]" />
                  <span>{copy.recorder.stopRecording}</span>
                </Button>
              </>
            )}
          </div>
        )}

        {error ? (
          <p
            role="alert"
            className="rounded-xl border border-[var(--accent,#F2705C)]/40 bg-[var(--blush,#F6D2C9)]/60 p-2.5 font-bold text-[var(--blush-text,#7C2D22)]"
          >
            {error}
          </p>
        ) : null}
      </div>
    </section>
  );
}
