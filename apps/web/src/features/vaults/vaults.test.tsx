import "@testing-library/jest-dom/vitest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { copy } from "@cookalong/config";
import { ToastProvider } from "@cookalong/ui";
import { MOCK_USERS } from "@/mocks/fixtures/users";
import { resetMockState, setMockCurrentUser } from "@/mocks/handlers";
import { VaultsListClient } from "./VaultsListClient";
import { VaultDetailClient } from "./VaultDetailClient";
import { VaultInviteAcceptClient } from "./VaultInviteAcceptClient";

const pushMock = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: pushMock, replace: vi.fn(), back: vi.fn() }),
  usePathname: () => "/vaults",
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

describe("Stage 22: Heirloom Family Vaults", () => {
  beforeEach(() => {
    pushMock.mockReset();
    resetMockState();
    setMockCurrentUser(MOCK_USERS.creator);
  });

  it("lists vaults and creates a new vault", async () => {
    renderWithProviders(<VaultsListClient />);

    await waitFor(() => {
      expect(screen.getByText("Nani's Kitchen Archive")).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText(copy.vaults.vaultNameLabel), {
      target: { value: "Ammi's Ramadan Vault" },
    });
    fireEvent.click(screen.getByRole("button", { name: copy.vaults.createVaultCta }));

    await waitFor(() => {
      expect(screen.getByText("Ammi's Ramadan Vault")).toBeInTheDocument();
    });
  });

  it("returns non-member not-found on private vault and enforces owner vs contributor limits", async () => {
    // Non-member vault -> 404 Not Found
    renderWithProviders(<VaultDetailClient vaultId="v0000000-0000-4000-8000-000000000099" />);
    await waitFor(() => {
      expect(screen.getByTestId("vault-not-found")).toBeInTheDocument();
    });

    // Contributor cannot rename, delete, or invite, but CAN add family recipe
    setMockCurrentUser(MOCK_USERS.viewer);
    renderWithProviders(<VaultDetailClient vaultId="v0000000-0000-4000-8000-000000000001" />);
    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "Nani's Kitchen Archive" })).toBeInTheDocument();
    });
    expect(screen.queryByRole("button", { name: copy.vaults.deleteVaultCta })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: copy.vaults.sendInviteCta })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: copy.vaults.addFamilyRecipeCta })).toBeInTheDocument();
  });

  it("allows owner to invite, add family recipe, and export book PDF, and accepts invite tokens", async () => {
    renderWithProviders(<VaultDetailClient vaultId="v0000000-0000-4000-8000-000000000001" />);
    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "Nani's Kitchen Archive" })).toBeInTheDocument();
    });

    // Invite relative
    fireEvent.change(screen.getByLabelText(copy.vaults.inviteEmailLabel), {
      target: { value: "mamu@cookalong.test" },
    });
    fireEvent.click(screen.getByRole("button", { name: copy.vaults.sendInviteCta }));
    await waitFor(() => {
      expect(screen.getAllByText(/mamu@cookalong\.test/).length).toBeGreaterThanOrEqual(1);
    });

    // Add family recipe with heirloom metadata
    fireEvent.click(screen.getByRole("button", { name: copy.vaults.addFamilyRecipeCta }));
    const form = await screen.findByTestId("family-recipe-form");
    fireEvent.change(form.querySelector("input")!, { target: { value: "Nani's Shami Kabab" } });
    fireEvent.change(screen.getByLabelText(copy.vaults.heirloomCookNameLabel), {
      target: { value: "Nani Jaan" },
    });
    fireEvent.change(screen.getByLabelText(copy.vaults.heirloomRelationLabel), {
      target: { value: "Maternal Grandmother" },
    });
    fireEvent.click(screen.getByRole("button", { name: copy.vaults.saveFamilyRecipeCta }));
    await waitFor(() => {
      expect(screen.getByText("Nani's Shami Kabab")).toBeInTheDocument();
    });

    // Export book -> polls until ready -> Download PDF appears
    fireEvent.click(screen.getByRole("button", { name: copy.vaults.exportBookCta }));
    await waitFor(
      () => {
        expect(screen.getByRole("link", { name: copy.vaults.downloadBookCta })).toBeInTheDocument();
      },
      { timeout: 4000 },
    );

    // Accept invite flow
    setMockCurrentUser(MOCK_USERS.viewer);
    renderWithProviders(<VaultInviteAcceptClient token="demo-family-invite" />);
    await waitFor(() => {
      expect(screen.getByText("Khan Family Classics")).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole("button", { name: copy.vaults.inviteAcceptCta }));
    await waitFor(() => {
      expect(pushMock).toHaveBeenCalledWith("/vaults/v0000000-0000-4000-8000-000000000002");
    });
  });
});
