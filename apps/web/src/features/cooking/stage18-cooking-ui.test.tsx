import "@testing-library/jest-dom/vitest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { copy } from "@cookalong/config";
import { ToastProvider } from "@cookalong/ui";
import { island, useIslandStore } from "@/lib/island";
import { MOCK_RECIPES } from "@/mocks/fixtures/recipes";
import { resetMockState } from "@/mocks/handlers";
import { useCookingStore } from "@/stores/cookingStore";
import { usePlayerStore } from "@/stores/playerStore";
import { useUiStore } from "@/stores/uiStore";
import { CookingModeClient, snapToStepTick } from "./components/CookingModeClient";
import { CookingCompletionView } from "./components/CookingCompletionView";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/cook/20000000-0000-4000-8000-000000000001",
}));

function renderCooking(reducedMotion = false) {
  useUiStore.setState({ reducedMotionOverride: reducedMotion ? true : false, kitchenMode: false });
  const recipe = MOCK_RECIPES[0]!;
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return {
    recipe,
    ...render(
      <QueryClientProvider client={qc}>
        <ToastProvider>
          <CookingModeClient recipe={recipe} />
        </ToastProvider>
      </QueryClientProvider>,
    ),
  };
}

describe("UI Stage 18 — Cooking Mode UI, Scrubber Ticks, Kitchen Mode & Completion", () => {
  beforeEach(() => {
    resetMockState();
    island.clearAll();
    useCookingStore.getState().clearCookingSession();
    usePlayerStore.getState().closePlayer();
    useUiStore.setState({ reducedMotionOverride: null, kitchenMode: false });
  });

  it("snaps scrubber near step boundary ticks within threshold and ignores distant positions", () => {
    const boundaries = [0, 3000, 7000, 10000];
    const nearHit = snapToStepTick(2890, 10000, boundaries);
    expect(nearHit).toEqual({ snappedMs: 3000, snappedTickIndex: 1 });

    const farMiss = snapToStepTick(5200, 10000, boundaries);
    expect(farMiss).toEqual({ snappedMs: 5200, snappedTickIndex: null });
  });

  it("applies liquid wipe class on photo stage in normal motion and omits it under reduced motion", () => {
    const { unmount } = renderCooking(false);
    const stage = screen.getByTestId("cooking-photo-stage");
    expect(stage.className).toContain("liquid-wipe-in");
    expect(stage.className).toContain("cover-edge-fade");

    // Toggle whole-recipe progress to show step ticks on waveform scrubber
    fireEvent.click(screen.getByRole("button", { name: copy.cooking.toggleRecipeProgress }));
    expect(screen.getAllByTestId("scrubber-step-tick").length).toBeGreaterThan(0);
    unmount();

    renderCooking(true);
    expect(screen.getByTestId("cooking-photo-stage").className).not.toContain("liquid-wipe-in");
  });

  it("activates transient kitchen mode without altering persisted themePreference", () => {
    useUiStore.getState().setThemePreference("light");
    const { container } = renderCooking(false);

    expect(container.querySelector('[data-kitchen-active="false"]')).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: copy.cooking.moreButton }));
    const kitchenSwitch = screen.getByRole("switch", { name: copy.theme.kitchenModeLabel });
    fireEvent.click(kitchenSwitch);

    expect(container.querySelector('[data-kitchen-active="true"]')).toBeInTheDocument();
    expect(useUiStore.getState().themePreference).toBe("light");
  });

  it("triggers Island completion toast and SpiceJar on CookingCompletionView", async () => {
    const recipe = MOCK_RECIPES[0]!;
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <ToastProvider>
          <CookingCompletionView recipe={recipe} onCookAgain={vi.fn()} />
        </ToastProvider>
      </QueryClientProvider>,
    );

    await waitFor(() => {
      const queue = useIslandStore.getState().queue;
      expect(queue.some((item) => item.activity.id === `cook-complete-${recipe.id}`)).toBe(true);
    });
    expect(screen.getByTestId("spice-jar")).toBeInTheDocument();
  });
});
