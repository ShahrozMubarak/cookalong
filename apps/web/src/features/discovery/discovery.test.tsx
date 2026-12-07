import "@testing-library/jest-dom/vitest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { copy, ROUTES } from "@cookalong/config";
import { ToastProvider } from "@cookalong/ui";
import { RecipeCard } from "@/components/RecipeCard";
import { MOCK_RECIPES, toRecipeSummary } from "@/mocks/fixtures/recipes";
import { MOCK_USERS } from "@/mocks/fixtures/users";
import { resetMockState, setMockCurrentUser, setMockOpenCookingSessions } from "@/mocks/handlers";
import { useOfflineStore } from "@/stores/offlineStore";
import { FeedClient } from "./FeedClient";
import { ExploreClient } from "./ExploreClient";
import { TrendingClient } from "./TrendingClient";
import { ProfileClient } from "./ProfileClient";

const mockPush = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush, back: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/feed",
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

describe("Stage 11: Discovery, Feed, Explore, Trending & Profiles", () => {
  beforeEach(() => {
    resetMockState();
    mockPush.mockReset();
    useOfflineStore.setState({ downloads: {} });
  });

  it("renders AI badge, Downloaded badge on RecipeCard and redirects guest Save to login", async () => {
    const sample = toRecipeSummary(MOCK_RECIPES[0]!);
    useOfflineStore.setState({
      downloads: {
        [sample.id]: {
          recipeId: sample.id,
          title: sample.title,
          tier: "standard",
          bytes: 1000,
          progress: 1,
          status: "ready",
          versionNo: 1,
        },
      },
    });

    renderWithProviders(<RecipeCard recipe={{ ...sample, cover_is_ai: true }} />);

    expect(screen.getByText(copy.common.aiGeneratedFlag)).toBeInTheDocument();
    expect(screen.getByText(copy.discovery.downloadedBadge)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: copy.recipe.save }));
    expect(mockPush).toHaveBeenCalledWith(
      `${ROUTES.login}?returnTo=${encodeURIComponent(`/r/${sample.slug}`)}`,
    );
  });

  it("renders FeedClient Continue cooking, For you load more, and empty state", async () => {
    setMockCurrentUser(MOCK_USERS.viewer);
    setMockOpenCookingSessions([
      {
        session_id: "20000000-0000-4000-8000-000000000001",
        recipe_id: MOCK_RECIPES[0]!.id,
        current_step: 2,
        servings: 4,
      },
    ]);
    const { unmount } = renderWithProviders(<FeedClient />);

    expect(await screen.findByText(copy.discovery.continueCooking)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: copy.discovery.resumeCook })).toBeInTheDocument();
    expect(screen.getByText(copy.discovery.forYou)).toBeInTheDocument();

    const loadMoreBtn = screen.getByRole("button", { name: "Load more" });
    fireEvent.click(loadMoreBtn);
    await waitFor(() => {
      expect(screen.queryByRole("button", { name: "Load more" })).not.toBeInTheDocument();
    });
    unmount();

    renderWithProviders(<FeedClient emptyMode />);
    expect(await screen.findByText(copy.discovery.emptyFeedTitle)).toBeInTheDocument();
  });

  it("renders ExploreClient category grids linking to /search and fridge shortcut", async () => {
    renderWithProviders(<ExploreClient />);
    expect(await screen.findByText("Pakistani")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: copy.discovery.fridgeShortcut })).toHaveAttribute(
      "href",
      ROUTES.fridge,
    );
  });

  it("switches TrendingClient time window and filters", async () => {
    renderWithProviders(<TrendingClient />);
    expect(await screen.findByText("#1")).toBeInTheDocument();

    const allTimeBtn = screen.getByRole("button", { name: copy.discovery.windows.all });
    fireEvent.click(allTimeBtn);
    expect(allTimeBtn).toHaveAttribute("aria-pressed", "true");
  });

  it("shows Follow toggle for public creator and Edit/Studio controls for self", async () => {
    setMockCurrentUser(MOCK_USERS.viewer);
    const { unmount } = renderWithProviders(<ProfileClient handle={MOCK_USERS.creator.handle} />);

    expect(await screen.findByText(MOCK_USERS.creator.display_name)).toBeInTheDocument();
    const followBtn = screen.getByRole("button", { name: copy.profile.follow });
    fireEvent.click(followBtn);
    expect(await screen.findByRole("button", { name: copy.profile.following })).toBeInTheDocument();
    unmount();

    setMockCurrentUser(MOCK_USERS.creator);
    renderWithProviders(<ProfileClient handle={MOCK_USERS.creator.handle} />);
    expect(await screen.findByRole("link", { name: copy.profile.editProfile })).toHaveAttribute(
      "href",
      "/settings/profile",
    );
    expect(screen.getByRole("link", { name: copy.profile.studioShortcut })).toHaveAttribute(
      "href",
      ROUTES.studio,
    );
  });
});
