import "@testing-library/jest-dom/vitest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ToastProvider } from "@cookalong/ui";
import { MOCK_USERS } from "@/mocks/fixtures/users";
import { resetMockState, setMockCurrentUser } from "@/mocks/handlers";
import { DawatPlanDetailClient } from "./DawatPlanDetailClient";

const mockPush = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush, replace: vi.fn(), back: vi.fn() }),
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

describe("UI Stage 21 — Dawat TicketTear, Vaults & Ops UI", () => {
  beforeEach(() => {
    resetMockState();
    setMockCurrentUser(MOCK_USERS.viewer);
    mockPush.mockReset();
  });

  afterEach(() => {
    cleanup();
  });

  it("renders TicketTear on DawatPlanDetailClient alongside the Start Run Mode CTA", async () => {
    renderProviders(<DawatPlanDetailClient planId="d0000000-0000-4000-8000-000000000001" />);

    const tear = await screen.findByTestId("ticket-tear");
    expect(tear).toBeInTheDocument();

    fireEvent.click(screen.getByTestId("ticket-tear-start"));
    await waitFor(() => {
      expect(mockPush).toHaveBeenCalledWith(
        "/dawat/d0000000-0000-4000-8000-000000000001/run",
      );
    });
  });
});
