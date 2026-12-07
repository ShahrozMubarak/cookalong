import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SfxBus } from "@/lib/audio";
import {
  CookingSessionSyncClient,
  CookingVoiceController,
  computeRemainingMs,
  createMemoryOutboxStorage,
  createTimer,
  fireTimerCompletionAlert,
  formatTimerMs,
  isVoiceSupported,
  parseVoiceCommand,
  pauseTimer,
  resumeTimer,
  type SpeechRecognitionLike,
  WakeLockController,
} from "./index";

describe("Stage 8: Timers, Wake Lock & Cooking Session Sync", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("computes remaining timer from endsAt epoch without drift across backgrounding", () => {
    const start = 1_700_000_000_000;
    const t = createTimer("t1", "Simmer", 180, start);
    expect(formatTimerMs(computeRemainingMs(t, start + 65_000))).toBe("01:55");

    // Pause at +80s (100s left), jump wall clock forward 10 minutes, resume -> still 100s left
    const paused = pauseTimer(t, start + 80_000);
    expect(paused.pausedRemainingMs).toBe(100_000);
    const resumed = resumeTimer(paused, start + 680_000);
    expect(computeRemainingMs(resumed, start + 680_000)).toBe(100_000);
    expect(computeRemainingMs(resumed, start + 790_000)).toBe(0);
  });

  it("fires chime and vibrate alerts on timer completion", () => {
    const playChime = vi.fn().mockReturnValue(true);
    const vibrateMock = vi.fn().mockReturnValue(true);
    Object.defineProperty(navigator, "vibrate", { value: vibrateMock, configurable: true });

    fireTimerCompletionAlert("Simmer", {
      sfxBus: { playChime } as unknown as SfxBus,
      chimeVolume: 0.7,
      hapticsEnabled: true,
    });

    expect(playChime).toHaveBeenCalledWith(0.7);
    expect(vibrateMock).toHaveBeenCalled();
  });

  it("requests screen wake lock and re-requests after visibilitychange", async () => {
    const releaseMock = vi.fn().mockResolvedValue(undefined);
    const requestMock = vi.fn().mockResolvedValue({ released: false, release: releaseMock });
    const controller = new WakeLockController({ wakeLock: { request: requestMock } });

    const ok = await controller.request();
    expect(ok).toBe(true);
    expect(controller.isActive()).toBe(true);
    expect(requestMock).toHaveBeenCalledWith("screen");

    // Simulate OS releasing wake lock when tab backgrounded, then returning visible
    const stopVis = controller.attachVisibilityRestore();
    Object.defineProperty(document, "visibilityState", { value: "visible", configurable: true });
    // First release locally to mimic OS eviction while still wanting lock
    requestMock.mockClear();
    // Manually test visibility restore only runs when wanted=true and sentinel released
    const secondSentinel = { released: true, release: releaseMock };
    requestMock.mockResolvedValueOnce(secondSentinel);
    await controller.request();
    const activeSentinel = { released: false, release: releaseMock };
    requestMock.mockResolvedValueOnce(activeSentinel);
    document.dispatchEvent(new Event("visibilitychange"));
    await vi.waitFor(() => {
      expect(requestMock.mock.calls.length).toBeGreaterThanOrEqual(2);
    });

    stopVis();
    await controller.release();
    expect(releaseMock).toHaveBeenCalled();
  });

  it("debounces session updates, queues in outbox offline, and replays in order with Idempotency-Key", async () => {
    const storage = createMemoryOutboxStorage();
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValue(new Response(JSON.stringify({ ok: true }), { status: 200 }));

    const statuses: string[] = [];
    const client = new CookingSessionSyncClient({
      storage,
      debounceMs: 500,
      fetchImpl: fetchMock as unknown as typeof fetch,
      onStatusChange: (s) => statuses.push(s),
    });

    client.queueUpdate("sess-1", { current_step: 2 });
    client.queueUpdate("sess-1", { current_step: 3 });

    // Only one debounced flush executes, fails offline -> stays in outbox
    await vi.advanceTimersByTimeAsync(600);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect((await storage.list()).length).toBe(1);
    expect(client.getStatus()).toBe("offline");

    // Reconnect replay flushes outbox with Idempotency-Key
    const replayed = await client.flushOutbox();
    expect(replayed).toBe(true);
    expect(client.getStatus()).toBe("synced");
    expect((await storage.list()).length).toBe(0);
    const headers = fetchMock.mock.calls[1]?.[1]?.headers as Record<string, string>;
    expect(headers["Idempotency-Key"]).toBeTruthy();

    client.destroy();
  });

  it("parses supported voice commands, feature-detects Web Speech API, and pauses while audio plays", () => {
    expect(isVoiceSupported({} as Window)).toBe(false);
    expect(
      isVoiceSupported({ webkitSpeechRecognition: function () {} } as unknown as Window),
    ).toBe(true);

    expect(parseVoiceCommand("next step please")).toBe("next");
    expect(parseVoiceCommand("go back")).toBe("back");
    expect(parseVoiceCommand("repeat")).toBe("repeat");
    expect(parseVoiceCommand("pause")).toBe("pause");
    expect(parseVoiceCommand("play")).toBe("play");
    expect(parseVoiceCommand("faster")).toBe("faster");
    expect(parseVoiceCommand("slow down")).toBe("slower");
    expect(parseVoiceCommand("start timer")).toBe("timer");
    expect(parseVoiceCommand("random chatter")).toBeNull();

    let starts = 0;
    let stops = 0;
    const rec: SpeechRecognitionLike = {
      continuous: true,
      interimResults: false,
      lang: "en-US",
      onresult: null,
      onerror: null,
      onend: null,
      start: () => {
        starts += 1;
      },
      stop: () => {
        stops += 1;
      },
    };
    const commands: string[] = [];
    const statuses: string[] = [];
    const ctrl = new CookingVoiceController({
      factory: () => rec,
      onCommand: (cmd) => commands.push(cmd),
      onStatus: (s) => statuses.push(s),
    });

    ctrl.setEnabled(true);
    expect(starts).toBe(1);
    expect(statuses.at(-1)).toBe("listening");

    // Simulate audio playback starting -> recognition pauses and ignores utterance
    ctrl.setAudioPlaying(true);
    expect(stops).toBe(1);
    expect(statuses.at(-1)).toBe("paused_for_audio");
    rec.onresult?.({
      results: [{ isFinal: true, 0: { transcript: "next" } }],
    });
    expect(commands).toEqual([]);

    // Audio pauses between clips -> recognition resumes and dispatches utterance
    ctrl.setAudioPlaying(false);
    expect(starts).toBe(2);
    expect(statuses.at(-1)).toBe("listening");
    rec.onresult?.({
      results: [{ isFinal: true, 0: { transcript: "start timer" } }],
    });
    expect(commands).toEqual(["timer"]);

    ctrl.destroy();
  });
});
