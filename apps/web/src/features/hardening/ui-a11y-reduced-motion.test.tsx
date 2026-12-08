import "@testing-library/jest-dom/vitest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { VoiceLineCanvas } from "@/features/landing/VoiceLineCanvas";
import { LandingIngredientsRise } from "@/features/landing/LandingIngredientsRise";
import { LandingScrollToCook } from "@/features/landing/LandingScrollToCook";
import { VoiceOrb } from "@/features/voice";
import {
  PolaroidDevelop,
  ReceiptPrint,
  SpiceJar,
  StickerPeel,
  TicketTear,
} from "@/components/delight";
import { LightSwitchCord } from "@/components/LightSwitchCord";
import { runViewTransition } from "@/lib/motion";
import { useUiStore } from "@/stores/uiStore";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
}));

describe("UI Stage 23 — Section 10 Reduced Motion & Accessibility Parity", () => {
  beforeEach(() => {
    useUiStore.setState({ reducedMotionOverride: true, themePreference: "light" });
  });

  afterEach(() => {
    cleanup();
    useUiStore.setState({ reducedMotionOverride: null });
  });

  it("renders reduced-motion paths for Hero bars + level meter, Ingredients rise, and Scroll-to-Cook stacked mode", () => {
    render(
      <>
        <VoiceLineCanvas audioActive audioLevel={0.62} />
        <LandingIngredientsRise />
        <LandingScrollToCook />
      </>,
    );

    expect(screen.getByTestId("voice-line-canvas")).toHaveAttribute(
      "data-voice-mode",
      "reduced-motion",
    );
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "62");
    expect(screen.getByTestId("landing-ingredients-rise")).toHaveAttribute(
      "data-rise-mode",
      "reduced-motion",
    );
    expect(screen.getByTestId("landing-scroll-to-cook")).toHaveAttribute(
      "data-scroll-cook-mode",
      "reduced-motion",
    );
  });

  it("renders static reduced-motion VoiceOrb, LightSwitchCord button, and instant ViewTransitions fallback", () => {
    const updated = vi.fn();
    render(
      <>
        <VoiceOrb state="listening" level={0.5} />
        <LightSwitchCord />
      </>,
    );

    expect(screen.getByTestId("voice-orb-button")).toHaveAttribute(
      "data-orb-mode",
      "reduced-motion",
    );
    const cordBtn = screen.getByTestId("light-switch-cord");
    expect(cordBtn).toHaveAttribute("aria-pressed", "false");

    const vt = runViewTransition(updated, { reducedMotion: true });
    expect(updated).toHaveBeenCalledTimes(1);
    expect(vt.usedNative).toBe(false);
  });

  it("renders final state immediately across Receipt, Polaroid, SpiceJar, Sticker, and TicketTear", () => {
    render(
      <>
        <ReceiptPrint
          listId="l-1"
          listTitle="Dinner prep"
          items={[{ id: "i-1", quantity: "2", name: "Tomatoes" }]}
        />
        <PolaroidDevelop src="data:image/svg+xml,<svg/>" alt="Karahi" caption="Karahi" />
        <SpiceJar totalCooks={10} playPinch />
        <StickerPeel id="m1" title="First Cook" subtitle="Unlocked" />
        <TicketTear title="Dawat" />
      </>,
    );

    expect(screen.getByTestId("receipt-print")).toHaveAttribute("data-delight-state", "final");
    expect(screen.getByTestId("polaroid-develop")).toHaveAttribute("data-delight-state", "final");
    expect(screen.getByTestId("spice-jar")).toHaveAttribute("data-delight-state", "final");
    expect(screen.getByTestId("sticker-peel-m1")).toHaveAttribute("data-delight-state", "final");
    expect(screen.getByTestId("ticket-tear")).toHaveAttribute("data-delight-state", "final");
  });
});
