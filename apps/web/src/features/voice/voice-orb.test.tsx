import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { copy } from "@cookalong/config";
import { webGLManager } from "@/lib/motion";
import { useUiStore } from "@/stores/uiStore";
import { computeRmsLevel, createMicLevelController, VoiceOrb } from "./index";

describe("UI Stage 8 — Voice Orb, Mic Reactivity, Fallback & WebGLManager", () => {
  beforeEach(() => {
    cleanup();
    webGLManager.reset();
    useUiStore.setState({ reducedMotionOverride: false });
  });

  afterEach(() => {
    webGLManager.reset();
    vi.restoreAllMocks();
  });

  it("renders fallback mode when WebGL is unavailable and cycles all 5 states with privacy cue", () => {
    const onToggle = vi.fn();
    const { rerender } = render(
      <VoiceOrb state="idle" level={0} onToggle={onToggle} showPrivacyCue />,
    );

    const btn = screen.getByTestId("voice-orb-button");
    expect(btn).toHaveAttribute("data-orb-mode", "fallback");
    expect(btn).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByTestId("voice-orb-state")).toHaveTextContent(copy.voiceOrb.states.idle);
    expect(screen.getByText(copy.voiceOrb.privacyNotice)).toBeInTheDocument();

    fireEvent.click(btn);
    expect(onToggle).toHaveBeenCalledTimes(1);

    for (const st of ["listening", "thinking", "speaking", "error"] as const) {
      rerender(<VoiceOrb state={st} level={0.4} onToggle={onToggle} />);
      expect(screen.getByTestId("voice-orb-state")).toHaveTextContent(copy.voiceOrb.states[st]);
      expect(screen.getByTestId("voice-orb-button")).toHaveAttribute(
        "aria-pressed",
        st === "listening" ? "true" : "false",
      );
    }
  });

  it("renders static reduced-motion orb without scale animation", () => {
    useUiStore.setState({ reducedMotionOverride: true });
    render(<VoiceOrb state="listening" level={0.6} />);

    expect(screen.getByTestId("voice-orb-button")).toHaveAttribute("data-orb-mode", "reduced-motion");
  });

  it("computes RMS level from PCM bytes and stops media tracks on cleanup or denied permission", async () => {
    const silent = new Uint8Array(64).fill(128);
    expect(computeRmsLevel(silent)).toBe(0);

    const loud = new Uint8Array(64).map((_, idx) => (idx % 2 === 0 ? 192 : 64));
    expect(computeRmsLevel(loud)).toBeGreaterThan(0.2);

    const stopTrack = vi.fn();
    const getUserMedia = vi
      .fn()
      .mockRejectedValueOnce(new DOMException("Denied", "NotAllowedError"))
      .mockResolvedValueOnce({
        getTracks: () => [{ stop: stopTrack }],
      });

    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: { getUserMedia },
    });

    const ctrl = createMicLevelController();
    const onPermErr = vi.fn();
    const deniedOk = await ctrl.startMic(vi.fn(), onPermErr);
    expect(deniedOk).toBe(false);
    expect(onPermErr).toHaveBeenCalledWith("denied");

    const onLevel = vi.fn();
    const grantedOk = await ctrl.startMic(onLevel, onPermErr);
    expect(grantedOk).toBe(true);

    ctrl.stop();
    expect(stopTrack).toHaveBeenCalledTimes(1);
  });

  it("enforces a single active WebGL context in webGLManager", () => {
    const releaseA = vi.fn();
    const releaseB = vi.fn();
    webGLManager.acquire("orb-a", releaseA);
    expect(webGLManager.getActiveId()).toBe("orb-a");

    webGLManager.acquire("orb-b", releaseB);
    expect(releaseA).toHaveBeenCalledTimes(1);
    expect(webGLManager.getActiveId()).toBe("orb-b");
  });
});
