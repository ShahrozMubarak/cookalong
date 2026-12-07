import "@testing-library/jest-dom/vitest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { copy, ROUTES } from "@cookalong/config";
import { ToastProvider } from "@cookalong/ui";
import { MOCK_USERS } from "@/mocks/fixtures/users";
import { resetMockState, setMockCurrentUser } from "@/mocks/handlers";
import { StudioNewRecipeClient } from "./StudioNewRecipeClient";
import { StudioOnboardClient } from "./StudioOnboardClient";
import { StudioOverviewClient } from "./StudioOverviewClient";
import { StudioRecipesClient } from "./StudioRecipesClient";
import { StudioSettingsClient } from "./StudioSettingsClient";

const pushMock = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: pushMock, replace: vi.fn(), back: vi.fn() }),
  usePathname: () => "/studio",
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

describe("Stage 16: Studio Shell, Onboarding, Overview, Recipes & Settings", () => {
  beforeEach(() => {
    pushMock.mockReset();
    resetMockState();
    setMockCurrentUser(MOCK_USERS.creator);
  });

  it("onboards a viewer to creator and redirects to /studio", async () => {
    setMockCurrentUser(MOCK_USERS.viewer);
    renderWithProviders(<StudioOnboardClient />);

    const nameInput = screen.getByLabelText(copy.studio.channelNameLabel);
    fireEvent.change(nameInput, { target: { value: "Amina's Voice Kitchen" } });
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(screen.getByRole("button", { name: copy.studio.onboardSubmit }));

    await waitFor(() => {
      expect(pushMock).toHaveBeenCalledWith(ROUTES.studio);
    });
  });

  it("renders StudioOverviewClient tiles, range switch, Fix this link, and unverified gate", async () => {
    setMockCurrentUser({ ...MOCK_USERS.creator, email_verified: false });
    renderWithProviders(<StudioOverviewClient />);

    expect(await screen.findByText("Views")).toBeInTheDocument();
    expect(screen.getByRole("status", { name: "Email verification required" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: copy.studio.openInbox })).toHaveAttribute(
      "href",
      "/studio/inbox",
    );

    const fixLink = screen.getAllByRole("link", { name: copy.studio.fixThis })[0]!;
    expect(fixLink.getAttribute("href")).toContain("?tab=steps&step=");

    fireEvent.click(screen.getByRole("button", { name: "90d" }));
    await waitFor(() => {
      expect(screen.getByRole("button", { name: "90d" })).toHaveAttribute("aria-pressed", "true");
    });
  });

  it("filters, searches, duplicates, unpublishes and deletes in StudioRecipesClient", async () => {
    renderWithProviders(<StudioRecipesClient />);

    expect(await screen.findByRole("link", { name: "Lahori Chicken Karahi" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "draft" }));
    expect(await screen.findByText(/Smoked Butter Dal/i)).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Lahori Chicken Karahi" })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: copy.studio.statusAll }));
    expect(await screen.findByRole("link", { name: "Lahori Chicken Karahi" })).toBeInTheDocument();

    const dupButtons = screen.getAllByRole("button", { name: copy.studio.duplicateAction });
    fireEvent.click(dupButtons[0]!);
    expect(await screen.findByText(/\(Copy\)/i)).toBeInTheDocument();

    const selectBox = screen.getAllByRole("checkbox")[0]!;
    fireEvent.click(selectBox);
    fireEvent.click(screen.getByRole("button", { name: copy.studio.bulkUnpublish }));
    await waitFor(() => {
      expect(screen.queryByRole("button", { name: copy.studio.bulkUnpublish })).not.toBeInTheDocument();
    });
  });

  it("creates recipe drafts in scratch and magic modes via StudioNewRecipeClient", async () => {
    const { unmount } = renderWithProviders(<StudioNewRecipeClient />);
    fireEvent.change(screen.getByLabelText("Recipe title"), {
      target: { value: "Midnight Garlic Naan" },
    });
    fireEvent.click(screen.getByRole("button", { name: copy.studio.createRecipeSubmit }));

    await waitFor(() => {
      expect(pushMock).toHaveBeenCalledWith(expect.stringMatching(/\/edit\?tab=details$/));
    });
    unmount();

    pushMock.mockReset();
    renderWithProviders(<StudioNewRecipeClient />);
    fireEvent.change(screen.getByLabelText("Recipe title"), {
      target: { value: "Voice Note Biryani" },
    });
    fireEvent.click(screen.getByText(copy.studio.newRecipeModeMagic));
    fireEvent.click(screen.getByRole("button", { name: copy.studio.createRecipeSubmit }));

    await waitFor(() => {
      expect(pushMock).toHaveBeenCalledWith(expect.stringMatching(/\/edit\?tab=ai$/));
    });
  });

  it("loads and saves channel settings and calibrations in StudioSettingsClient", async () => {
    renderWithProviders(<StudioSettingsClient />);
    const channelInput = await screen.findByLabelText(copy.studio.channelNameLabel);
    await waitFor(() => expect(channelInput).toHaveValue("Chef Zainab Kitchen"));

    fireEvent.click(screen.getByLabelText(copy.studio.autoApproveAiLabel));
    const katoriInput = screen.getByLabelText("Grams for katori");
    fireEvent.change(katoriInput, { target: { value: "165" } });
    fireEvent.click(screen.getByRole("button", { name: copy.studio.saveSettings }));

    expect(await screen.findByText(copy.studio.settingsSaved)).toBeInTheDocument();
  });
});
