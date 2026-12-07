"use client";

import { useRecorderStore } from "@/stores/recorderStore";

export interface RecorderDeviceInfo {
  deviceId: string;
  label: string;
}

export interface RecoveryRecord {
  mimeType: string;
  base64: string;
  updatedAt: string;
  durationMs: number;
}

const RECOVERY_STORAGE_KEY = "cookalong:recorder:recovery:v1";

export function pickSupportedAudioMime(): string {
  if (typeof MediaRecorder === "undefined" || typeof MediaRecorder.isTypeSupported !== "function") {
    return "audio/webm";
  }
  const candidates = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg"];
  return candidates.find((m) => MediaRecorder.isTypeSupported(m)) ?? "audio/webm";
}

export function calculateRmsLevel(samples: ArrayLike<number>): number {
  if (!samples.length) return 0;
  let sumSq = 0;
  for (let i = 0; i < samples.length; i += 1) {
    const centered = ((samples[i] ?? 128) - 128) / 128;
    sumSq += centered * centered;
  }
  return Math.min(1, Math.sqrt(sumSq / samples.length) * 2);
}

export async function enumerateAudioInputs(): Promise<RecorderDeviceInfo[]> {
  if (typeof navigator === "undefined" || !navigator.mediaDevices?.enumerateDevices) {
    return [];
  }
  try {
    const devices = await navigator.mediaDevices.enumerateDevices();
    return devices
      .filter((d) => d.kind === "audioinput")
      .map((d, idx) => ({
        deviceId: d.deviceId || `mic-${idx + 1}`,
        label: d.label || `Microphone ${idx + 1}`,
      }));
  } catch {
    return [];
  }
}

async function blobToBase64(blob: Blob): Promise<string> {
  if (typeof FileReader === "undefined") return "";
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      const comma = result.indexOf(",");
      resolve(comma >= 0 ? result.slice(comma + 1) : result);
    };
    reader.onerror = () => resolve("");
    reader.readAsDataURL(blob);
  });
}

function base64ToBlob(base64: string, mimeType: string): Blob {
  if (!base64 || typeof atob !== "function") {
    return new Blob(["recovered"], { type: mimeType });
  }
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType });
}

export async function saveRecoveryBlob(blob: Blob, durationMs: number): Promise<void> {
  if (typeof window === "undefined") return;
  try {
    const base64 = await blobToBase64(blob);
    const payload: RecoveryRecord = {
      mimeType: blob.type || "audio/webm",
      base64,
      updatedAt: new Date().toISOString(),
      durationMs,
    };
    window.localStorage.setItem(RECOVERY_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore quota errors
  }
}

export function getRecoveryRecord(): RecoveryRecord | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(RECOVERY_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as RecoveryRecord;
  } catch {
    return null;
  }
}

export function recoverLastRecording(): { blob: Blob; durationMs: number } | null {
  const rec = getRecoveryRecord();
  if (!rec) return null;
  return {
    blob: base64ToBlob(rec.base64, rec.mimeType),
    durationMs: rec.durationMs,
  };
}

export function clearRecoveryRecord(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(RECOVERY_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export interface StepRecorderController {
  start: (deviceId?: string | null) => Promise<void>;
  pause: () => void;
  resume: () => void;
  stop: () => Promise<{ blob: Blob; mimeType: string; durationMs: number }>;
}

export function createStepRecorder({
  onSilenceChange,
}: {
  onSilenceChange?: (silentTooLong: boolean) => void;
} = {}): StepRecorderController {
  let mediaRecorder: MediaRecorder | null = null;
  let stream: MediaStream | null = null;
  let audioCtx: AudioContext | null = null;
  let meterTimer: ReturnType<typeof setInterval> | null = null;
  let chunks: Blob[] = [];
  let startedAtMs = 0;
  let silentSinceMs: number | null = null;

  const cleanup = () => {
    if (meterTimer) {
      clearInterval(meterTimer);
      meterTimer = null;
    }
    stream?.getTracks().forEach((t) => t.stop());
    stream = null;
    if (audioCtx && typeof audioCtx.close === "function") {
      void audioCtx.close().catch(() => {});
    }
    audioCtx = null;
  };

  return {
    async start(deviceId) {
      if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
        throw new Error("Microphone recording is unavailable in this browser.");
      }
      if (typeof MediaRecorder === "undefined") {
        throw new Error("MediaRecorder API is not supported.");
      }
      chunks = [];
      silentSinceMs = null;
      onSilenceChange?.(false);

      const audioConstraint: MediaTrackConstraints | boolean = deviceId
        ? { deviceId: { exact: deviceId } }
        : true;
      stream = await navigator.mediaDevices.getUserMedia({ audio: audioConstraint });
      const mimeType = pickSupportedAudioMime();
      mediaRecorder = new MediaRecorder(stream, { mimeType });
      startedAtMs = Date.now();
      useRecorderStore.getState().setStatus("recording");
      useRecorderStore.getState().setMeter(0.1, 0, 0);

      let analyser: AnalyserNode | null = null;
      const AudioContextCtor =
        typeof window !== "undefined"
          ? window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
          : undefined;
      if (AudioContextCtor) {
        try {
          audioCtx = new AudioContextCtor();
          const source = audioCtx.createMediaStreamSource(stream);
          analyser = audioCtx.createAnalyser();
          analyser.fftSize = 256;
          source.connect(analyser);
        } catch {
          analyser = null;
        }
      }

      mediaRecorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          chunks.push(ev.data);
          const merged = new Blob(chunks, { type: mimeType });
          void saveRecoveryBlob(merged, Date.now() - startedAtMs);
        }
      };

      meterTimer = setInterval(() => {
        const elapsed = Date.now() - startedAtMs;
        let level = 0.25;
        if (analyser) {
          const buf = new Uint8Array(analyser.frequencyBinCount);
          analyser.getByteTimeDomainData(buf);
          level = calculateRmsLevel(buf);
        }
        useRecorderStore.getState().setMeter(level, chunks.length, elapsed);

        if (level < 0.03) {
          silentSinceMs = silentSinceMs ?? Date.now();
          if (Date.now() - silentSinceMs >= 5000) {
            onSilenceChange?.(true);
          }
        } else {
          silentSinceMs = null;
          onSilenceChange?.(false);
        }
      }, 250);

      mediaRecorder.start(1000);
    },
    pause() {
      if (mediaRecorder && mediaRecorder.state === "recording") {
        mediaRecorder.pause();
        useRecorderStore.getState().setStatus("paused");
      }
    },
    resume() {
      if (mediaRecorder && mediaRecorder.state === "paused") {
        mediaRecorder.resume();
        useRecorderStore.getState().setStatus("recording");
      }
    },
    stop() {
      return new Promise((resolve, reject) => {
        if (!mediaRecorder) {
          reject(new Error("Recorder is not active."));
          return;
        }
        const rec = mediaRecorder;
        const mime = rec.mimeType || "audio/webm";
        rec.onstop = () => {
          const durationMs = Math.max(500, Date.now() - startedAtMs);
          const blob = new Blob(chunks.length ? chunks : ["recording"], { type: mime });
          cleanup();
          useRecorderStore.getState().setStatus("review");
          void saveRecoveryBlob(blob, durationMs);
          resolve({ blob, mimeType: mime, durationMs });
        };
        rec.stop();
      });
    },
  };
}
