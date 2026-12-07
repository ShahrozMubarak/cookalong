import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { dbToGain, selectOrderedSources } from "./codec";
import { CookalongAudioEngine } from "./engine";
import { SfxBus } from "./sfxBus";
import { findActiveMedia, findActiveWord, findPreloadMedia, StepSyncTracker } from "./sync";
import type { AudioElementLike, AudioRecipeProgram } from "./types";

class FakeAudioElement implements AudioElementLike {
  src = "";
  currentTime = 0;
  duration = 5;
  playbackRate = 1;
  volume = 1;
  paused = true;
  preload = "none";
  loads = 0;
  plays = 0;
  private listeners = new Map<string, Set<() => void>>();

  canPlayType = (mime: string): "" | "maybe" | "probably" => {
    if (mime.includes("opus")) return "probably";
    if (mime.includes("mp4") || mime.includes("aac")) return "maybe";
    if (mime.includes("wav")) return "probably";
    return "";
  };

  load = () => {
    this.loads += 1;
  };

  play = async () => {
    this.plays += 1;
    this.paused = false;
  };

  pause = () => {
    this.paused = true;
  };

  addEventListener = (type: string, listener: () => void) => {
    const set = this.listeners.get(type) ?? new Set<() => void>();
    set.add(listener);
    this.listeners.set(type, set);
  };

  removeEventListener = (type: string, listener: () => void) => {
    this.listeners.get(type)?.delete(listener);
  };

  emit(type: "ended" | "waiting" | "playing" | "error") {
    for (const fn of this.listeners.get(type) ?? []) fn();
  }
}

function makeProgram(): AudioRecipeProgram {
  return {
    recipeId: "rec-1",
    title: "Karahi",
    steps: [
      {
        stepId: "s1",
        position: 1,
        title: "Step 1",
        durationMs: 5000,
        sources: [
          { url: "/audio/s1.aac", codec: "aac", mime: "audio/mp4" },
          { url: "/audio/s1.opus", codec: "opus", mime: "audio/webm; codecs=opus" },
        ],
        media: [
          { id: "m1", url: "/img/1.jpg", altText: "1", showAtMs: 0, approved: true },
          { id: "m2", url: "/img/2.jpg", altText: "2", showAtMs: 2000, approved: true },
          { id: "m3-unapproved", url: "/img/bad.jpg", altText: "bad", showAtMs: 3000, approved: false },
          { id: "m4", url: "/img/4.jpg", altText: "4", showAtMs: 4000, approved: true },
        ],
        cues: [
          { id: "c1", kind: "sound", text: "Sizzle", atMs: 1200, duckDb: -6, gainDb: 0 },
          { id: "c2", kind: "sound", text: "Pop", atMs: 3200, duckDb: -6, gainDb: 0 },
        ],
        words: [
          { w: "Heat", startMs: 0, endMs: 500 },
          { w: "oil", startMs: 500, endMs: 1200 },
          { w: "now", startMs: 1200, endMs: 2500 },
        ],
      },
      {
        stepId: "s2",
        position: 2,
        title: "Step 2",
        durationMs: 3000,
        sources: [{ url: "/audio/s2.opus", codec: "opus", mime: "audio/webm; codecs=opus" }],
        media: [{ id: "s2m1", url: "/img/s2-1.jpg", altText: "s2", showAtMs: 0, approved: true }],
        cues: [],
        words: [],
      },
    ],
  };
}

