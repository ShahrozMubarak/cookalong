import "@testing-library/jest-dom/vitest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { copy } from "@cookalong/config";
import { ToastProvider } from "@cookalong/ui";
import { MOCK_USERS } from "@/mocks/fixtures/users";
import { resetMockState, setMockCurrentUser } from "@/mocks/handlers";
import { RecipeAnalyticsClient } from "./RecipeAnalyticsClient";
import { StudioAiUsageClient } from "./StudioAiUsageClient";
import { StudioInboxClient } from "./StudioInboxClient";
import { StudioInsightsClient } from "./StudioInsightsClient";

let currentSearch = "";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  usePathname: () => "/studio/recipes/20000000-0000-4000-8000-000000000001/analytics",
  useSearchParams: () => new URLSearchParams(currentSearch),
}));

function renderWithProviders(node: React.ReactNode) {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={qc}>
      <ToastProvider>{node}</ToastProvider>
    </QueryClientProvider>,
  );
}

describe("Stage 20: Studio Analytics, Inbox, Insights & AI Usage", () => {
  beforeEach(() => {
    currentSearch = "";
    resetMockState();
    setMockCurrentUser(MOCK_USERS.creator);
  });

  it("renders RecipeAnalyticsClient across tabs, empty state, and CSV export", async () => {
    const { unmount } = renderWithProviders(
      <RecipeAnalyticsClient recipeId="20000000-0000-4000-8000-000000000001" />,
    );

    expect(await screen.findByText("1,450")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Daily views chart" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: copy.studioAnalytics.exportCsvCta }));
    expect(await screen.findByText("Analytics CSV exported")).toBeInTheDocument();
    unmount();

    currentSearch = "empty=1";
    renderWithProviders(
      <RecipeAnalyticsClient recipeId="20000000-0000-4000-8000-000000000001" />,
    );
    expect(await screen.findByText(copy.studioAnalytics.emptyTitle)).toBeInTheDocument();
  });

  it("filters StudioInboxClient and updates item status between unread, read, and dismissed", async () => {
    renderWithProviders(<StudioInboxClient />);
    expect(await screen.findByText("2 unread")).toBeInTheDocument();

    const readBtns = screen.getAllByRole("button", { name: copy.studioAnalytics.inboxMarkRead });
    fireEvent.click(readBtns[0]!);
    expect(await screen.findByText("1 unread")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "unread" }));
    await waitFor(() => {
      expect(screen.getAllByRole("button", { name: copy.studioAnalytics.inboxDismiss })).toHaveLength(1);
    });
  });

  it("renders StudioInsightsClient Fix this links and StudioAiUsageClient ledger", async () => {
    const { unmount } = renderWithProviders(<StudioInsightsClient />);
    const fixLinks = await screen.findAllByRole("link", { name: copy.studio.fixThis });
    expect(fixLinks[0]?.getAttribute("href")).toContain("?tab=steps&step=");
    unmount();

    renderWithProviders(<StudioAiUsageClient />);
    expect(await screen.findByText("85")).toBeInTheDocument();
    expect(screen.getByText(/Magic Mode build/i)).toBeInTheDocument();
  });
});
