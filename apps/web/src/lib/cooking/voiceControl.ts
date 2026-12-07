"use client";

export type VoiceCommand =
  | "next"
  | "back"
  | "repeat"
  | "pause"
  | "play"
  | "faster"
  | "slower"
  | "timer";

export interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionResultEventLike) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
}

export interface SpeechRecognitionResultEventLike {
  resultIndex?: number;
  results: ArrayLike<{
    isFinal?: boolean;
    0?: { transcript?: string };
  }>;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(win?: Window): SpeechRecognitionCtor | null {
  const target = win ?? (typeof window !== "undefined" ? window : undefined);
  if (!target) return null;
  const record = target as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return record.SpeechRecognition ?? record.webkitSpeechRecognition ?? null;
}

/**
 * Progressive feature detection for browser Web Speech API command recognition.
 */
export function isVoiceSupported(win?: Window): boolean {
  return getSpeechRecognitionCtor(win) !== null;
}

/**
 * Normalizes a spoken transcript snippet to one of the supported cooking commands.
 */
export function parseVoiceCommand(rawTranscript: string): VoiceCommand | null {
  const text = rawTranscript.trim().toLowerCase();
  if (!text) return null;
  if (/\b(next|continue|forward|skip)\b/.test(text)) return "next";
  if (/\b(back|previous|prev)\b/.test(text)) return "back";
  if (/\b(repeat|replay|again)\b/.test(text)) return "repeat";
  if (/\b(pause|stop|hold)\b/.test(text)) return "pause";
  if (/\b(play|resume|start)\b/.test(text) && !/\btimer\b/.test(text)) return "play";
  if (/\b(faster|speed up|quicker)\b/.test(text)) return "faster";
  if (/\b(slower|slow down)\b/.test(text)) return "slower";
  if (/\b(timer|start timer|set timer)\b/.test(text)) return "timer";
  return null;
}

/**
 * Manages hands-free speech command recognition, automatically pausing while
 * step voice audio is playing so the microphone does not hear the speaker.
 */
export class CookingVoiceController {
  private recognition: SpeechRecognitionLike | null = null;
  private active = false;
  private audioPlaying = false;
  private onCommand: (cmd: VoiceCommand, transcript: string) => void;
  private onStatus?: (status: "off" | "listening" | "paused_for_audio" | "unsupported") => void;

  constructor(options: {
    onCommand: (cmd: VoiceCommand, transcript: string) => void;
    onStatus?: (status: "off" | "listening" | "paused_for_audio" | "unsupported") => void;
    factory?: () => SpeechRecognitionLike | null;
  }) {
    this.onCommand = options.onCommand;
    this.onStatus = options.onStatus;

    if (options.factory) {
      this.recognition = options.factory();
    } else {
      const Ctor = getSpeechRecognitionCtor();
      this.recognition = Ctor ? new Ctor() : null;
    }

    if (this.recognition) {
      this.recognition.continuous = true;
      this.recognition.interimResults = false;
      this.recognition.lang = "en-US";
      this.recognition.onresult = (event) => {
        if (!this.active || this.audioPlaying) return;
        const start = event.resultIndex ?? 0;
        for (let i = start; i < event.results.length; i++) {
          const item = event.results[i];
          if (item?.isFinal === false) continue;
          const transcript = item?.[0]?.transcript ?? "";
          const cmd = parseVoiceCommand(transcript);
          if (cmd) {
            this.onCommand(cmd, transcript);
          }
        }
      };
      this.recognition.onerror = () => {
        if (!this.active) this.onStatus?.("off");
      };
      this.recognition.onend = () => {
        // Restart between utterances only while user left voice enabled & audio is silent
        if (this.active && !this.audioPlaying) {
          this.safeStart();
        }
      };
    }
  }

  private safeStart(): void {
    if (!this.recognition) return;
    try {
      this.recognition.start();
      this.onStatus?.("listening");
    } catch {
      // Browser may reject duplicate start(); keep state resilient
    }
  }

  private safeStop(): void {
    if (!this.recognition) return;
    try {
      this.recognition.stop();
    } catch {
      // Ignore already-stopped errors
    }
  }

  setEnabled(enabled: boolean): void {
    if (!this.recognition) {
      this.active = false;
      this.onStatus?.("unsupported");
      return;
    }
    this.active = enabled;
    if (!enabled) {
      this.safeStop();
      this.onStatus?.("off");
      return;
    }
    if (this.audioPlaying) {
      this.safeStop();
      this.onStatus?.("paused_for_audio");
      return;
    }
    this.safeStart();
  }

  setAudioPlaying(playing: boolean): void {
    this.audioPlaying = playing;
    if (!this.recognition || !this.active) return;
    if (playing) {
      this.safeStop();
      this.onStatus?.("paused_for_audio");
    } else {
      this.safeStart();
    }
  }

  destroy(): void {
    this.active = false;
    this.safeStop();
    if (this.recognition) {
      this.recognition.onresult = null;
      this.recognition.onerror = null;
      this.recognition.onend = null;
      this.recognition = null;
    }
  }
}
