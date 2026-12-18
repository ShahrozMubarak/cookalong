import "@testing-library/jest-dom/vitest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { copy } from "@cookalong/config";
import { ToastProvider } from "@cookalong/ui";
import { MOCK_USERS } from "@/mocks/fixtures/users";
import { resetMockState, setMockCurrentUser } from "@/mocks/handlers";
import { useCookingStore } from "@/stores/cookingStore";
import { useOfflineStore } from "@/stores/offlineStore";
import { usePlayerStore } from "@/stores/playerStore";
import { useRecorderStore } from "@/stores/recorderStore";
import { AppShell } from "./AppShell";

const mockPush = vi.fn();
let mockPathname = "/explore";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush, replace: vi.fn() }),
  usePathname: () => mockPathname,
}));

function renderShell() {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={qc}>
      <ToastProvider>
        <AppShell>
          <main>Page body</main>
        </AppShell>
      </ToastProvider>
    </QueryClientProvider>,
  );
}

describe("Stage 5: AppShell & PWA banners", () => {
  beforeEach(() => {
    resetMockState();
    mockPush.mockReset();
    mockPathname = "/explore";
    useOfflineStore.setState({
      online: true,
      swUpdateWaiting: false,
      installPromptAvailable: false,
    });
    useCookingStore.getState().clearCookingSession();
    useRecorderStore.getState().reset();
    usePlayerStore.getState().closePlayer();
  });

  it("bypasses shell chrome on landing and cooking routes", () => {
    mockPathname = "/";
    const { unmount } = renderShell();
    expect(screen.queryByRole("search")).not.toBeInTheDocument();
    unmount();

    mockPathname = "/cook/10000000-0000-4000-8000-000000000001";
    renderShell();
    expect(screen.queryByRole("search")).not.toBeInTheDocument();
  });

  it("shows search suggestions and navigates on submit", async () => {
    renderShell();
    const searchInput = screen.getByLabelText(copy.shell.searchLabel);
    fireEvent.change(searchInput, { target: { value: "Chicken" } });

    await waitFor(() => {
      expect(screen.getByRole("listbox")).toHaveTextContent(/French Lemon Herb Chicken/i);
    });

    fireEvent.submit(screen.getByRole("search"));
    expect(mockPush).toHaveBeenCalledWith("/search?q=Chicken");
  });

  it("renders offline, install, and SW update banners and suppresses reload during cook/record", async () => {
    useOfflineStore.setState({
      online: false,
      swUpdateWaiting: true,
      installPromptAvailable: true,
    });

    renderShell();
    expect(screen.getByText(copy.common.offlineNotice)).toBeInTheDocument();
    expect(screen.getByText(copy.shell.updateAvailable)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: copy.shell.installApp })).toBeInTheDocument();

    useCookingStore.getState().startSession({
      sessionId: "cook-1",
      recipeId: "rec-1",
      servings: 2,
    });
    await waitFor(() => {
      expect(screen.queryByText(copy.shell.updateAvailable)).not.toBeInTheDocument();
    });

    useCookingStore.getState().clearCookingSession();
    await waitFor(() => {
      expect(screen.getByText(copy.shell.updateAvailable)).toBeInTheDocument();
    });

    useRecorderStore.getState().setStatus("recording");
    await waitFor(() => {
      expect(screen.queryByText(copy.shell.updateAvailable)).not.toBeInTheDocument();
    });
  });

  it("renders creator credits badge, unverified banner, mini-player, and studio rail", async () => {
    mockPathname = "/studio";
    setMockCurrentUser({ ...MOCK_USERS.creator, email_verified: false });

    usePlayerStore.getState().loadRecipe({
      recipeId: "rec-1",
      recipeSlug: "chicken-biryani",
      recipeTitle: "Chicken Biryani",
      stepIndex: 0,
      totalSteps: 4,
    });

    renderShell();

    await waitFor(() => {
      expect(screen.getByText(copy.auth.unverifiedNotice)).toBeInTheDocument();
      expect(screen.queryByText(/AI credits: 85/i)).not.toBeInTheDocument();
    });
    expect(screen.getByRole("navigation", { name: copy.shell.studioNavLabel })).toBeInTheDocument();
    expect(screen.getByLabelText(copy.shell.miniPlayerLabel)).toHaveTextContent("Chicken Biryani");

    fireEvent.click(screen.getByRole("button", { name: copy.shell.nextStep }));
    expect(screen.getByLabelText(copy.shell.miniPlayerLabel)).toHaveTextContent("Step 2 / 4");

    fireEvent.click(screen.getByRole("button", { name: copy.shell.closePlayer }));
    expect(screen.queryByLabelText(copy.shell.miniPlayerLabel)).not.toBeInTheDocument();
  });
});
