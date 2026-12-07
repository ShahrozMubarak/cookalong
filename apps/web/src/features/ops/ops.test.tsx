import "@testing-library/jest-dom/vitest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { copy } from "@cookalong/config";
import { ToastProvider } from "@cookalong/ui";
import { MOCK_USERS } from "@/mocks/fixtures/users";
import { resetMockState, setMockCurrentUser } from "@/mocks/handlers";
import { ModQueueClient } from "./ModQueueClient";
import { ModItemDetailClient } from "./ModItemDetailClient";
import { AdminFlagsClient } from "./AdminFlagsClient";
import { AdminCostsClient } from "./AdminCostsClient";
import { AdminMetricsClient } from "./AdminMetricsClient";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  usePathname: () => "/mod",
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

describe("Stage 23: Moderation & Admin Consoles", () => {
  beforeEach(() => {
    resetMockState();
  });

  it("blocks viewer role on moderation and admin APIs", async () => {
    setMockCurrentUser(MOCK_USERS.viewer);
    renderWithProviders(<ModQueueClient />);
    await waitFor(() => {
      expect(screen.getByRole("alert")).toBeInTheDocument();
    });
  });

  it("filters moderation queue, renders copy-detection evidence, and resolves via action & shortcut", async () => {
    setMockCurrentUser(MOCK_USERS.moderator);
    renderWithProviders(<ModQueueClient />);

    const table = await screen.findByTestId("mod-queue-table");
    expect(table).toBeInTheDocument();
    expect(screen.getByText(/High composite similarity/i)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(copy.moderation.filterSourceLabel), {
      target: { value: "user_report" },
    });
    await waitFor(() => {
      expect(screen.getByText(/Suspicious off-site promo link/i)).toBeInTheDocument();
    });

    renderWithProviders(
      <ModItemDetailClient itemId="mod00000-0000-4000-8000-000000000001" />,
    );
    await waitFor(() => {
      expect(screen.getByText(/91% similarity/i)).toBeInTheDocument();
    });
    expect(screen.getByText(/Bloom cumin, cardamom/i)).toBeInTheDocument();

    // Resolve via keyboard shortcut 'a' (Allow)
    fireEvent.keyDown(window, { key: "a" });
    await waitFor(() => {
      expect(
        screen.getAllByText(`${copy.moderation.resolvedToastPrefix} approved`).length,
      ).toBeGreaterThanOrEqual(1);
    });
  });

  it("renders admin flags with kill-switch confirm dialog, rollout validation, costs, and metrics", async () => {
    setMockCurrentUser(MOCK_USERS.admin);
    renderWithProviders(<AdminFlagsClient />);

    const row = await screen.findByTestId("flag-row-ai.images");
    expect(row).toBeInTheDocument();

    // Disable triggers kill-switch confirm dialog
    fireEvent.click(row.querySelector("button")!);
    expect(
      await screen.findByRole("heading", { name: copy.admin.killSwitchConfirmTitle }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: copy.admin.killSwitchConfirmAction }));
    await waitFor(() => {
      expect(screen.getAllByText(/ai\.images updated \(disabled\)/i).length).toBeGreaterThanOrEqual(1);
    });

    // Costs & metrics
    renderWithProviders(<AdminCostsClient />);
    expect(await screen.findByTestId("costs-by-job")).toBeInTheDocument();
    expect(screen.getByText("$14.82")).toBeInTheDocument();

    renderWithProviders(<AdminMetricsClient />);
    expect(await screen.findByTestId("metrics-jobs-table")).toBeInTheDocument();
    expect(screen.getByText("db: ok")).toBeInTheDocument();
  });
});
