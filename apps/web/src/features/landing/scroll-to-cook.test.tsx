import "@testing-library/jest-dom/vitest";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { copy } from "@cookalong/config";
import { useUiStore } from "@/stores/uiStore";
import { DishDissolveWebGL } from "./DishDissolveWebGL";
import { LandingScrollToCook, mapScrollProgressToCookStage } from "./LandingScrollToCook";

describe("UI Stage 14 — Pinned Scroll-to-Cook & Dissolve Shader", () => {
  beforeEach(() => {
    useUiStore.setState({ reducedMotionOverride: null });
  });

  afterEach(() => {
    cleanup();
  });

  it("maps continuous scroll progress 0..1 accurately across 5 cooking stages", () => {
    expect(mapScrollProgressToCookStage(0, 5)).toEqual({
      stageIndex: 0,
      nextStageIndex: 1,
      blend: 0,
    });
    expect(mapScrollProgressToCookStage(0.5, 5)).toEqual({
      stageIndex: 2,
      nextStageIndex: 3,
      blend: 0,
    });
    expect(mapScrollProgressToCookStage(1, 5)).toEqual({
      stageIndex: 4,
      nextStageIndex: 4,
      blend: 0,
    });
  });

  it("renders fallback crossfade cleanly when WebGL is forced off", () => {
    render(<DishDissolveWebGL stageIndex={1} nextStageIndex={2} blend={0.4} forceFallback />);

    const stage = screen.getByTestId("dish-dissolve-stage");
    expect(stage).toHaveAttribute("data-dissolve-mode", "fallback");
    expect(stage.querySelectorAll("img").length).toBeGreaterThanOrEqual(2);
  });

  it("updates active stage and transcript highlight when clicking stage ticks", () => {
    render(<LandingScrollToCook forceFallback />);

    const scene = screen.getByTestId("landing-scroll-to-cook");
    expect(scene).toHaveAttribute("data-active-stage", "0");

    const tick3 = screen.getByRole("button", { name: /Stage 3:/i });
    fireEvent.click(tick3);

    expect(scene).toHaveAttribute("data-active-stage", "2");
    expect(tick3).toHaveAttribute("aria-pressed", "true");
    expect(scene).toHaveAttribute(
      "data-playhead",
      "0.500",
    );
  });

  it("renders unpinned stacked steps in reduced-motion mode", () => {
    useUiStore.setState({ reducedMotionOverride: true });
    render(<LandingScrollToCook />);

    const scene = screen.getByTestId("landing-scroll-to-cook");
    expect(scene).toHaveAttribute("data-scroll-cook-mode", "reduced-motion");
    expect(scene.querySelectorAll("[data-cook-step]")).toHaveLength(
      copy.landing.scrollToCookSteps.length,
    );
  });
});
