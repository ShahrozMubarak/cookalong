import type {
  AudioRecipeProgram,
  AudioSourceCandidate,
  TranscriptWord,
} from "@/lib/audio";
import type { MockRecipeDetail } from "@/mocks/fixtures/recipes";

const FALLBACK_AUDIO: AudioSourceCandidate = {
  url: "/fixtures/step-sample.wav",
  codec: "wav",
  mime: "audio/wav",
};

function extractAudioSources(step: MockRecipeDetail["steps"][number]): AudioSourceCandidate[] {
  const variants = (step.audio_media?.variants ?? []) as Array<{
    url?: string;
    mime?: string;
    codec?: string;
  }>;
  const parsed: AudioSourceCandidate[] = variants
    .filter((v) => typeof v.url === "string" && v.url.length > 0)
    .map((v) => {
      const mime = v.mime ?? "audio/mp4";
      const codec: AudioSourceCandidate["codec"] = mime.includes("opus")
        ? "opus"
        : mime.includes("wav")
          ? "wav"
          : mime.includes("mpeg")
            ? "mp3"
            : "aac";
      return { url: v.url!, codec, mime };
    });

  return parsed.length > 0 ? parsed : [FALLBACK_AUDIO];
}

function buildFallbackWords(text: string, durationMs: number): TranscriptWord[] {
  const tokens = text.trim().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return [];
  const stepDuration = Math.max(1000, durationMs);
  const slot = stepDuration / tokens.length;
  return tokens.map((w, idx) => ({
    w,
    startMs: Math.round(idx * slot),
    endMs: Math.round((idx + 1) * slot),
  }));
}

export function buildAudioProgramFromRecipe(
  recipe: MockRecipeDetail,
  wordsOverride?: TranscriptWord[],
): AudioRecipeProgram {
  return {
    recipeId: recipe.id,
    title: recipe.title,
    artworkUrl: null,
    steps: recipe.steps.map((step) => {
      const durationMs =
        step.audio_end_ms !== null &&
        step.audio_start_ms !== null &&
        step.audio_end_ms > step.audio_start_ms
          ? step.audio_end_ms - step.audio_start_ms
          : step.audio_media?.duration_ms ?? 2500;

      const safeWords =
        wordsOverride && step.position === 1
          ? wordsOverride
          : buildFallbackWords(step.text, durationMs);

      return {
        stepId: step.id,
        position: step.position,
        title: step.title || `Step ${step.position}`,
        durationMs,
        sources: extractAudioSources(step),
        // Honesty Rule 6: unapproved AI images must never render on public/cooking screens
        media: step.media
          .filter((m) => m.source !== "ai" || m.approved)
          .map((m) => ({
            id: m.id,
            url: "/icons/icon-512.svg",
            altText: m.alt_text || `Step ${step.position} photo`,
            blurhash: m.media?.blurhash ?? null,
            aiGenerated: m.source === "ai" || Boolean(m.media?.ai_generated),
            approved: m.approved,
            showAtMs: m.show_at_ms ?? 0,
            hideAtMs: m.hide_at_ms ?? null,
          })),
        cues: step.cues
          .filter((c) => c.approved)
          .map((c) => ({
            id: c.id,
            kind: c.kind,
            text: c.text,
            atMs: c.at_ms ?? 0,
            gainDb: c.audio_mix?.gain_db ?? 0,
            duckDb: c.audio_mix?.duck_db ?? -6,
          })),
        words: safeWords,
      };
    }),
  };
}
