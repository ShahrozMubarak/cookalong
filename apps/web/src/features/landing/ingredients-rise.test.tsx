import "@testing-library/jest-dom/vitest";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { copy } from "@cookalong/config";
import { useUiStore } from "@/stores/uiStore";
import {
  computeIngredientRiseState,
  getActiveIngredientIndex,
  LandingIngredientsRise,
} from "./LandingIngredientsRise";

describe("UI Stage 13 — Ingredients Rise & Scroll Engine", () => {
  beforeEach(() => {
    useUiStore.setState({ reducedMotionOverride: null });
  });

  afterEach(() => {
    cleanup();
  });

  it("computes reversible translateY/scale/opacity progress and active label index", () => {
    const start = computeIngredientRiseState(0, 0, 6);
    const mid = computeIngredientRiseState(0.5, 2, 6);
    const end = computeIngredientRiseState(1, 5, 6);

    expect(start.opacity).toBe(0);
    expect(start.translateY).toBe(60);
    expect(start.scale).toBeCloseTo(0.7, 2);

    expect(mid.opacity).toBeGreaterThan(0.5);
    expect(end.opacity).toBe(1);
    expect(end.translateY).toBe(0);
    expect(end.scale).toBe(1);

    expect(getActiveIngredientIndex(0, 6)).toBe(-1);
    expect(getActiveIngredientIndex(0.25, 6)).toBe(1);
    expect(getActiveIngredientIndex(1, 6)).toBe(5);
  });

  it("renders all 6 mapped ingredient cutouts and label pills cleanly", () => {
    render(<LandingIngredientsRise />);

    const grid = screen.getByTestId("landing-ingredients-grid");
    const items = grid.querySelectorAll("[data-ingredient-index]");
    expect(items).toHaveLength(6);

    for (const label of copy.landing.ingredientLabels) {
      expect(screen.getByText(label)).toBeInTheDocument();
    }
  });

  it("renders all ingredients immediately visible in reduced-motion mode", () => {
    useUiStore.setState({ reducedMotionOverride: true });
    render(<LandingIngredientsRise />);

    const section = screen.getByTestId("landing-ingredients-rise");
    expect(section).toHaveAttribute("data-rise-mode", "reduced-motion");
    const firstCard = section.querySelector('[data-ingredient-index="0"]');
    expect(firstCard).toHaveStyle({ opacity: "1" });
    expect(section.querySelector('[data-ingredient-pill="0"]')).toHaveAttribute(
      "data-active",
      "true",
    );
  });
});