describe("Stage 7: Audio engine & media sync libraries", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("selects Opus over AAC, falls back on element error, and retries before emitting error", async () => {
    const created: FakeAudioElement[] = [];
    const errors: string[] = [];

    const engine = new CookalongAudioEngine({
      createAudioElement: () => {
        const el = new FakeAudioElement();
        created.push(el);
        return el;
      },
    });
    engine.on("error", (e) => errors.push(e.message));
    engine.load(makeProgram(), 0);

    const ordered = selectOrderedSources(makeProgram().steps[0]!.sources, (m) =>
      created[0]!.canPlayType(m),
    );
    expect(ordered[0]?.codec).toBe("opus");
    expect(created[0]?.src).toBe("/audio/s1.opus");

    // Primary opus fails -> falls back immediately to AAC
    created[0]!.emit("error");
    expect(created[0]?.src).toBe("/audio/s1.aac");
    expect(errors).toHaveLength(0);

    // Secondary fails -> schedules 1 retry, second error surfaces retryable error
    created[0]!.emit("error");
    vi.advanceTimersByTime(300);
    created[0]!.emit("error");
    expect(errors).toHaveLength(1);
    engine.destroy();
  });

  it("preloads standby element and performs gapless step swap on next()", async () => {
    const created: FakeAudioElement[] = [];
    const stepChanges: number[] = [];

    const engine = new CookalongAudioEngine({
      createAudioElement: () => {
        const el = new FakeAudioElement();
        created.push(el);
        return el;
      },
    });
    engine.on("stepchange", (e) => stepChanges.push(e.stepIndex));
    engine.load(makeProgram(), 0);

    expect(created).toHaveLength(2);
    expect(created[1]?.src).toBe("/audio/s2.opus");

    await engine.play();
    const moved = await engine.next();
    expect(moved).toBe(true);
    expect(stepChanges).toEqual([0, 1]);
    // Swapped standby element now plays step 2 cleanly
    expect(created[1]?.plays).toBe(1);
    engine.destroy();
  });

  it("runs zero rAF or timers while paused or after ended/destroy", async () => {
    const fakeEl = new FakeAudioElement();
    let rafSeq = 1;
    const activeRafs = new Map<number, () => void>();
    let updates = 0;

    const engine = new CookalongAudioEngine({
      createAudioElement: () => fakeEl,
      raf: (cb) => {
        const id = rafSeq++;
        activeRafs.set(id, cb);
        return id;
      },
      cancelRaf: (id) => {
        activeRafs.delete(id);
      },
    });
    engine.on("timeupdate", () => {
      updates += 1;
    });

    engine.load(makeProgram(), 0);
    expect(activeRafs.size).toBe(0);

    await engine.play();
    expect(activeRafs.size).toBe(1);
    expect(engine.getState().hasActiveRaf).toBe(true);

    // Tick once while playing
    const firstCb = [...activeRafs.values()][0]!;
    activeRafs.clear();
    fakeEl.currentTime = 1.0;
    firstCb();
    expect(updates).toBeGreaterThanOrEqual(2);
    expect(activeRafs.size).toBe(1);

    // Pause cancels all rAF work
    engine.pause();
    expect(activeRafs.size).toBe(0);
    expect(engine.getState().hasActiveRaf).toBe(false);

    const beforePausedAdvance = updates;
    vi.advanceTimersByTime(2000);
    expect(updates).toBe(beforePausedAdvance);
    engine.destroy();
  });

  it("binary-searches images/words, preloads 3s ahead, suppresses skipped cues on forward seek, and resets on backward seek", () => {
    const preloaded: string[] = [];
    const program = makeProgram();
    const step = program.steps[0]!;

    const tracker = new StepSyncTracker({
      media: step.media,
      cues: step.cues,
      words: step.words,
      durationMs: step.durationMs,
      preloadImage: (url) => preloaded.push(url),
    });

    const snap0 = tracker.evaluate(250);
    expect(snap0.activeMedia?.id).toBe("m1");
    expect(snap0.activeWord?.w).toBe("Heat");
    expect(preloaded).toContain("/img/2.jpg");

    // Forward seek past cue c1 (1200ms) -> cue c1 must NOT fire retroactively
    tracker.onSeek(2100);
    const snapSeekFwd = tracker.evaluate(2150);
    expect(snapSeekFwd.activeMedia?.id).toBe("m2");
    expect(snapSeekFwd.activeWord?.w).toBe("now");
    expect(snapSeekFwd.newlyFiredCues).toHaveLength(0);

    // Unapproved m3 (3000ms) is ignored in binary search
    expect(findActiveMedia(step.media.filter((m) => m.approved !== false), 3200, 5000).media?.id).toBe("m2");
    expect(findPreloadMedia(step.media.filter((m) => m.approved !== false), 2500)?.id).toBe("m4");
    expect(findActiveWord(step.words, 950).word?.w).toBe("oil");

    // Backward seek before c1 resets it so crossing 1200ms fires c1 again
    tracker.onSeek(800);
    const snapBack = tracker.evaluate(1250);
    expect(snapBack.newlyFiredCues.map((c) => c.id)).toEqual(["c1"]);
  });

  it("falls back evenly when step images have no timestamps and handles empty words", () => {
    const untimed = [
      { id: "a", url: "/a.jpg", altText: "a", showAtMs: 0, approved: true },
      { id: "b", url: "/b.jpg", altText: "b", showAtMs: 0, approved: true },
    ];
    expect(findActiveMedia(untimed, 500, 4000).media?.id).toBe("a");
    expect(findActiveMedia(untimed, 2500, 4000).media?.id).toBe("b");
    expect(findActiveWord([], 1000).word).toBeNull();
  });

  it("computes dB ducking gain math and restores base voice volume cleanly", () => {
    expect(dbToGain(0)).toBeCloseTo(1, 5);
    expect(dbToGain(-6)).toBeCloseTo(0.501187, 4);

    const bus = new SfxBus(() => ({
      state: "running",
      currentTime: 0,
      destination: {},
      resume: async () => undefined,
      createGain: () => ({ gain: { value: 1 }, connect: () => undefined }),
    }));
    bus.setBaseVoiceVolume(0.9);
    const release = bus.applyDuck(-6, 0);
    expect(bus.getVoiceLinearGain()).toBeCloseTo(0.9 * dbToGain(-6), 4);
    release();
    expect(bus.getVoiceLinearGain()).toBeCloseTo(0.9, 4);
    bus.destroy();
  });
});
