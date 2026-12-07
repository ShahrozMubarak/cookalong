import "@testing-library/jest-dom/vitest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { copy } from "@cookalong/config";
import { ToastProvider } from "@cookalong/ui";
import type { AudioElementLike } from "@/lib/audio";
import { MOCK_RECIPES } from "@/mocks/fixtures/recipes";
import { resetMockState } from "@/mocks/handlers";
import { useCookingStore } from "@/stores/cookingStore";
import { usePlayerStore } from "@/stores/playerStore";
import { CookingModeClient } from "./components/CookingModeClient";

const mockPush = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush, replace: vi.fn() }),
  usePathname: () => "/cook/20000000-0000-4000-8000-000000000001",
}));

class FakeCookingAudio implements AudioElementLike {
  src = "";
  currentTime = 0;
  duration = 4;
  playbackRate = 1;
  volume = 1;
  paused = true;
  preload = "none";
  canPlayType = () => "probably" as const;
  load = () => undefined;
  play = async () => {
    this.paused = false;
  };
  pause = () => {
    this.paused = true;
  };
  addEventListener = () => undefined;
  removeEventListener = () => undefined;
}

function renderCooking(slug = "lahori-chicken-karahi", step = 1) {
  const recipe = MOCK_RECIPES.find((r) => r.slug === slug)!;
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return {
    recipe,
    ...render(
      <QueryClientProvider client={qc}>
        <ToastProvider>
          <CookingModeClient
            recipe={recipe}
            initialStep={step}
            engineOptions={{
              createAudioElement: () => new FakeCookingAudio(),
              raf: () => 0,
              cancelRaf: () => undefined,
            }}
          />
        </ToastProvider>
      </QueryClientProvider>,
    ),
  };
}

describe("Stage 8: Cooking Mode Core UI", () => {
  beforeEach(() => {
    resetMockState();
    mockPush.mockReset();
    useCookingStore.getState().clearCookingSession();
    usePlayerStore.getState().closePlayer();
  });

  it("navigates steps, requests wake lock on play, and preserves timers across steps", async () => {
    const wakeRequest = vi.fn().mockResolvedValue({ released: false, release: vi.fn() });
    Object.defineProperty(navigator, "wakeLock", {
      value: { request: wakeRequest },
      configurable: true,
    });

    const { recipe } = renderCooking();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      `Step 1 / ${recipe.steps.length}`,
    );

    // First play requests wake lock
    fireEvent.click(screen.getByRole("button", { name: copy.cooking.play }));
    await waitFor(() => {
      expect(wakeRequest).toHaveBeenCalledWith("screen");
    });

    // Start step 1 timer
    fireEvent.click(screen.getByRole("button", { name: new RegExp(copy.cooking.startTimer, "i") }));
    expect(screen.getByTestId("active-timer-row")).toBeInTheDocument();

    // Advance to step 2 via Next -> timer survives step change
    fireEvent.click(screen.getByRole("button", { name: copy.cooking.nextStep }));
    await waitFor(() => {
      expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
        `Step 2 / ${recipe.steps.length}`,
      );
    });
    expect(screen.getByTestId("active-timer-row")).toBeInTheDocument();
  });

  it("supports keyboard shortcuts (?, S, Escape exit dialog) and completes single-step recipe", async () => {
    renderCooking("masala-chai-single-step");

    fireEvent.keyDown(window, { key: "?" });
    expect(screen.getByRole("dialog", { name: copy.cooking.shortcutsTitle })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));

    fireEvent.keyDown(window, { key: "t" });
    expect(screen.getByTestId("active-timer-row")).toBeInTheDocument();

    // Esc while timer is active triggers Exit confirm dialog
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.getByRole("dialog", { name: copy.cooking.exitDialogTitle })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: copy.cooking.keepCooking }));

    // Last step shows Finish cooking -> renders completion skeleton
    fireEvent.click(screen.getByRole("button", { name: copy.cooking.completeCook }));
    await waitFor(() => {
      expect(screen.getByRole("heading", { name: copy.cooking.completedTitle })).toBeInTheDocument();
    });
  });
});
