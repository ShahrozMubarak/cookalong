import "@testing-library/jest-dom/vitest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { copy } from "@cookalong/config";
import { ToastProvider } from "@cookalong/ui";
import type { AudioElementLike } from "@/lib/audio";
import type { SpeechRecognitionLike } from "@/lib/cooking";
import { MOCK_RECIPES } from "@/mocks/fixtures/recipes";
import { resetMockState } from "@/mocks/handlers";
import { useCookingStore } from "@/stores/cookingStore";
import { usePlayerStore } from "@/stores/playerStore";
import { useUiStore } from "@/stores/uiStore";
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
  listeners = new Map<string, Set<() => void>>();
  canPlayType = () => "probably" as const;
  load = () => undefined;
  play = async () => {
    this.paused = false;
  };
  pause = () => {
    this.paused = true;
  };
  addEventListener = (ev: string, fn: () => void) => {
    if (!this.listeners.has(ev)) this.listeners.set(ev, new Set());
    this.listeners.get(ev)!.add(fn);
  };
  removeEventListener = (ev: string, fn: () => void) => {
    this.listeners.get(ev)?.delete(fn);
  };
  emit(ev: string) {
    for (const fn of this.listeners.get(ev) ?? []) fn();
  }
}

function renderCooking(
  slug = "lahori-chicken-karahi",
  step = 1,
  options?: {
    voiceRecognitionFactory?: () => SpeechRecognitionLike | null;
    audioHolder?: FakeCookingAudio[];
  },
) {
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
            voiceRecognitionFactory={options?.voiceRecognitionFactory}
            engineOptions={{
              createAudioElement: () => {
                const el = new FakeCookingAudio();
                options?.audioHolder?.push(el);
                return el;
              },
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

    // Last step shows Finish cooking -> renders full completion view
    fireEvent.click(screen.getByRole("button", { name: copy.cooking.completeCook }));
    await waitFor(() => {
      expect(screen.getByRole("heading", { name: copy.cooking.completedTitle })).toBeInTheDocument();
    });
  });

  it("handles Stage 9 extras: Ingredients sheet, Rescue tips, Step Q&A, Text size, and hides unsupported voice control", async () => {
    useUiStore.getState().setTextSize("normal");
    renderCooking();

    // Ingredients sheet scales & checks off ingredient
    fireEvent.click(screen.getByRole("button", { name: copy.cooking.ingredientsButton }));
    const ingDialog = await screen.findByRole("dialog", { name: copy.cooking.ingredientsTitle });
    expect(ingDialog).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Increase cooking servings" }));
    expect(screen.getByTestId("cooking-servings-value")).toHaveTextContent("5");
    fireEvent.click(screen.getByRole("button", { name: "Close" }));

    // Rescue sheet renders 10 problems, triggers POST /rescue, and displays safety notice + tips
    fireEvent.click(screen.getByRole("button", { name: copy.cooking.ohNoButton }));
    await screen.findByRole("dialog", { name: copy.cooking.rescueTitle });
    fireEvent.click(screen.getByRole("button", { name: "Undercooked" }));
    await waitFor(() => {
      expect(screen.getByTestId("rescue-tips-panel")).toBeInTheDocument();
    });
    expect(screen.getByText(copy.cooking.rescueSafetyWarning)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));

    // Step Q&A sheet shows FAQ & lets user submit a question
    fireEvent.click(screen.getByRole("button", { name: copy.cooking.askButton }));
    await screen.findByRole("dialog", { name: new RegExp(copy.cooking.askTitle, "i") });
    const textarea = screen.getByPlaceholderText(copy.cooking.askPlaceholder);
    fireEvent.change(textarea, { target: { value: "Can I use ghee instead of oil?" } });
    fireEvent.click(screen.getByRole("button", { name: copy.cooking.askSubmit }));
    await waitFor(() => {
      expect(screen.getByText("Can I use ghee instead of oil?")).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole("button", { name: "Close" }));

    // Options sheet hides voice control when SpeechRecognition unsupported & applies XL text size
    fireEvent.click(screen.getByRole("button", { name: copy.cooking.moreButton }));
    await screen.findByRole("dialog", { name: copy.cooking.moreTitle });
    expect(
      screen.queryByRole("switch", { name: copy.cooking.voiceControlLabel }),
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "XL" }));
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(document.querySelector('[data-text-size="xl"]')).toBeInTheDocument();
  });

  it("never auto-advances past a timed step, enables voice control when supported, and posts rating on completion", async () => {
    const audioHolder: FakeCookingAudio[] = [];
    const fakeRec: SpeechRecognitionLike = {
      continuous: true,
      interimResults: false,
      lang: "en-US",
      onresult: null,
      onerror: null,
      onend: null,
      start: vi.fn(),
      stop: vi.fn(),
    };
    const { recipe } = renderCooking("lahori-chicken-karahi", 1, {
      audioHolder,
      voiceRecognitionFactory: () => fakeRec,
    });

    // Step 1 on lahori-chicken-karahi has a sound cue & timer_seconds
    const cueBtn = screen.queryByRole("button", { name: new RegExp(copy.cooking.playSoundCue, "i") });
    if (cueBtn) fireEvent.click(cueBtn);

    // Trigger clip ended on timed step 1 -> must NOT auto-advance; shows hint instead
    audioHolder[0]?.emit("ended");
    await waitFor(() => {
      expect(screen.getByText(copy.cooking.autoAdvanceTimedHint)).toBeInTheDocument();
    });
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      `Step 1 / ${recipe.steps.length}`,
    );

    // Voice switch IS shown when SpeechRecognition factory provided
    fireEvent.click(screen.getByRole("button", { name: copy.cooking.moreButton }));
    const voiceSwitch = await screen.findByRole("switch", { name: copy.cooking.voiceControlLabel });
    fireEvent.click(voiceSwitch);
    expect(fakeRec.start).toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));

    // Jump to last step and submit completion rating + note
    fireEvent.click(screen.getByRole("button", { name: copy.cooking.stepsList }));
    fireEvent.click(screen.getByRole("button", { name: new RegExp(`Step ${recipe.steps.length}:`, "i") }));
    fireEvent.click(screen.getByRole("button", { name: copy.cooking.completeCook }));

    await screen.findByRole("heading", { name: copy.cooking.completedTitle });
    fireEvent.change(screen.getByPlaceholderText(copy.cooking.notePlaceholder), {
      target: { value: "Spot-on karahi flavor" },
    });
    fireEvent.click(screen.getByRole("button", { name: copy.cooking.submitCookPost }));
    await waitFor(() => {
      expect(screen.getByText("Shared")).toBeInTheDocument();
    });
    expect(screen.getByRole("heading", { name: copy.cooking.pairsWellHeading })).toBeInTheDocument();
  });
});
