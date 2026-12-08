import "@testing-library/jest-dom/vitest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { copy } from "@cookalong/config";
import { ToastProvider } from "@cookalong/ui";
import { MOCK_USERS } from "@/mocks/fixtures/users";
import { resetMockState, setMockCurrentUser } from "@/mocks/handlers";
import { StudioOverviewClient } from "./StudioOverviewClient";
import { RecipeAnalyticsClient } from "./analytics/RecipeAnalyticsClient";
import { WaveformMarkerEditor } from "./media/WaveformMarkerEditor";
import { AiTabPanel } from "./ai/AiTabPanel";
import type { BuilderRecipe } from "./builder/types";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  usePathname: () => "/studio",
  useSearchParams: () => new URLSearchParams(""),
}));

function renderProviders(ui: React.ReactNode) {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={qc}>
      <ToastProvider>{ui}</ToastProvider>
    </QueryClientProvider>,
  );
}

describe("UI Stage 20 — Studio Overview, Waveform Markers, AI Split, & Step Heatmap", () => {
  beforeEach(() => {
    resetMockState();
    setMockCurrentUser(MOCK_USERS.creator);
  });

  afterEach(() => {
    cleanup();
  });

  it("renders hero views metric with sparkline on StudioOverviewClient", async () => {
    renderProviders(<StudioOverviewClient />);

    const hero = await screen.findByTestId("studio-hero-metric");
    expect(hero).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Channel views trend sparkline" })).toBeInTheDocument();
  });

  it("nudges image marker timestamps with ArrowLeft / ArrowRight keyboard controls", () => {
    renderProviders(
      <WaveformMarkerEditor
        peaks={[0.2, 0.6, 0.8, 0.5]}
        durationMs={10000}
        onUpdated={vi.fn()}
        mediaItems={[
          {
            id: "sm-1",
            media_id: "m-1",
            position: 0,
            show_at_ms: 2000,
            hide_at_ms: null,
            alt_text: "Pan oil shimmering",
            source: "creator",
            approved: true,
          },
        ]}
      />,
    );

    const slider = screen.getByRole("slider", { name: "Photo marker 1" });
    expect(slider).toHaveAttribute("aria-valuenow", "2000");

    fireEvent.keyDown(slider, { key: "ArrowRight" });
    expect(slider).toHaveAttribute("aria-valuenow", "2500");

    fireEvent.keyDown(slider, { key: "ArrowLeft" });
    expect(slider).toHaveAttribute("aria-valuenow", "2000");
  });

  it("renders single-row step heatmap on RecipeAnalyticsClient steps tab", async () => {
    renderProviders(<RecipeAnalyticsClient recipeId="20000000-0000-4000-8000-000000000001" />);

    const stepsTab = await screen.findByRole("tab", { name: copy.studioAnalytics.tabs.steps });
    fireEvent.mouseDown(stepsTab, { button: 0 });
    fireEvent.click(stepsTab);

    await waitFor(() => {
      expect(screen.getByTestId("analytics-step-heatmap")).toBeInTheDocument();
    });
  });

  it("renders waveform-splitting timeline in AiTabPanel without any pot imagery", async () => {
    const recipe = {
      id: "20000000-0000-4000-8000-000000000098",
      slug: "draft-karahi",
      title: "Draft Karahi",
      summary: "Test draft",
      status: "draft",
      visibility: "private",
      difficulty: "medium",
      servings: 4,
      active_min: 15,
      total_min: 30,
      version_no: 1,
      cuisine_id: null,
      cover_media_id: null,
      ingredients: [],
      steps: [],
      tags: [],
      diets: [],
      allergens: [],
    } as unknown as BuilderRecipe;

    renderProviders(
      <AiTabPanel recipe={recipe} onJumpToTab={vi.fn()} onRecipeRefresh={vi.fn()} />,
    );

    const magicBtn = await screen.findByRole("button", { name: `${copy.aiStudio.estimateCta} (Magic)` });
    fireEvent.click(magicBtn);
    const startBtn = await screen.findByRole("button", { name: copy.aiStudio.startBuildCta });
    fireEvent.click(startBtn);

    await waitFor(() => {
      expect(screen.getByTestId("ai-waveform-split")).toBeInTheDocument();
    });
  });
});
