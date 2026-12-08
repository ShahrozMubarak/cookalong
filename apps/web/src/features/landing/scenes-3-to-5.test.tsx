import "@testing-library/jest-dom/vitest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { island, useIslandStore } from "@/lib/island";
import { useUiStore } from "@/stores/uiStore";
import { LANDING_DEMO_ISLAND_ID, LandingScenes3To5 } from "./LandingScenes3To5";

describe("UI Stage 15 — Scenes 3 to 5 (Sizzle Chips, Ask Card, Live Island Demo)", () => {
  beforeEach(() => {
    island.clearAll();
    useUiStore.setState({ reducedMotionOverride: null });
    vi.stubGlobal("AudioContext", undefined);
  });

  afterEach(() => {
    cleanup();
    island.clearAll();
    vi.unstubAllGlobals();
  });

  it("gates Sizzle audio chips strictly behind user click and toggles cleanly", async () => {
    render(<LandingScenes3To5 />);

    const sizzleBtn = screen.getByRole("button", { name: "Sizzle" });
    const boilBtn = screen.getByRole("button", { name: "Simmer" });
    expect(sizzleBtn).toHaveAttribute("aria-pressed", "false");
    expect(boilBtn).toHaveAttribute("aria-pressed", "false");

    await act(async () => {
      fireEvent.click(sizzleBtn);
    });
    expect(sizzleBtn).toHaveAttribute("aria-pressed", "true");

    await act(async () => {
      fireEvent.click(sizzleBtn);
    });
    expect(sizzleBtn).toHaveAttribute("aria-pressed", "false");
  });

  it("renders Ask-on-any-step wide sage card with timeline questions and creator replies", () => {
    render(<LandingScenes3To5 />);

    const askSection = screen.getByTestId("landing-scene-ask");
    expect(askSection.querySelector('[data-landing-card="ask"]')).toBeInTheDocument();
    expect(screen.getByText(/My onions browned fast/i)).toBeInTheDocument();
    expect(screen.getAllByText("Chef Zainab").length).toBeGreaterThanOrEqual(2);
  });

  it("drives the real Island store in Scene 5 and cleans up completely on unmount", () => {
    const { unmount } = render(<LandingScenes3To5 />);

    const downloadStep = screen.getByRole("button", {
      name: /Downloads fill a quiet ring in the background/i,
    });
    fireEvent.click(downloadStep);

    const active = useIslandStore.getState().activities[LANDING_DEMO_ISLAND_ID];
    expect(active).toBeDefined();
    expect(active?.kind).toBe("progress");
    expect(active?.data.progress).toBe(68);

    // Switching to 'done' clears progress activity and pushes toast cleanly without collision
    const doneStep = screen.getByRole("button", { name: /Checks settle calmly when saved/i });
    fireEvent.click(doneStep);
    expect(useIslandStore.getState().activities[LANDING_DEMO_ISLAND_ID]).toBeUndefined();
    expect(
      useIslandStore.getState().queue.some((q) => q.activity.id === LANDING_DEMO_ISLAND_ID),
    ).toBe(true);

    // Unmount cleans up all demo Island state
    unmount();
    expect(useIslandStore.getState().activities[LANDING_DEMO_ISLAND_ID]).toBeUndefined();
    expect(useIslandStore.getState().queue).toHaveLength(0);
  });
});
