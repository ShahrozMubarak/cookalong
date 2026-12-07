import { selectOrderedSources } from "./codec";
import { SfxBus } from "./sfxBus";
import { StepSyncTracker } from "./sync";
import type {
  AudioElementLike,
  AudioEngineEventMap,
  AudioRecipeProgram,
  AudioSourceCandidate,
  AudioStepTrack,
} from "./types";

type EventKey = keyof AudioEngineEventMap;
type Listener<K extends EventKey> = (payload: AudioEngineEventMap[K]) => void;

export interface AudioEngineOptions {
  createAudioElement?: () => AudioElementLike;
  sfxBus?: SfxBus;
  raf?: (cb: () => void) => number;
  cancelRaf?: (id: number) => void;
  preloadImage?: (url: string) => void;
}

function defaultCreateAudioElement(): AudioElementLike {
  if (typeof Audio === "undefined") {
    throw new Error("Audio element unavailable outside browser without factory");
  }
  return new Audio() as unknown as AudioElementLike;
}

export class CookalongAudioEngine {
  private readonly createAudio: () => AudioElementLike;
  private readonly sfxBus: SfxBus;
  private readonly raf: (cb: () => void) => number;
  private readonly cancelRaf: (id: number) => void;
  private readonly preloadImage?: (url: string) => void;

  private activeEl: AudioElementLike | null = null;
  private standbyEl: AudioElementLike | null = null;
  private standbyStepIndex = -1;

  private program: AudioRecipeProgram | null = null;
  private stepIndex = 0;
  private orderedSources: AudioSourceCandidate[] = [];
  private sourceCursor = 0;
  private retryCount = 0;
  private speed = 1;
  private volume = 1;
  private playing = false;
  private destroyed = false;
  private rafId: number | null = null;
  private syncTracker: StepSyncTracker | null = null;
  private lastMediaId: string | null = null;
  private activeCleanup: (() => void) | null = null;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;

  private listeners: { [K in EventKey]?: Set<Listener<K>> } = {};

  constructor(options: AudioEngineOptions = {}) {
    this.createAudio = options.createAudioElement ?? defaultCreateAudioElement;
    this.sfxBus = options.sfxBus ?? new SfxBus();
    this.raf =
      options.raf ??
      ((cb) =>
        typeof requestAnimationFrame !== "undefined" ? requestAnimationFrame(cb) : 0);
    this.cancelRaf =
      options.cancelRaf ??
      ((id) => {
        if (typeof cancelAnimationFrame !== "undefined") cancelAnimationFrame(id);
      });
    this.preloadImage = options.preloadImage;
  }

  on<K extends EventKey>(event: K, listener: Listener<K>): () => void {
    const existing = (this.listeners[event] ?? new Set<Listener<K>>()) as Set<Listener<K>>;
    existing.add(listener);
    this.listeners[event] = existing as never;
    return () => {
      existing.delete(listener);
    };
  }

  private emit<K extends EventKey>(event: K, payload: AudioEngineEventMap[K]): void {
    const set = this.listeners[event] as Set<Listener<K>> | undefined;
    if (!set) return;
    for (const listener of set) {
      listener(payload);
    }
  }

  getSfxBus(): SfxBus {
    return this.sfxBus;
  }

  getState() {
    const step = this.program?.steps[this.stepIndex] ?? null;
    const positionMs = this.activeEl ? Math.round(this.activeEl.currentTime * 1000) : 0;
    const durationMs = this.resolveDurationMs(step);
    return {
      stepIndex: this.stepIndex,
      playing: this.playing,
      positionMs,
      durationMs,
      speed: this.speed,
      volume: this.volume,
      hasActiveRaf: this.rafId !== null,
      step,
    };
  }

  load(program: AudioRecipeProgram, stepIndex = 0): void {
    if (this.destroyed) return;
    this.stopClock();
    this.clearRetryTimer();
    this.playing = false;
    this.program = program;
    this.stepIndex = Math.max(0, Math.min(program.steps.length - 1, stepIndex));
    this.standbyStepIndex = -1;
    this.loadCurrentStep(false);
  }

  async play(): Promise<void> {
    if (this.destroyed || !this.program || !this.activeEl) return;
    this.sfxBus.ensureReady();
    this.playing = true;
    try {
      await this.activeEl.play();
      this.emitTimeUpdate();
      this.startClock();
      this.updateMediaSession();
    } catch {
      this.playing = false;
      this.stopClock();
      this.emit("error", {
        message: "Playback blocked or failed. Tap play to retry.",
        retryable: true,
        stepIndex: this.stepIndex,
      });
    }
  }

  pause(): void {
    this.playing = false;
    this.stopClock();
    this.activeEl?.pause();
    this.emitTimeUpdate();
  }

