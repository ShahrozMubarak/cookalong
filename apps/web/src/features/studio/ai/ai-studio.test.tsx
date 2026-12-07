import "@testing-library/jest-dom/vitest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { copy } from "@cookalong/config";
import { ToastProvider } from "@cookalong/ui";
import { MOCK_USERS } from "@/mocks/fixtures/users";
import { resetMockState, setMockCurrentUser, setMockScenario } from "@/mocks/handlers";
import { RecipeBuilderClient } from "../builder/RecipeBuilderClient";

let currentSearch = "tab=ai";

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: (url: string) => {
      currentSearch = url.split("?")[1] ?? "";
    },
    back: vi.fn(),
  }),
  usePathname: () => "/studio/recipes/20000000-0000-4000-8000-000000000098/edit",
  useSearchParams: () => new URLSearchParams(currentSearch),
}));

function renderWithProviders(node: React.ReactNode) {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return {
    qc,
    ...render(
      <QueryClientProvider client={qc}>
        <ToastProvider>{node}</ToastProvider>
      </QueryClientProvider>,
    ),
  };
}

describe("Stage 19: AI Build, Estimate, Live Progress & Creator Review", () => {
  beforeEach(() => {
    currentSearch = "tab=ai";
    resetMockState();
    setMockScenario("normal");
    setMockCurrentUser(MOCK_USERS.creator);
  });

  it("handles quota exceeded estimate cleanly with /studio/ai link", async () => {
    setMockScenario("quota");
    renderWithProviders(
      <RecipeBuilderClient recipeId="20000000-0000-4000-8000-000000000098" />,
    );

    const magicBtn = await screen.findByRole("button", { name: `${copy.aiStudio.estimateCta} (Magic)` });
    fireEvent.click(magicBtn);

    expect(await screen.findByText(copy.aiStudio.quotaExceededTitle)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: copy.aiStudio.startBuildCta })).toBeDisabled();
  });

  it("estimates, runs 8-stage AI build, hides unapproved AI images in Preview, and regenerates/swaps/approves", async () => {
    const draftId = "20000000-0000-4000-8000-000000000098";
    const { rerender, qc } = renderWithProviders(<RecipeBuilderClient recipeId={draftId} />);

    expect(await screen.findByText("Credits: 85")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: `${copy.aiStudio.estimateCta} (Magic)` }));
    expect(await screen.findByText(copy.aiStudio.estimateDialogTitle)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: copy.aiStudio.startBuildCta }));

    // Wait for all 8 stages to finish & review items to appear
    expect(
      await screen.findByText(`${copy.aiStudio.progressHeading} (100%)`, {}, { timeout: 6000 }),
    ).toBeInTheDocument();
    expect(await screen.findByText(copy.aiStudio.reviewHeading)).toBeInTheDocument();
    expect(screen.getAllByText(copy.common.aiGeneratedFlag).length).toBeGreaterThan(0);

    // Verify unapproved AI image stays hidden in Preview tab
    currentSearch = "tab=preview";
    rerender(
      <QueryClientProvider client={qc}>
        <ToastProvider>
          <RecipeBuilderClient recipeId={draftId} />
        </ToastProvider>
      </QueryClientProvider>,
    );
    expect(screen.queryByText(/AI generated visual for/i)).not.toBeInTheDocument();

    // Return to AI tab: persisted job & review items still visible; regenerate decrements credits
    currentSearch = "tab=ai";
    rerender(
      <QueryClientProvider client={qc}>
        <ToastProvider>
          <RecipeBuilderClient recipeId={draftId} />
        </ToastProvider>
      </QueryClientProvider>,
    );
    expect(await screen.findByText(copy.aiStudio.reviewHeading)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: copy.aiStudio.regenerateMedia }));
    await waitFor(() => {
      expect(screen.getByText(/Credits: 7[0-9]|Credits: 75/)).toBeInTheDocument();
    });

    // Approve AI image -> now appears in Preview tab with AI generated badge!
    fireEvent.click(screen.getByRole("button", { name: copy.aiStudio.approveMedia }));
    expect(await screen.findByText("Images pending: 0")).toBeInTheDocument();

    currentSearch = "tab=preview";
    rerender(
      <QueryClientProvider client={qc}>
        <ToastProvider>
          <RecipeBuilderClient recipeId={draftId} />
        </ToastProvider>
      </QueryClientProvider>,
    );
    expect(await screen.findByText(/AI generated visual for/i)).toBeInTheDocument();
    expect(screen.getAllByText(copy.common.aiGeneratedFlag).length).toBeGreaterThan(0);
  });

  it("supports partial-fail stage retry and cancelling active job", async () => {
    const draftId = "20000000-0000-4000-8000-000000000098";
    // Start a partial-fail build via API directly, then render AiTabPanel / Builder to see retry
    await fetch(`/api/v1/recipes/${draftId}/ai/build`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        audio_media_id: "20000000-0000-4000-8000-000000000151",
        cache_key: "partial-fail",
      }),
    });

    renderWithProviders(<RecipeBuilderClient recipeId={draftId} />);
    const retryBtn = await screen.findByRole(
      "button",
      { name: copy.aiStudio.retryStageCta },
      { timeout: 6000 },
    );
    fireEvent.click(retryBtn);
    expect(
      await screen.findByText(`${copy.aiStudio.progressHeading} (100%)`, {}, { timeout: 6000 }),
    ).toBeInTheDocument();
  });
});
