import "@testing-library/jest-dom/vitest";
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createTimer } from "@/lib/cooking/timers";
import { useCookingStore } from "@/stores/cookingStore";
import { useOfflineStore } from "@/stores/offlineStore";
import { usePlayerStore } from "@/stores/playerStore";
import { useUiStore } from "@/stores/uiStore";
import { useUploadStore } from "@/stores/uploadStore";
import {
  closeTimerPiP,
  isDocumentPiPSupported,
  isTimerPiPOpen,
  openTimerPiP,
} from "./pipTimer";
import { island, Island, IslandActivitySync } from "./index";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

describe("UI Stage 7 — Island Live Activities Sync & Document PiP", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    cleanup();
    island.clearAll();
    closeTimerPiP();
    window.localStorage.clear();
    useCookingStore.getState().clearCookingSession();
    usePlayerStore.getState().closePlayer();
    useUploadStore.getState().reset();
    useOfflineStore.setState({ online: true, downloads: {} });
    useUiStore.setState({ reducedMotionOverride: false, hapticsEnabled: false });
  });

  afterEach(() => {
    closeTimerPiP();
    island.clearAll();
    vi.useRealTimers();
    vi.restoreAllMocks();
    Reflect.deleteProperty(window, "documentPictureInPicture");
  });

  it("syncs cooking timers -> split with audio -> alert on finish, and shows bg warning once", () => {
    render(
      <>
        <IslandActivitySync />
        <Island />
      </>,
    );

    const timer = createTimer("t1", "Simmer", 2, Date.now());
    act(() => {
      useCookingStore.getState().upsertTimer(timer);
    });

    // Background warning toast emitted once alongside timer
    expect(window.localStorage.getItem("cookalong.timer_bg_notice.v1")).toBe("1");
    expect(screen.getByTestId("cookalong-island")).toHaveAttribute("data-island-size", "split");

    // Advance past 3s toast auto-dismiss -> timer remains active in compact
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    // Wait until timer hits 0 at t=2000 -> promotes to alert (priority 70)
    act(() => {
      vi.advanceTimersByTime(1500);
    });
    expect(screen.getByTestId("cookalong-island")).toHaveAttribute("data-island-size", "alert");
    expect(screen.getByTestId("island-live-region")).toHaveAttribute("aria-live", "assertive");

    // Advance past remaining 500ms of 3s bg-notice toast before checking clean 2-item split
    act(() => {
      vi.advanceTimersByTime(600);
    });

    // Add second timer while audio plays cleanly without re-emitting bg warning
    act(() => {
      useCookingStore.getState().removeTimer("t1");
      useCookingStore.getState().upsertTimer(createTimer("t2", "Reduce", 30, Date.now()));
      usePlayerStore.getState().loadRecipe({
        recipeId: "r1",
        recipeSlug: "karahi",
        recipeTitle: "Karahi",
        stepIndex: 1,
        totalSteps: 4,
      });
      usePlayerStore.getState().setPlaying(true);
    });

    expect(screen.getByTestId("cookalong-island")).toHaveAttribute("data-island-size", "split");
  });

  it("syncs uploads and offline downloads into progress rings and completion toasts", () => {
    render(
      <>
        <IslandActivitySync />
        <Island />
      </>,
    );

    act(() => {
      useUploadStore
        .getState()
        .enqueue({ id: "u1", fileName: "step-1.webm", kind: "audio", stepId: null });
      useUploadStore.getState().setStatus("u1", "uploading", { progressPct: 45 });
    });

    const region = screen.getByTestId("cookalong-island");
    expect(region).toHaveAttribute("data-island-kind", "progress");
    expect(region).toHaveTextContent("45%");

    act(() => {
      useUploadStore.getState().setStatus("u1", "done", { progressPct: 100 });
      useOfflineStore.getState().upsertDownload({
        recipeId: "rec-1",
        title: "Chana Masala",
        tier: "standard",
        bytes: 1200,
        progress: 65,
        status: "downloading",
      });
    });

    expect(screen.getByTestId("cookalong-island")).toHaveAttribute("data-island-kind", "progress");
    expect(screen.getByTestId("cookalong-island")).toHaveTextContent("65%");

    act(() => {
      useOfflineStore.getState().upsertDownload({
        recipeId: "rec-1",
        title: "Chana Masala",
        tier: "standard",
        bytes: 1200,
        progress: 100,
        status: "ready",
      });
    });

    expect(screen.getByTestId("cookalong-island")).toHaveAttribute("data-island-kind", "toast");
    expect(screen.getByTestId("cookalong-island")).toHaveTextContent("Saved for offline");
  });

  it("feature-detects Document Picture-in-Picture safely", async () => {
    expect(isDocumentPiPSupported()).toBe(false);
    const unavailableResult = await openTimerPiP(() => ({
      label: "Simmer",
      remainingText: "01:00",
      done: false,
    }));
    expect(unavailableResult).toBe(false);

    const mockDoc = document.implementation.createHTMLDocument("PiP");
    let isClosed = false;
    const mockPipWindow = {
      document: mockDoc,
      get closed() {
        return isClosed;
      },
      close: vi.fn(() => {
        isClosed = true;
      }),
      addEventListener: vi.fn(),
    } as unknown as Window;

    Object.defineProperty(window, "documentPictureInPicture", {
      configurable: true,
      value: {
        requestWindow: vi.fn(async () => mockPipWindow),
      },
    });

    expect(isDocumentPiPSupported()).toBe(true);
    const opened = await openTimerPiP(() => ({
      label: "Simmer",
      remainingText: "00:45",
      done: false,
    }));
    expect(opened).toBe(true);
    expect(isTimerPiPOpen()).toBe(true);
    expect(mockDoc.body.textContent).toContain("Simmer");
    expect(mockDoc.body.textContent).toContain("00:45");

    closeTimerPiP();
    expect(isTimerPiPOpen()).toBe(false);
  });
});