  seek(ms: number): void {
    if (!this.activeEl || !this.program) return;
    const step = this.program.steps[this.stepIndex];
    const durationMs = this.resolveDurationMs(step ?? null);
    const targetMs = Math.max(0, Math.min(durationMs || ms, ms));
    this.syncTracker?.onSeek(targetMs);
    this.activeEl.currentTime = targetMs / 1000;
    this.emitTimeUpdate();
  }

  async next(): Promise<boolean> {
    if (!this.program || this.stepIndex >= this.program.steps.length - 1) {
      return false;
    }
    const targetIndex = this.stepIndex + 1;
    const wasPlaying = this.playing;
    this.stopClock();
    this.clearRetryTimer();
    this.activeEl?.pause();
    this.stepIndex = targetIndex;

    if (this.standbyEl && this.standbyStepIndex === targetIndex) {
      const oldActive = this.activeEl;
      this.detachActiveListeners();
      this.activeEl = this.standbyEl;
      this.standbyEl = oldActive;
      this.standbyStepIndex = -1;
      this.attachActiveStepState(this.program.steps[this.stepIndex]!);
      this.activeEl.playbackRate = this.speed;
      this.activeEl.volume = this.volume;
      this.preloadStandbyNext();
      this.emit("stepchange", {
        stepIndex: this.stepIndex,
        step: this.program.steps[this.stepIndex]!,
      });
      this.emitTimeUpdate();
      if (wasPlaying) {
        await this.play();
      }
      return true;
    }

    this.loadCurrentStep(wasPlaying);
    if (wasPlaying) {
      await this.play();
    }
    return true;
  }

  async prev(): Promise<boolean> {
    if (!this.program || this.stepIndex <= 0) return false;
    const wasPlaying = this.playing;
    this.stopClock();
    this.activeEl?.pause();
    this.stepIndex -= 1;
    this.loadCurrentStep(wasPlaying);
    if (wasPlaying) {
      await this.play();
    }
    return true;
  }

  async replay(): Promise<void> {
    this.seek(0);
    await this.play();
  }

  setSpeed(rate: number): void {
    this.speed = Math.min(2.5, Math.max(0.5, rate));
    if (this.activeEl) {
      this.activeEl.playbackRate = this.speed;
    }
  }

