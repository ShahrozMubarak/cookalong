import type { AudioSourceCandidate } from "./types";

const CODEC_RANK: Record<AudioSourceCandidate["codec"], number> = {
  opus: 0,
  aac: 1,
  mp3: 2,
  wav: 3,
};

/**
 * Ranks playable sources using `canPlayType`, preferring Opus over AAC,
 * while retaining unverified candidates at the end as emergency fallbacks.
 */
export function selectOrderedSources(
  sources: AudioSourceCandidate[],
  canPlayType: (mime: string) => "" | "maybe" | "probably",
): AudioSourceCandidate[] {
  const scored = sources.map((source) => {
    const support = canPlayType(source.mime);
    const supportRank = support === "probably" ? 0 : support === "maybe" ? 1 : 2;
    return {
      source,
      supportRank,
      codecRank: CODEC_RANK[source.codec] ?? 9,
    };
  });

  scored.sort((a, b) => {
    if (a.supportRank !== b.supportRank) return a.supportRank - b.supportRank;
    return a.codecRank - b.codecRank;
  });

  return scored.map((item) => item.source);
}

export function dbToGain(db: number): number {
  if (!Number.isFinite(db)) return 1;
  return clampGain(Math.pow(10, db / 20));
}

export function clampGain(value: number): number {
  if (!Number.isFinite(value)) return 1;
  return Math.min(2, Math.max(0, value));
}
