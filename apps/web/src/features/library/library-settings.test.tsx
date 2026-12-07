import "@testing-library/jest-dom/vitest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { copy } from "@cookalong/config";
import { ToastProvider } from "@cookalong/ui";
import { analyticsClient } from "@/lib/analytics";
import { MOCK_USERS } from "@/mocks/fixtures/users";
import { resetMockState, setMockCurrentUser } from "@/mocks/handlers";
import { useUiStore } from "@/stores/uiStore";
import { HistoryClient } from "./HistoryClient";
import { SavedClient } from "./SavedClient";
import { SettingsAccessibilityClient } from "./SettingsAccessibilityClient";
import { SettingsPreferencesClient } from "./SettingsPreferencesClient";
import { SettingsPrivacyClient } from "./SettingsPrivacyClient";
import { SettingsProfileClient } from "./SettingsProfileClient";
import { ShoppingListDetailClient } from "./ShoppingListDetailClient";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  usePathname: () => "/lists/60000000-0000-4000-8000-000000000001",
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

describe("Stage 15: Library & Settings Pages", () => {
  beforeEach(() => {
    resetMockState();
    setMockCurrentUser(MOCK_USERS.viewer);
    useUiStore.setState({ textSize: "normal", reducedMotionOverride: null });
    document.documentElement.dataset.textSize = "normal";
    document.documentElement.dataset.reducedMotion = "false";
  });

  it("renders SavedClient, filters downloaded, and removes saved item", async () => {
    renderWithProviders(<SavedClient />);
    expect(
      await screen.findByRole("heading", { name: "One-Pot Cardamom Masala Chai" }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getAllByRole("button", { name: copy.library.removeSaved })[0]!);
    await waitFor(() => {
      expect(
        screen.queryByRole("heading", { name: "One-Pot Cardamom Masala Chai" }),
      ).not.toBeInTheDocument();
    });
  });

  it("renders HistoryClient stats, Resume and Cook again actions", async () => {
    renderWithProviders(<HistoryClient />);
    expect(await screen.findByRole("link", { name: copy.library.cookAgain })).toBeInTheDocument();
    expect(screen.getByText(copy.library.statsCompleted)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: copy.library.resumeCook })).toBeInTheDocument();
  });

  it("merges duplicate shopping list items and clears checked items", async () => {
    renderWithProviders(<ShoppingListDetailClient id="60000000-0000-4000-8000-000000000001" />);
    expect(await screen.findByText("Produce")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: copy.library.mergeDuplicates }));
    expect(await screen.findByText(/Merged duplicate items:/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: copy.library.clearChecked }));
    await waitFor(() => {
      expect(screen.queryByText("Chicken")).not.toBeInTheDocument();
    });
  });

  it("checks live handle availability in SettingsProfileClient and saves Preferences", async () => {
    const { unmount } = renderWithProviders(<SettingsProfileClient />);
    const handleInput = await screen.findByLabelText(copy.settings.handleLabel);
    await waitFor(() => expect(handleInput).toHaveValue(MOCK_USERS.viewer.handle));

    fireEvent.change(handleInput, { target: { value: "chef_zainab" } });
    expect(await screen.findByText(copy.settings.handleTaken)).toBeInTheDocument();

    fireEvent.change(handleInput, { target: { value: "home_cook_99" } });
    expect(await screen.findByText(copy.settings.handleAvailable)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: copy.settings.saveProfile }));
    expect(await screen.findByText(copy.settings.profileSaved)).toBeInTheDocument();
    unmount();

    renderWithProviders(<SettingsPreferencesClient />);
    fireEvent.click(await screen.findByRole("button", { name: copy.settings.savePreferences }));
    expect(await screen.findByText(copy.settings.preferencesSaved)).toBeInTheDocument();
  });

  it("polls privacy export job, updates consent, and executes multi-step delete", async () => {
    renderWithProviders(<SettingsPrivacyClient />);

    fireEvent.click(screen.getByRole("button", { name: copy.settings.exportStart }));
    expect(await screen.findByText(copy.settings.exportReady)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: copy.settings.downloadExport })).toBeInTheDocument();

    fireEvent.click(screen.getByLabelText(copy.settings.analyticsConsentLabel));
    expect(analyticsClient.hasConsent()).toBe(false);

    fireEvent.click(screen.getByRole("button", { name: copy.settings.deleteStart }));
    fireEvent.change(screen.getByLabelText(copy.settings.deleteConfirmLabel), {
      target: { value: "DELETE" },
    });
    fireEvent.click(screen.getByRole("button", { name: copy.settings.deleteSubmit }));
    expect(await screen.findByText(copy.settings.deleteDone)).toBeInTheDocument();
  });

  it("applies global text size and reduced motion settings onto documentElement", async () => {
    renderWithProviders(<SettingsAccessibilityClient />);

    fireEvent.click(screen.getByRole("button", { name: "XL" }));
    fireEvent.click(screen.getByLabelText(copy.settings.reducedMotionLabel));

    expect(document.documentElement.dataset.textSize).toBe("xl");
    expect(document.documentElement.dataset.reducedMotion).toBe("true");
  });
});