  setVolume(volume: number): void {
    this.volume = Math.min(1, Math.max(0, volume));
    this.sfxBus.setBaseVoiceVolume(this.volume);
    if (this.activeEl) {
      this.activeEl.volume = this.volume;
    }
  }

  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.playing = false;
    this.stopClock();
    this.clearRetryTimer();
    this.detachActiveListeners();
    this.activeEl?.pause();
    this.standbyEl?.pause();
    this.activeEl = null;
    this.standbyEl = null;
    this.sfxBus.destroy();
    this.listeners = {};
  }

  private resolveDurationMs(step: AudioStepTrack | null): number {
    if (this.activeEl && Number.isFinite(this.activeEl.duration) && this.activeEl.duration > 0) {
      return Math.round(this.activeEl.duration * 1000);
    }
    return step?.durationMs ?? 0;
  }

  private ensureAudioElements(): void {
    if (!this.activeEl) {
      this.activeEl = this.createAudio();
    }
    if (!this.standbyEl) {
      this.standbyEl = this.createAudio();
    }
  }

  private attachActiveStepState(step: AudioStepTrack): void {
    this.lastMediaId = null;
    this.retryCount = 0;
    this.syncTracker = new StepSyncTracker({
      media: step.media,
      cues: step.cues,
      words: step.words,
      durationMs: step.durationMs,
      preloadImage: this.preloadImage,
    });
    this.attachActiveListeners();
  }

  private loadCurrentStep(keepPlayingFlag: boolean): void {
    if (!this.program) return;
    const step = this.program.steps[this.stepIndex];
    if (!step) return;
    this.ensureAudioElements();
    this.detachActiveListeners();

    const el = this.activeEl!;
    this.orderedSources = selectOrderedSources(step.sources, (m) => el.canPlayType(m));
    this.sourceCursor = 0;
    this.playing = keepPlayingFlag;

    this.attachActiveStepState(step);
    el.playbackRate = this.speed;
    el.volume = this.volume;
    const first = this.orderedSources[0];
    if (first) {
      el.src = first.url;
      el.preload = "auto";
      el.load();
    }

    this.preloadStandbyNext();
    this.emit("stepchange", { stepIndex: this.stepIndex, step });
    this.emitTimeUpdate();
    this.updateMediaSession();
  }

  private preloadStandbyNext(): void {
    if (!this.program || !this.standbyEl) return;
    const nextIdx = this.stepIndex + 1;
    const nextStep = this.program.steps[nextIdx];
    if (!nextStep) {
      this.standbyStepIndex = -1;
      return;
    }
    const candidates = selectOrderedSources(nextStep.sources, (m) =>
      this.standbyEl!.canPlayType(m),
    );
    const chosen = candidates[0];
    if (!chosen) return;
    this.standbyStepIndex = nextIdx;
    this.standbyEl.src = chosen.url;
    this.standbyEl.preload = "auto";
    this.standbyEl.load();
  }

  private detachActiveListeners(): void {
    this.activeCleanup?.();
    this.activeCleanup = null;
  }

  private attachActiveListeners(): void {
    const el = this.activeEl;
    if (!el) return;

    const onEnded = () => {
      this.playing = false;
      this.stopClock();
      const finishedRecipe = !this.program || this.stepIndex >= this.program.steps.length - 1;
      this.emit("ended", { stepIndex: this.stepIndex, finishedRecipe });
    };

    const onWaiting = () => this.emit("buffering", { buffering: true });
    const onPlaying = () => this.emit("buffering", { buffering: false });

    const onError = () => {
      if (this.sourceCursor + 1 < this.orderedSources.length) {
        this.sourceCursor += 1;
        const fallback = this.orderedSources[this.sourceCursor]!;
        el.src = fallback.url;
        el.load();
        if (this.playing) {
          void el.play().catch(() => undefined);
        }
        return;
      }

      if (this.retryCount < 1) {
        this.retryCount += 1;
        this.clearRetryTimer();
        this.retryTimer = setTimeout(() => {
          if (this.destroyed || !this.activeEl) return;
          this.activeEl.load();
          if (this.playing) {
            void this.activeEl.play().catch(() => undefined);
          }
        }, 250);
        return;
      }

      this.playing = false;
      this.stopClock();
      this.emit("error", {
        message: "Unable to load step audio.",
        retryable: true,
        stepIndex: this.stepIndex,
      });
    };

    el.addEventListener("ended", onEnded);
    el.addEventListener("waiting", onWaiting);
    el.addEventListener("playing", onPlaying);
    el.addEventListener("error", onError);

    this.activeCleanup = () => {
      el.removeEventListener("ended", onEnded);
      el.removeEventListener("waiting", onWaiting);
      el.removeEventListener("playing", onPlaying);
      el.removeEventListener("error", onError);
    };
  }

  private startClock(): void {
    if (this.destroyed || !this.playing || this.rafId !== null) return;
    const tick = () => {
      if (this.destroyed || !this.playing) {
        this.rafId = null;
        return;
      }
      this.emitTimeUpdate();
      this.rafId = this.raf(tick);
    };
    this.rafId = this.raf(tick);
  }

  private stopClock(): void {
    if (this.rafId !== null) {
      this.cancelRaf(this.rafId);
      this.rafId = null;
    }
  }

  private clearRetryTimer(): void {
    if (this.retryTimer !== null) {
      clearTimeout(this.retryTimer);
      this.retryTimer = null;
    }
  }

  private emitTimeUpdate(): void {
    if (!this.program || !this.activeEl || !this.syncTracker) return;
    const step = this.program.steps[this.stepIndex] ?? null;
    const positionMs = Math.max(0, Math.round(this.activeEl.currentTime * 1000));
    const durationMs = this.resolveDurationMs(step);
    const sync = this.syncTracker.evaluate(positionMs);

    if (sync.activeMedia && sync.activeMedia.id !== this.lastMediaId) {
      this.lastMediaId = sync.activeMedia.id;
      this.emit("markerhit", {
        kind: "media",
        stepIndex: this.stepIndex,
        id: sync.activeMedia.id,
        atMs: positionMs,
      });
    }

    for (const cue of sync.newlyFiredCues) {
      this.emit("markerhit", {
        kind: "cue",
        stepIndex: this.stepIndex,
        id: cue.id,
        atMs: cue.atMs,
      });
      if (this.playing) {
        const releaseDuck = this.sfxBus.applyDuck(cue.duckDb ?? -6, cue.gainDb ?? 0);
        setTimeout(releaseDuck, 400);
      }
    }

    this.emit("timeupdate", {
      stepIndex: this.stepIndex,
      positionMs,
      durationMs,
      sync,
    });
  }

  private updateMediaSession(): void {
    if (typeof navigator === "undefined" || !("mediaSession" in navigator) || !this.program) {
      return;
    }
    const step = this.program.steps[this.stepIndex];
    const ms = navigator.mediaSession;
    if (typeof MediaMetadata !== "undefined") {
      ms.metadata = new MediaMetadata({
        title: step?.title || this.program.title,
        artist: "Cookalong",
        album: this.program.title,
        ...(this.program.artworkUrl
          ? { artwork: [{ src: this.program.artworkUrl }] }
          : {}),
      });
    }
    try {
      ms.setActionHandler("play", () => void this.play());
      ms.setActionHandler("pause", () => this.pause());
      ms.setActionHandler("previoustrack", () => void this.prev());
      ms.setActionHandler("nexttrack", () => void this.next());
      ms.setActionHandler("seekto", (details) => {
        if (typeof details.seekTime === "number") {
          this.seek(details.seekTime * 1000);
        }
      });
    } catch {
      // Some browsers reject specific MediaSession handlers
    }
  }
}
