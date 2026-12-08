import "@testing-library/jest-dom/vitest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  DURATION,
  EASING,
  getStaggerDelay,
  resolveReducedMotion,
  runViewTransition,
  sharedElementStyle,
  SPRING,
  STAGGER_MAX_ITEMS,
  webGLManager,
} from "./index";

describe("UI Stage 3 — Motion Tokens, Reduced Motion, View Transitions & WebGLManager", () => {
  beforeEach(() => {
    webGLManager.reset();
  });

  it("matches Section 2.4 springs, durations, easing, and stagger cap at 8 items", () => {
    expect(EASING.out).toEqual([0.22, 1, 0.36, 1]);
    expect(EASING.inOut).toEqual([0.65, 0, 0.35, 1]);
    expect(DURATION).toEqual({ micro: 0.12, fast: 0.2, base: 0.36, slow: 0.6, scene: 0.9 });
    expect(SPRING.soft).toEqual({ type: "spring", stiffness: 170, damping: 22, mass: 1 });
    expect(SPRING.snappy).toEqual({ type: "spring", stiffness: 320, damping: 28, mass: 1 });
    expect(SPRING.island).toEqual({ type: "spring", stiffness: 380, damping: 30, mass: 0.9 });
    expect(SPRING.cord).toEqual({ type: "spring", stiffness: 240, damping: 14, mass: 1 });

    expect(STAGGER_MAX_ITEMS).toBe(8);
    expect(getStaggerDelay(0)).toBe(0);
    expect(getStaggerDelay(1)).toBeCloseTo(0.04);
    expect(getStaggerDelay(7)).toBeCloseTo(0.28);
    expect(getStaggerDelay(25)).toBeCloseTo(0.28);
  });

  it("prioritizes explicit override over OS reduced-motion setting", () => {
    expect(resolveReducedMotion(null, false)).toBe(false);
    expect(resolveReducedMotion(null, true)).toBe(true);
    expect(resolveReducedMotion(true, false)).toBe(true);
    expect(resolveReducedMotion(false, true)).toBe(false);
  });

  it("enforces at most one active WebGL context in webGLManager", () => {
    const releaseOrb = vi.fn();
    const releaseGlobe = vi.fn();

    webGLManager.acquire("voice-orb", releaseOrb);
    expect(webGLManager.getActiveId()).toBe("voice-orb");

    webGLManager.acquire("explore-globe", releaseGlobe);
    expect(releaseOrb).toHaveBeenCalledTimes(1);
    expect(webGLManager.getActiveId()).toBe("explore-globe");

    webGLManager.release("explore-globe");
    expect(webGLManager.getActiveId()).toBeNull();
  });

  it("executes View Transition fallback cleanly when unavailable or reduced-motion active", async () => {
    const fn = vi.fn();
    const res = runViewTransition(fn, { reducedMotion: true });
    await res.finished;
    expect(fn).toHaveBeenCalledTimes(1);
    expect(res.usedNative).toBe(false);

    expect(sharedElementStyle("recipe-cover-1", true)).toEqual({
      viewTransitionName: "recipe-cover-1",
    });
    expect(sharedElementStyle("recipe-cover-1", false)).toEqual({});
  });
});
