import "@testing-library/jest-dom/vitest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useUiStore } from "@/stores/uiStore";
import { TicketTear } from "@/components/delight";
import { LandingPageClient } from "./LandingPageClient";
import { LandingScenes6To9 } from "./LandingScenes6To9";

const mockPush = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush }),
}));

describe("UI Stage 16 — Scenes 6 to 9, TicketTear, and Footer", () => {
  beforeEach(() => {
    mockPush.mockReset();
    useUiStore.setState({ reducedMotionOverride: null });
    vi.stubGlobal("AudioContext", undefined);
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("scales ingredient quantities live with servings and enforces <= 3 cards across the full landing", () => {
    const { container } = render(<LandingPageClient />);

    expect(screen.getByTestId("landing-servings-value")).toHaveTextContent("4");
    expect(screen.getByText("250 g")).toBeInTheDocument();

    const slider = screen.getByTestId("landing-servings-slider");
    fireEvent.change(slider, { target: { value: "8" } });

    expect(screen.getByTestId("landing-servings-value")).toHaveTextContent("8");
    expect(screen.getByText("500 g")).toBeInTheDocument();

    const landingCards = container.querySelectorAll("[data-landing-card]");
    expect(landingCards.length).toBeLessThanOrEqual(3);
    expect(landingCards.length).toBe(2);
  });

  it("renders Studio blush card with flagged accent drop-off bar and Scene 8 family audio toggle", async () => {
    render(<LandingScenes6To9 />);

    const studioSection = screen.getByTestId("landing-scene-studio");
    expect(studioSection.querySelector('[data-landing-card="studio"]')).toBeInTheDocument();
    expect(studioSection.querySelectorAll('[data-flagged-bar="true"]').length).toBe(1);

    const familyPlayBtn = screen.getByTestId("family-play-cta");
    expect(familyPlayBtn).toHaveAttribute("aria-pressed", "false");

    await act(async () => {
      fireEvent.click(familyPlayBtn);
    });
    expect(familyPlayBtn).toHaveAttribute("aria-pressed", "true");

    await act(async () => {
      fireEvent.click(familyPlayBtn);
    });
    expect(familyPlayBtn).toHaveAttribute("aria-pressed", "false");
  });

  it("keeps Scene 9 waveform dormant until CTA hover or focus, then wakes it up", () => {
    render(<LandingScenes6To9 />);

    const finalWave = screen.getByTestId("final-cta-waveform");
    const ctaBtn = screen.getByTestId("final-cta-button");

    expect(finalWave).toHaveAttribute("data-voice-dormant", "true");
    fireEvent.mouseEnter(ctaBtn);
    expect(finalWave).toHaveAttribute("data-voice-dormant", "false");
    fireEvent.mouseLeave(ctaBtn);
    expect(finalWave).toHaveAttribute("data-voice-dormant", "true");
    fireEvent.focus(ctaBtn);
    expect(finalWave).toHaveAttribute("data-voice-dormant", "false");
  });

  it("renders TicketTear with intact/torn states, Start fallback, and reduced-motion final state", () => {
    const onTear = vi.fn();
    render(<TicketTear title="Dawat Ticket" onTear={onTear} />);

    const wrapper = screen.getByTestId("ticket-tear");
    expect(wrapper).toHaveAttribute("data-delight-state", "intact");

    fireEvent.click(screen.getByTestId("ticket-tear-start"));
    expect(onTear).toHaveBeenCalledTimes(1);
    expect(wrapper).toHaveAttribute("data-delight-state", "torn");

    cleanup();
    useUiStore.setState({ reducedMotionOverride: true });
    render(<TicketTear title="Dawat Ticket" />);
    expect(screen.getByTestId("ticket-tear")).toHaveAttribute("data-delight-state", "final");
  });
});
