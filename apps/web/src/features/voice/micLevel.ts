"use client";

export type VoiceOrbState = "idle" | "listening" | "thinking" | "speaking" | "error";

export type MicPermissionState = "prompt" | "granted" | "denied" | "unavailable";

export function computeRmsLevel(samples: Uint8Array): number {
  if (samples.length === 0) return 0;
  let sumSq = 0;
  for (let i = 0; i < samples.length; i += 1) {
    const centered = ((samples[i] ?? 128) - 128) / 128;
    sumSq += centered * centered;
  }
  const rms = Math.sqrt(sumSq / samples.length);
  // Scale typical speech RMS (~0.1-0.3) smoothly into [0, 1]
  return Math.max(0, Math.min(1, rms * 3.2));
}

export interface MicLevelController {
  startMic: (
    onLevel: (level: number) => void,
    onPermissionError?: (state: MicPermissionState) => void,
  ) => Promise<boolean>;
  startFixturePulse: (onLevel: (level: number) => void, durationMs?: number) => () => void;
  stop: () => void;
}

export function createMicLevelController(): MicLevelController {
  let audioCtx: AudioContext | null = null;
  let stream: MediaStream | null = null;
  let rafId: number | null = null;
  let fixtureTimer: ReturnType<typeof setTimeout> | null = null;
  let fixtureRaf: number | null = null;

  const stop = () => {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    if (fixtureRaf !== null) {
      cancelAnimationFrame(fixtureRaf);
      fixtureRaf = null;
    }
    if (fixtureTimer !== null) {
      clearTimeout(fixtureTimer);
      fixtureTimer = null;
    }
    if (stream) {
      for (const track of stream.getTracks()) {
        try {
          track.stop();
        } catch {
          // ignore track cleanup error
        }
      }
      stream = null;
    }
    if (audioCtx) {
      try {
        void audioCtx.close();
      } catch {
        // ignore audioCtx close error
      }
      audioCtx = null;
    }
  };

  const startMic = async (
    onLevel: (level: number) => void,
    onPermissionError?: (state: MicPermissionState) => void,
  ): Promise<boolean> => {
    stop();
    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.getUserMedia !== "function"
    ) {
      onPermissionError?.("unavailable");
      return false;
    }

    try {
      const mediaStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream = mediaStream;
      const AudioCtx =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) {
        onLevel(0.25);
        return true;
      }

      const ctx = new AudioCtx();
      audioCtx = ctx;
      const source = ctx.createMediaStreamSource(mediaStream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);

      const data = new Uint8Array(analyser.fftSize);
      const tick = () => {
        if (!stream) return;
        analyser.getByteTimeDomainData(data);
        onLevel(computeRmsLevel(data));
        rafId = requestAnimationFrame(tick);
      };
      rafId = requestAnimationFrame(tick);
      return true;
    } catch (error) {
      stop();
      const name = error instanceof DOMException ? error.name : "";
      if (name === "NotAllowedError" || name === "PermissionDeniedError") {
        onPermissionError?.("denied");
      } else {
        onPermissionError?.("unavailable");
      }
      return false;
    }
  };

  const startFixturePulse = (onLevel: (level: number) => void, durationMs = 1800) => {
    stop();
    const startMs = typeof performance !== "undefined" ? performance.now() : Date.now();
    const sampleBuf = new Uint8Array(128);

    const step = () => {
      const now = typeof performance !== "undefined" ? performance.now() : Date.now();
      const elapsed = now - startMs;
      if (elapsed >= durationMs) {
        onLevel(0);
        stop();
        return;
      }
      const phase = (elapsed / 1000) * Math.PI * 3.5;
      const amp = 22 + Math.round(Math.abs(Math.sin(phase)) * 42);
      for (let i = 0; i < sampleBuf.length; i += 1) {
        sampleBuf[i] = Math.max(0, Math.min(255, Math.round(128 + Math.sin(i * 0.4 + phase) * amp)));
      }
      onLevel(computeRmsLevel(sampleBuf));
      fixtureRaf = requestAnimationFrame(step);
    };

    step();
    fixtureTimer = setTimeout(() => {
      onLevel(0);
      stop();
    }, durationMs);

    return stop;
  };

  return { startMic, startFixturePulse, stop };
}
