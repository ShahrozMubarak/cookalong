import { clampGain, dbToGain } from "./codec";

interface GainNodeLike {
  gain: { value: number };
  connect?: (dest: unknown) => void;
}

interface AudioContextLike {
  state: string;
  currentTime: number;
  destination: unknown;
  resume: () => Promise<void>;
  close?: () => Promise<void>;
  createGain: () => GainNodeLike;
  createOscillator?: () => {
    type: string;
    frequency: { value: number };
    connect: (dest: unknown) => void;
    start: (when?: number) => void;
    stop: (when?: number) => void;
  };
}

/**
 * Web Audio SFX bus managing voice ducking and independent alert chimes.
 * Resumes lazily on first user gesture and never blocks voice playback.
 */
export class SfxBus {
  private ctx: AudioContextLike | null = null;
  private voiceGain: GainNodeLike | null = null;
  private sfxGain: GainNodeLike | null = null;
  private baseVoiceVolume = 1;
  private activeDuckCount = 0;

  constructor(private readonly createContext?: () => AudioContextLike | null) {}

  ensureReady(): boolean {
    if (typeof window === "undefined" && !this.createContext) return false;
    if (!this.ctx) {
      if (this.createContext) {
        this.ctx = this.createContext();
      } else {
        const Ctor =
          (window as unknown as { AudioContext?: new () => AudioContextLike }).AudioContext ??
          (window as unknown as { webkitAudioContext?: new () => AudioContextLike })
            .webkitAudioContext;
        if (!Ctor) return false;
        try {
          this.ctx = new Ctor();
        } catch {
          return false;
        }
      }

      if (this.ctx) {
        this.voiceGain = this.ctx.createGain();
        this.sfxGain = this.ctx.createGain();
        this.voiceGain.connect?.(this.ctx.destination);
        this.sfxGain.connect?.(this.ctx.destination);
        this.voiceGain.gain.value = this.baseVoiceVolume;
      }
    }

    if (this.ctx && this.ctx.state === "suspended") {
      void this.ctx.resume().catch(() => undefined);
    }
    return this.ctx !== null;
  }

  getVoiceLinearGain(): number {
    return this.voiceGain ? this.voiceGain.gain.value : this.baseVoiceVolume;
  }

  setBaseVoiceVolume(volume: number): void {
    this.baseVoiceVolume = clampGain(volume);
    if (this.voiceGain && this.activeDuckCount === 0) {
      this.voiceGain.gain.value = this.baseVoiceVolume;
    }
  }

  applyDuck(duckDb = -6, gainDb = 0): () => void {
    this.ensureReady();
    this.activeDuckCount += 1;

    if (this.voiceGain) {
      this.voiceGain.gain.value = clampGain(this.baseVoiceVolume * dbToGain(duckDb));
    }
    if (this.sfxGain) {
      this.sfxGain.gain.value = dbToGain(gainDb);
    }

    let released = false;
    return () => {
      if (released) return;
      released = true;
      this.activeDuckCount = Math.max(0, this.activeDuckCount - 1);
      if (this.activeDuckCount === 0 && this.voiceGain) {
        this.voiceGain.gain.value = this.baseVoiceVolume;
      }
    };
  }

  /** Plays a crisp dual-tone chime unaffected by voice ducking. */
  playChime(volume = 0.8): boolean {
    if (!this.ensureReady() || !this.ctx || !this.ctx.createOscillator || !this.sfxGain) {
      return false;
    }
    try {
      this.sfxGain.gain.value = clampGain(volume);
      const osc = this.ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.value = 880;
      osc.connect(this.sfxGain);
      const t = this.ctx.currentTime;
      osc.start(t);
      osc.stop(t + 0.25);
      return true;
    } catch {
      return false;
    }
  }

  destroy(): void {
    this.activeDuckCount = 0;
    void this.ctx?.close?.().catch(() => undefined);
    this.ctx = null;
    this.voiceGain = null;
    this.sfxGain = null;
  }
}
