export interface AudioSourceCandidate {
  url: string;
  codec: "opus" | "aac" | "mp3" | "wav";
  mime: string;
  bitrateKbps?: number;
}

export interface StepMediaMarker {
  id: string;
  url: string;
  altText: string;
  blurhash?: string | null;
  aiGenerated?: boolean;
  approved?: boolean;
  showAtMs: number;
  hideAtMs?: number | null;
}

export interface StepCueMarker {
  id: string;
  kind: "sound" | "aroma" | "visual" | "texture";
  text: string;
  atMs: number;
  sfxUrl?: string | null;
  gainDb?: number;
  duckDb?: number;
}

export interface TranscriptWord {
  w: string;
  startMs: number;
  endMs: number;
}

export interface AudioStepTrack {
  stepId: string;
  position: number;
  title: string;
  durationMs: number;
  sources: AudioSourceCandidate[];
  media: StepMediaMarker[];
  cues: StepCueMarker[];
  words: TranscriptWord[];
}

export interface AudioRecipeProgram {
  recipeId: string;
  title: string;
  artworkUrl?: string | null;
  steps: AudioStepTrack[];
}

export interface AudioElementLike {
  src: string;
  currentTime: number;
  duration: number;
  playbackRate: number;
  volume: number;
  paused: boolean;
  preload: string;
  load: () => void;
  play: () => Promise<void>;
  pause: () => void;
  canPlayType: (mime: string) => "" | "maybe" | "probably";
  addEventListener: (type: string, listener: () => void) => void;
  removeEventListener: (type: string, listener: () => void) => void;
}

export interface SyncSnapshot {
  positionMs: number;
  activeMedia: StepMediaMarker | null;
  activeMediaIndex: number;
  preloadMedia: StepMediaMarker | null;
  activeWord: TranscriptWord | null;
  activeWordIndex: number;
  newlyFiredCues: StepCueMarker[];
}

export interface AudioEngineEventMap {
  timeupdate: {
    stepIndex: number;
    positionMs: number;
    durationMs: number;
    sync: SyncSnapshot;
  };
  stepchange: {
    stepIndex: number;
    step: AudioStepTrack;
  };
  ended: {
    stepIndex: number;
    finishedRecipe: boolean;
  };
  buffering: {
    buffering: boolean;
  };
  error: {
    message: string;
    retryable: boolean;
    stepIndex: number;
  };
  markerhit: {
    kind: "media" | "cue";
    stepIndex: number;
    id: string;
    atMs: number;
  };
}
