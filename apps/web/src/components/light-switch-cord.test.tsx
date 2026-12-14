import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { THEME_STORAGE_KEY, useUiStore } from "@/stores/uiStore";
import { LightSwitchCord } from "./LightSwitchCord";

describe("UI Stage 5 — LightSwitchCord & Kitchen mode", () => {
  beforeEach(() => {
    cleanup();
    window.localStorage.clear();
    document.documentElement.dataset.theme = "light";
    document.documentElement.dataset.kitchenMode = "false";
    document.documentElement.dataset.reducedMotion = "false";
    useUiStore.setState({
      themePreference: "light",
      cordSoundEnabled: false,
      kitchenMode: false,
      reducedMotionOverride: false,
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    Reflect.deleteProperty(document, "startViewTransition");
  });

  it("reflects aria-pressed and toggles theme on click and Enter key", () => {
    render(<LightSwitchCord />);
    const button = screen.getByTestId("light-switch-cord");
    expect(button).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(button);
    expect(useUiStore.getState().themePreference).toBe("dark");
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(button).toHaveAttribute("aria-pressed", "true");

    fireEvent.keyDown(button, { key: "Enter" });
    fireEvent.click(button);
    expect(useUiStore.getState().themePreference).toBe("light");
    expect(document.documentElement.dataset.theme).toBe("light");
    expect(button).toHaveAttribute("aria-pressed", "false");
  });

  it("toggles when pulled past 28px and ignores pulls under 28px", () => {
    render(<LightSwitchCord />);
    const button = screen.getByTestId("light-switch-cord");

    // Partial pull (14px < 28px) should NOT toggle
    fireEvent(
      button,
      new MouseEvent("pointerdown", { bubbles: true, cancelable: true, button: 0, clientY: 0 }),
    );
    fireEvent(
      button,
      new MouseEvent("pointermove", { bubbles: true, cancelable: true, clientY: 14 }),
    );
    fireEvent(
      button,
      new MouseEvent("pointerup", { bubbles: true, cancelable: true, clientY: 14 }),
    );
    expect(useUiStore.getState().themePreference).toBe("light");

    // Full pull (32px >= 28px) SHOULD toggle
    fireEvent(
      button,
      new MouseEvent("pointerdown", { bubbles: true, cancelable: true, button: 0, clientY: 0 }),
    );
    fireEvent(
      button,
      new MouseEvent("pointermove", { bubbles: true, cancelable: true, clientY: 32 }),
    );
    fireEvent(
      button,
      new MouseEvent("pointerup", { bubbles: true, cancelable: true, clientY: 32 }),
    );
    expect(useUiStore.getState().themePreference).toBe("dark");
    expect(button).toHaveAttribute("aria-pressed", "true");
  });

  it("uses View Transitions API without an opaque overlay across 100 rapid toggles", () => {
    const startViewTransitionMock = vi.fn((cb: () => void) => {
      cb();
      return {
        ready: Promise.resolve(),
        finished: Promise.resolve(),
        skipTransition: vi.fn(),
      };
    });
    Object.defineProperty(document, "startViewTransition", {
      configurable: true,
      writable: true,
      value: startViewTransitionMock,
    });

    render(<LightSwitchCord />);
    const button = screen.getByTestId("light-switch-cord");

    for (let i = 0; i < 100; i += 1) {
      fireEvent.click(button);
    }

    expect(startViewTransitionMock).toHaveBeenCalledTimes(100);
    expect(screen.queryByTestId("ink-transition-overlay")).not.toBeInTheDocument();
    expect(useUiStore.getState().themePreference).toBe("light");
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe("light");
  });

  it("skips View Transitions animation under reduced motion", () => {
    const startViewTransitionMock = vi.fn((cb: () => void) => {
      cb();
      return {
        ready: Promise.resolve(),
        finished: Promise.resolve(),
        skipTransition: vi.fn(),
      };
    });
    Object.defineProperty(document, "startViewTransition", {
      configurable: true,
      writable: true,
      value: startViewTransitionMock,
    });

    useUiStore.setState({ reducedMotionOverride: true });

    render(<LightSwitchCord />);
    fireEvent.click(screen.getByTestId("light-switch-cord"));

    expect(startViewTransitionMock).not.toHaveBeenCalled();
    expect(screen.queryByTestId("ink-transition-overlay")).not.toBeInTheDocument();
    expect(useUiStore.getState().themePreference).toBe("dark");
  });

  it("toggles per-session Kitchen mode without mutating persisted themePreference", () => {
    useUiStore.getState().setThemePreference("light");
    useUiStore.getState().setKitchenMode(true);
    expect(useUiStore.getState().kitchenMode).toBe(true);
    expect(useUiStore.getState().themePreference).toBe("light");

    useUiStore.getState().setKitchenMode(false);
    expect(useUiStore.getState().kitchenMode).toBe(false);
    expect(useUiStore.getState().themePreference).toBe("light");
  });
});
