import "@testing-library/jest-dom/vitest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { copy, ROUTES } from "@cookalong/config";
import { useUiStore } from "@/stores/uiStore";
import { getTargetBarCount, VoiceLineCanvas } from "./VoiceLineCanvas";
import { LandingPageClient } from "./LandingPageClient";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/",
}));

describe("UI Stage 12 — Hero 'The Voice Line'", () => {
  beforeEach(() => {
    useUiStore.setState({ reducedMotionOverride: null, themePreference: "light" });
    vi.stubGlobal("AudioContext", undefined);
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("computes bar counts properly (96 desktop, 48 mobile, adaptive halving)", () => {
    expect(getTargetBarCount(1440, false)).toBe(96);
    expect(getTargetBarCount(390, false)).toBe(48);
    expect(getTargetBarCount(1440, true)).toBe(48);
    expect(getTargetBarCount(390, true)).toBe(24);
  });

  it("renders native hero headline, CTAs, LightSwitchCord, and VoiceLineCanvas without pot imagery", () => {
    render(<LandingPageClient />);

    expect(screen.getByRole("heading", { level: 1, name: copy.landing.heroHeadline })).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: copy.landing.startListening })[0]).toHaveAttribute(
      "href",
      ROUTES.explore,
    );
    expect(screen.getByRole("link", { name: copy.landing.shareRecipe })).toHaveAttribute(
      "href",
      ROUTES.studio,
    );
    expect(screen.getByTestId("voice-line-canvas")).toBeInTheDocument();
    expect(screen.getByTestId("light-switch-cord")).toBeInTheDocument();
    expect(document.body.textContent?.toLowerCase()).not.toContain("talking pot");
  });

  it("toggles Hear a recipe audio button with graceful fallback when AudioContext is unavailable", async () => {
    render(<LandingPageClient />);

    const hearBtn = screen.getByTestId("landing-hear-recipe");
    expect(hearBtn).toHaveAttribute("aria-pressed", "false");

    await act(async () => {
      fireEvent.click(hearBtn);
    });
    expect(hearBtn).toHaveAttribute("aria-pressed", "true");
    expect(hearBtn).toHaveTextContent(copy.landing.stopSample);

    await act(async () => {
      fireEvent.click(hearBtn);
    });
    expect(hearBtn).toHaveAttribute("aria-pressed", "false");
  });

  it("renders static reduced-motion VoiceLineCanvas with accessible audio meter", () => {
    useUiStore.setState({ reducedMotionOverride: true });
    render(<VoiceLineCanvas audioActive audioLevel={0.62} />);

    const canvasWrap = screen.getByTestId("voice-line-canvas");
    expect(canvasWrap).toHaveAttribute("data-voice-mode", "reduced-motion");
    const meter = screen.getByRole("progressbar", { name: copy.landing.sampleAudioLevelLabel });
    expect(meter).toHaveAttribute("aria-valuenow", "62");
  });
});
