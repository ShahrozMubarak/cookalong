"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@cookalong/ui";
import { CookalongAudioEngine, type AudioRecipeProgram } from "@/lib/audio";

const FIXTURE_PROGRAM: AudioRecipeProgram = {
  recipeId: "dev-audio-fixture",
  title: "Stage 7 Audio Harness Fixture",
  steps: [
    {
      stepId: "step-1",
      position: 1,
      title: "Step 1: Warm oil",
      durationMs: 2500,
      sources: [{ url: "/fixtures/step-sample.wav", codec: "wav", mime: "audio/wav" }],
      media: [
        { id: "img-1", url: "/icons/icon-192.svg", altText: "Pan warming", showAtMs: 0, approved: true },
        { id: "img-2", url: "/icons/icon-192.svg", altText: "Add spices", showAtMs: 800, approved: true },
        { id: "img-3", url: "/icons/icon-192.svg", altText: "Sizzle ready", showAtMs: 1600, approved: true },
      ],
      cues: [{ id: "cue-1", kind: "sound", text: "Crisp sizzle", atMs: 1000, duckDb: -6, gainDb: 0 }],
      words: [
        { w: "Warm", startMs: 0, endMs: 500 },
        { w: "the", startMs: 500, endMs: 900 },
        { w: "oil", startMs: 900, endMs: 1400 },
        { w: "until", startMs: 1400, endMs: 1900 },
        { w: "shimmering", startMs: 1900, endMs: 2500 },
      ],
    },
    {
      stepId: "step-2",
      position: 2,
      title: "Step 2: Fold onions",
      durationMs: 2500,
      sources: [{ url: "/fixtures/step-sample.wav", codec: "wav", mime: "audio/wav" }],
      media: [
        { id: "img-4", url: "/icons/icon-512.svg", altText: "Fold onions", showAtMs: 0, approved: true },
      ],
      cues: [],
      words: [{ w: "Fold", startMs: 0, endMs: 2500 }],
    },
  ],
};

export function DevAudioHarness() {
  const engineRef = useRef<CookalongAudioEngine | null>(null);
  const [stepIndex, setStepIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [positionMs, setPositionMs] = useState(0);
  const [activeMediaId, setActiveMediaId] = useState<string>("none");
  const [activeWord, setActiveWord] = useState<string>("none");
  const [firedCues, setFiredCues] = useState<string[]>([]);
  const [rafActive, setRafActive] = useState(false);

  useEffect(() => {
    const engine = new CookalongAudioEngine();
    engineRef.current = engine;

    const unsubStep = engine.on("stepchange", (e) => {
      setStepIndex(e.stepIndex);
    });
    const unsubTime = engine.on("timeupdate", (e) => {
      setPositionMs(e.positionMs);
      setActiveMediaId(e.sync.activeMedia?.id ?? "none");
      setActiveWord(e.sync.activeWord?.w ?? "none");
      setPlaying(engine.getState().playing);
      setRafActive(engine.getState().hasActiveRaf);
    });
    const unsubMarker = engine.on("markerhit", (e) => {
      if (e.kind === "cue") {
        setFiredCues((prev) => [...prev, e.id]);
      }
    });
    const unsubEnd = engine.on("ended", () => {
      setPlaying(false);
      setRafActive(false);
    });

    engine.load(FIXTURE_PROGRAM, 0);

    return () => {
      unsubStep();
      unsubTime();
      unsubMarker();
      unsubEnd();
      engine.destroy();
    };
  }, []);

  return (
    <main className="mx-auto max-w-2xl p-6 space-y-4">
      <h1 className="text-2xl font-semibold">Audio & Sync Engine Harness (`/dev/audio`)</h1>

      <div className="flex flex-wrap gap-2">
        <Button type="button" onClick={() => void engineRef.current?.play()}>
          Play
        </Button>
        <Button type="button" variant="secondary" onClick={() => engineRef.current?.pause()}>
          Pause
        </Button>
        <Button type="button" variant="secondary" onClick={() => engineRef.current?.seek(950)}>
          Seek 950ms
        </Button>
        <Button type="button" variant="secondary" onClick={() => engineRef.current?.seek(1700)}>
          Seek 1700ms
        </Button>
        <Button type="button" variant="secondary" onClick={() => void engineRef.current?.next()}>
          Next step
        </Button>
        <Button type="button" variant="ghost" onClick={() => engineRef.current?.getSfxBus().playChime()}>
          Play chime
        </Button>
      </div>

      <dl className="grid grid-cols-2 gap-2 border border-[var(--ui-border)] p-4 text-sm">
        <dt>Step index</dt>
        <dd data-testid="step-index">{stepIndex}</dd>
        <dt>Playing</dt>
        <dd data-testid="playing-state">{String(playing)}</dd>
        <dt>Playhead ms</dt>
        <dd data-testid="playhead-ms">{positionMs}</dd>
        <dt>Active image</dt>
        <dd data-testid="active-image">{activeMediaId}</dd>
        <dt>Active word</dt>
        <dd data-testid="active-word">{activeWord}</dd>
        <dt>Fired cues</dt>
        <dd data-testid="fired-cues">{firedCues.join(",") || "none"}</dd>
        <dt>rAF active</dt>
        <dd data-testid="raf-active">{String(rafActive)}</dd>
      </dl>
    </main>
  );
}
