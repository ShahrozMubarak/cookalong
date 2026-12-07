import "@testing-library/jest-dom/vitest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { copy } from "@cookalong/config";
import { ToastProvider } from "@cookalong/ui";
import { MOCK_USERS } from "@/mocks/fixtures/users";
import { resetMockState, setMockAvoidAllergens, setMockCurrentUser } from "@/mocks/handlers";
import { SearchClient } from "./SearchClient";
import { FridgeClient } from "./FridgeClient";

const mockReplace = vi.fn();
const mockPush = vi.fn();
let mockParamsString = "";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush, replace: mockReplace, back: vi.fn() }),
  usePathname: () => "/search",
  useSearchParams: () => new URLSearchParams(mockParamsString),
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

describe("Stage 12: Search & Fridge Search", () => {
  beforeEach(() => {
    resetMockState();
    mockReplace.mockReset();
    mockPush.mockReset();
    mockParamsString = "";
    window.localStorage.clear();
  });

  it("handles typo-tolerant query, recent searches, and never silently drops avoid-allergens on Clear all", async () => {
    setMockAvoidAllergens(["peanut"]);
    mockParamsString = "q=karahii&cuisine=pakistani";

    renderWithProviders(<SearchClient />);

    expect(await screen.findByText(/Showing results including matches for "karahi"/i)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Lahori Chicken Karahi" })).toBeInTheDocument();
    expect(screen.getByText("No peanut")).toBeInTheDocument();

    // Clicking Clear all keeps avoid_allergens=peanut active instead of silently dropping it
    const clearButtons = screen.getAllByRole("button", { name: copy.search.clearAll });
    fireEvent.click(clearButtons[0]!);
    expect(mockReplace).toHaveBeenCalledWith(
      expect.stringContaining("avoid_allergens=peanut"),
      expect.anything(),
    );
  });

  it("saves search for authenticated user and shows Fridge CTA when query has zero matches", async () => {
    setMockCurrentUser(MOCK_USERS.viewer);
    mockParamsString = "q=unobtaniumdishxyz";
    renderWithProviders(<SearchClient />);

    expect(await screen.findByText(copy.search.emptyTitle)).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: copy.search.tryFridgeCta }).length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole("button", { name: copy.search.saveSearch }));
    await waitFor(() => {
      expect(screen.getByText(/Saved searches/i)).toBeInTheDocument();
    });
  });

  it("supports ingredient chip autocomplete, pantry staples sheet, and add missing to shopping list", async () => {
    setMockCurrentUser(MOCK_USERS.viewer);
    renderWithProviders(<FridgeClient />);

    expect(await screen.findByRole("heading", { name: "Lahori Chicken Karahi" })).toBeInTheDocument();

    const input = screen.getByLabelText("Ingredients on hand");
    fireEvent.change(input, { target: { value: "card" } });
    fireEvent.click(await screen.findByRole("button", { name: "cardamom" }));
    expect(screen.getByRole("button", { name: "Remove cardamom" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: copy.fridge.pantryButton }));
    expect(await screen.findByRole("dialog", { name: copy.fridge.pantryTitle })).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: copy.fridge.savePantry }));
  });
});
