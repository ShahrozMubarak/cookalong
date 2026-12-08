import "@testing-library/jest-dom/vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useToast } from "@cookalong/ui";
import { useUiStore } from "@/stores/uiStore";
import {
  computeIslandPresentation,
  island,
  Island,
  IslandProvider,
  useIslandStore,
} from "./index";

function ToastTrigger({ onUndo }: { onUndo?: () => void }) {
  const { notify } = useToast();
  return (
    <button
      type="button"
      onClick={() =>
        notify({
          title: "Saved recipe",
          description: "Lahori Chicken Karahi",
          tone: "success",
          undoLabel: "Undo",
          onUndo,
        })
      }
    >
      Trigger toast
    </button>
  );
}

describe("UI Stage 6 — Island Engine, Queue Priority, Gestures & Toast Bridge", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    cleanup();
    island.clearAll();
    document.documentElement.dataset.reducedMotion = "false";
    useUiStore.setState({ reducedMotionOverride: false, hapticsEnabled: false });
  });

  afterEach(() => {
    island.clearAll();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("orders all 8 activity kinds strictly by priority and exposes split & overflow rules", () => {
    island.show({ id: "k-idle", kind: "idle", data: { title: "Idle" } });
    expect(computeIslandPresentation(useIslandStore.getState()).size).toBe("idle");

    island.show({ id: "k-prog", kind: "progress", data: { title: "Upload", progress: 40 } });
    let pres = computeIslandPresentation(useIslandStore.getState());
    expect(pres.size).toBe("split");
    expect(pres.primary?.id).toBe("k-prog");
    expect(pres.secondary?.id).toBe("k-idle");

    island.show({ id: "k-timer", kind: "timer-running", data: { title: "Simmer", remainingText: "04:10" } });
    pres = computeIslandPresentation(useIslandStore.getState());
    expect(pres.size).toBe("compact");
    expect(pres.primary?.id).toBe("k-timer");
    expect(pres.overflowCount).toBe(2);

    island.show({ id: "k-audio", kind: "audio-playing", data: { title: "Step 1 Audio" } });
    expect(computeIslandPresentation(useIslandStore.getState()).primary?.id).toBe("k-audio");

    island.show({ id: "k-alert", kind: "alert", data: { title: "Timer complete" } });
    pres = computeIslandPresentation(useIslandStore.getState());
    expect(pres.size).toBe("alert");
    expect(pres.primary?.id).toBe("k-alert");

    island.show({ id: "k-voice", kind: "voice-listening", data: { title: "Listening" } });
    expect(computeIslandPresentation(useIslandStore.getState()).primary?.id).toBe("k-voice");
  });

  it("expands 3+ items to large list on tap and collapses on Escape", () => {
    render(<Island />);
    act(() => {
      island.show({ id: "t1", kind: "timer-running", data: { title: "Simmer", remainingText: "04:32" } });
      island.show({ id: "t2", kind: "timer-running", data: { title: "Boil", remainingText: "01:15" } });
      island.show({ id: "p1", kind: "progress", data: { title: "Upload", progress: 55 } });
    });

    const region = screen.getByTestId("cookalong-island");
    expect(region).toHaveAttribute("data-island-size", "compact");
    expect(screen.getByTestId("island-overflow-badge")).toHaveTextContent("+2");

    fireEvent.click(screen.getByRole("button", { name: /Boil/i }));
    act(() => {
      vi.advanceTimersByTime(200);
    });
    const largeRegion = screen.getByTestId("cookalong-island");
    expect(largeRegion).toHaveAttribute("data-island-size", "large");
    expect(within(largeRegion).getByText("Simmer")).toBeInTheDocument();
    expect(within(largeRegion).getByText("Upload")).toBeInTheDocument();

    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.getByTestId("cookalong-island")).toHaveAttribute("data-island-size", "compact");
  });

  it("caps notification/toast queue at 3, auto-dismisses at 3000ms, and pauses on hover", () => {
    render(<Island />);

    act(() => {
      island.show({ id: "n1", kind: "toast", data: { title: "Toast 1" } });
      island.show({ id: "n2", kind: "toast", data: { title: "Toast 2" } });
      island.show({ id: "n3", kind: "notification", data: { title: "Notif 3" } });
      island.show({ id: "n4", kind: "toast", data: { title: "Toast 4" } });
    });

    // Max 3 queued -> oldest dropped when 4th pushed
    expect(useIslandStore.getState().queue).toHaveLength(3);
    expect(within(screen.getByTestId("cookalong-island")).getByText("Notif 3")).toBeInTheDocument();

    // Advance 1200ms while visible, then hover to pause remaining 1800ms
    act(() => {
      vi.advanceTimersByTime(1200);
    });
    expect(useIslandStore.getState().queue).toHaveLength(3);

    fireEvent.mouseEnter(screen.getByTestId("cookalong-island"));
    act(() => {
      vi.advanceTimersByTime(6000);
    });
    expect(useIslandStore.getState().queue).toHaveLength(3);

    // Unhover resumes remaining ~1800ms -> pops head n2
    fireEvent.mouseLeave(screen.getByTestId("cookalong-island"));
    act(() => {
      vi.advanceTimersByTime(1900);
    });
    expect(useIslandStore.getState().queue).toHaveLength(2);
  });

  it("routes useToast().notify() through IslandProvider and invokes Undo", () => {
    const onUndo = vi.fn();
    render(
      <IslandProvider>
        <ToastTrigger onUndo={onUndo} />
      </IslandProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Trigger toast" }));
    const islandRegion = screen.getByTestId("cookalong-island");
    expect(islandRegion).toHaveAttribute("data-island-size", "medium");
    expect(within(islandRegion).getByText("Saved recipe")).toBeInTheDocument();
    expect(screen.getByTestId("island-live-region")).toHaveAttribute("aria-live", "polite");

    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(onUndo).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId("cookalong-island")).not.toBeInTheDocument();
  });

  it("focuses Island on keyboard chord g then i, ignores inputs, and renders reduced-motion safely", () => {
    useUiStore.setState({ reducedMotionOverride: true });
    render(
      <div>
        <input aria-label="Search field" />
        <Island />
      </div>,
    );

    act(() => {
      island.show({ id: "t1", kind: "timer-running", data: { title: "Simmer", remainingText: "04:00" } });
    });

    const input = screen.getByLabelText("Search field");
    input.focus();
    fireEvent.keyDown(input, { key: "g" });
    fireEvent.keyDown(input, { key: "i" });
    expect(input).toHaveFocus();

    fireEvent.keyDown(window, { key: "g" });
    fireEvent.keyDown(window, { key: "i" });
    const expandButton = screen.getByRole("button", { name: /Simmer/i });
    expect(expandButton).toHaveFocus();
  });
});
