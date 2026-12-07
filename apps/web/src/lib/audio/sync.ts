import type {
  StepCueMarker,
  StepMediaMarker,
  SyncSnapshot,
  TranscriptWord,
} from "./types";

const PRELOAD_LOOKAHEAD_MS = 3_000;

/**
 * Binary searches sorted `showAtMs` media markers to find the active photo at `positionMs`.
 * Falls back to evenly distributed slots if timestamps are all missing/zero.
 */
export function findActiveMedia(
  sortedMedia: StepMediaMarker[],
  positionMs: number,
  stepDurationMs: number,
): { media: StepMediaMarker | null; index: number } {
  if (sortedMedia.length === 0) return { media: null, index: -1 };

  const hasExplicitTimings = sortedMedia.some((m, i) => i > 0 && m.showAtMs > 0);
  if (!hasExplicitTimings && sortedMedia.length > 1 && stepDurationMs > 0) {
    const sliceMs = stepDurationMs / sortedMedia.length;
    const idx = Math.min(
      sortedMedia.length - 1,
      Math.max(0, Math.floor(Math.max(0, positionMs) / sliceMs)),
    );
    return { media: sortedMedia[idx] ?? null, index: idx };
  }

  let low = 0;
  let high = sortedMedia.length - 1;
  let candidate = -1;

  while (low <= high) {
    const mid = (low + high) >> 1;
    const item = sortedMedia[mid]!;
    if (item.showAtMs <= positionMs) {
      candidate = mid;
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }

  if (candidate === -1) {
    return { media: sortedMedia[0] ?? null, index: 0 };
  }

  const chosen = sortedMedia[candidate]!;
  if (
    chosen.hideAtMs !== null &&
    chosen.hideAtMs !== undefined &&
    positionMs > chosen.hideAtMs
  ) {
    return { media: null, index: -1 };
  }
  return { media: chosen, index: candidate };
}

/** Binary searches sorted transcript words to find the currently spoken word. */
export function findActiveWord(
  sortedWords: TranscriptWord[],
  positionMs: number,
): { word: TranscriptWord | null; index: number } {
  if (sortedWords.length === 0) return { word: null, index: -1 };

  let low = 0;
  let high = sortedWords.length - 1;

  while (low <= high) {
    const mid = (low + high) >> 1;
    const word = sortedWords[mid]!;
    if (positionMs < word.startMs) {
      high = mid - 1;
    } else if (positionMs > word.endMs) {
      low = mid + 1;
    } else {
      return { word, index: mid };
    }
  }

  return { word: null, index: -1 };
}

/** Finds the next media marker starting within `PRELOAD_LOOKAHEAD_MS` ahead of `positionMs`. */
export function findPreloadMedia(
  sortedMedia: StepMediaMarker[],
  positionMs: number,
): StepMediaMarker | null {
  if (sortedMedia.length <= 1) return null;
  let low = 0;
  let high = sortedMedia.length - 1;
  let nextIdx = -1;

  while (low <= high) {
    const mid = (low + high) >> 1;
    if (sortedMedia[mid]!.showAtMs > positionMs) {
      nextIdx = mid;
      high = mid - 1;
    } else {
      low = mid + 1;
    }
  }

  if (nextIdx === -1) return null;
  const next = sortedMedia[nextIdx]!;
  return next.showAtMs - positionMs <= PRELOAD_LOOKAHEAD_MS ? next : null;
}

/**
 * Stateful binary-search cue & media sync tracker.
 * Forward seeks skip past cues without firing them retroactively;
 * backward seeks reset cues after the seek position so they can fire again.
 */
export class StepSyncTracker {
  private readonly sortedMedia: StepMediaMarker[];
  private readonly sortedCues: StepCueMarker[];
  private readonly sortedWords: TranscriptWord[];
  private readonly stepDurationMs: number;
  private readonly preloadedUrls = new Set<string>();
  private lastPositionMs = 0;
  private firedCueIds = new Set<string>();

  constructor(input: {
    media: StepMediaMarker[];
    cues: StepCueMarker[];
    words: TranscriptWord[];
    durationMs: number;
    preloadImage?: (url: string) => void;
  }) {
    this.sortedMedia = [...input.media]
      .filter((m) => m.approved !== false)
      .sort((a, b) => a.showAtMs - b.showAtMs);
    this.sortedCues = [...input.cues].sort((a, b) => a.atMs - b.atMs);
    this.sortedWords = [...input.words].sort((a, b) => a.startMs - b.startMs);
    this.stepDurationMs = input.durationMs;
    this.preloadImageCb = input.preloadImage;
  }

  private readonly preloadImageCb?: (url: string) => void;

  /**
   * Handles explicit user seek jumps:
   * - Backward seek resets fired cues at or after `targetMs`.
   * - Forward seek pre-marks skipped cues (< `targetMs`) so they never fire retroactively.
   */
  onSeek(targetMs: number): void {
    const clamped = Math.max(0, targetMs);
    if (clamped < this.lastPositionMs) {
      for (const cue of this.sortedCues) {
        if (cue.atMs >= clamped) {
          this.firedCueIds.delete(cue.id);
        }
      }
    } else if (clamped > this.lastPositionMs) {
      for (const cue of this.sortedCues) {
        if (cue.atMs < clamped) {
          this.firedCueIds.add(cue.id);
        }
      }
    }
    this.lastPositionMs = clamped;
  }

  evaluate(positionMs: number): SyncSnapshot {
    const pos = Math.max(0, positionMs);
    const prev = this.lastPositionMs;
    this.lastPositionMs = pos;

    const activeMediaResult = findActiveMedia(this.sortedMedia, pos, this.stepDurationMs);
    const activeWordResult = findActiveWord(this.sortedWords, pos);
    const preloadMedia = findPreloadMedia(this.sortedMedia, pos);

    if (preloadMedia && !this.preloadedUrls.has(preloadMedia.url)) {
      this.preloadedUrls.add(preloadMedia.url);
      if (this.preloadImageCb) {
        this.preloadImageCb(preloadMedia.url);
      } else if (typeof Image !== "undefined") {
        const img = new Image();
        img.src = preloadMedia.url;
        void img.decode?.().catch(() => undefined);
      }
    }

    const newlyFiredCues: StepCueMarker[] = [];
    // Binary search first cue >= prev, scan only up to pos
    let low = 0;
    let high = this.sortedCues.length - 1;
    let startIdx = this.sortedCues.length;
    while (low <= high) {
      const mid = (low + high) >> 1;
      if (this.sortedCues[mid]!.atMs >= Math.min(prev, pos)) {
        startIdx = mid;
        high = mid - 1;
      } else {
        low = mid + 1;
      }
    }

    for (let i = startIdx; i < this.sortedCues.length; i++) {
      const cue = this.sortedCues[i]!;
      if (cue.atMs > pos) break;
      if (!this.firedCueIds.has(cue.id)) {
        this.firedCueIds.add(cue.id);
        newlyFiredCues.push(cue);
      }
    }

    return {
      positionMs: pos,
      activeMedia: activeMediaResult.media,
      activeMediaIndex: activeMediaResult.index,
      preloadMedia,
      activeWord: activeWordResult.word,
      activeWordIndex: activeWordResult.index,
      newlyFiredCues,
    };
  }
}
