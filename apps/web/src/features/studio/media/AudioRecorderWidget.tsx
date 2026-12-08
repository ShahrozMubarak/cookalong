"use client";

import { useEffect, useRef, useState } from "react";
import { copy } from "@cookalong/config";
import { Badge, Button } from "@cookalong/ui";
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

  return (
    <section
      aria-label={`Audio recorder for ${stepLabel}`}
      className="border border-[var(--ui-border)] p-3 space-y-3 text-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-semibold">{copy.recorder.micExplainerTitle}</span>
        <button
          type="button"
          className="underline"
          onClick={() => setShowChecklist((v) => !v)}
        >
          {copy.recorder.magicChecklistTitle}
        </button>
      </div>
      <p className="text-[color:var(--text)]">{copy.recorder.micExplainerBody}</p>

      {showChecklist ? (
        <ul className="border border-[var(--ui-border)] bg-[var(--ui-surface)] p-2 space-y-1 list-disc pl-5">
          {copy.recorder.magicChecklistItems.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      ) : null}

      {hasRecoverable && !recordedBlob ? (
        <div className="border border-[var(--ui-border)] bg-[var(--ui-surface)] p-2 flex flex-wrap items-center justify-between gap-2">
          <span>{copy.recorder.recoverBanner}</span>
          <Button type="button" variant="secondary" onClick={handleRecover}>
            {copy.recorder.recoverCta}
          </Button>
        </div>
      ) : null}

      {devices.length > 0 ? (
        <label className="flex items-center gap-2">
          <span>{copy.recorder.deviceLabel}:</span>
          <select
            aria-label={copy.recorder.deviceLabel}
            value={deviceId ?? devices[0]?.deviceId ?? ""}
            onChange={(e) => setDeviceId(e.target.value)}
            className="border border-[var(--ui-border)] bg-[var(--ui-bg)] px-2 py-1"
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
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={recStatus === "recording" ? "warn" : "neutral"}>
              {recStatus === "recording" ? "Recording" : "Paused"}
            </Badge>
            <span>{`${Math.round(elapsedMs / 1000)}s`}</span>
          </div>
          <div
            role="meter"
            aria-label="Microphone level"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(level * 100)}
            className="h-2.5 w-full overflow-hidden rounded-[var(--radius-pill)] bg-[var(--surface-2)]"
          >
            <div
              className="h-full rounded-[var(--radius-pill)] bg-[var(--accent)]"
              style={{ width: `${Math.round(level * 100)}%` }}
            />
          </div>
          {silenceWarn ? (
            <p role="status" className="font-bold text-[color:var(--text)]">
              {copy.recorder.silenceWarning}
            </p>
          ) : null}
        </div>
      ) : null}

      {recordedBlob ? (
        <div className="space-y-2 border border-[var(--ui-border)] p-2">
          {previewUrl ? <audio controls src={previewUrl} className="w-full" /> : null}
          <div className="flex flex-wrap gap-2">
            <Button type="button" disabled={uploading} onClick={() => void handleUseRecording()}>
              {uploading ? copy.common.loading : copy.recorder.useRecording}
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
            >
              {copy.recorder.discardRecording}
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          {!showLiveControls ? (
            <Button
              type="button"
              variant="secondary"
              onClick={() => void handleStart()}
              className="!border-0 !bg-[var(--accent)] !text-[#000000] font-bold"
            >
              {copy.recorder.startRecording}
            </Button>
          ) : (
            <>
              {recStatus === "recording" ? (
                <Button type="button" variant="secondary" onClick={() => controllerRef.current?.pause()}>
                  {copy.recorder.pauseRecording}
                </Button>
              ) : (
                <Button type="button" variant="secondary" onClick={() => controllerRef.current?.resume()}>
                  {copy.recorder.resumeRecording}
                </Button>
              )}
              <Button type="button" onClick={() => void handleStop()}>
                {copy.recorder.stopRecording}
              </Button>
            </>
          )}
        </div>
      )}

      {error ? (
        <p role="alert" className="rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface-2)] p-2 font-bold text-[color:var(--text)]">
          {error}
        </p>
      ) : null}
    </section>
  );
}
