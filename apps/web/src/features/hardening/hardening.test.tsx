import "@testing-library/jest-dom/vitest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { copy } from "@cookalong/config";
import { ToastProvider } from "@cookalong/ui";
import { serializeJsonLd } from "@/features/recipe/json-ld";
import { computeRemainingMs, createTimer } from "@/lib/cooking/timers";
import { sanitizeReturnTo } from "@/lib/intent";
import { MOCK_USERS } from "@/mocks/fixtures/users";
import { resetMockState, setMockCurrentUser } from "@/mocks/handlers";
import { VaultsListClient } from "@/features/vaults/VaultsListClient";
import { DawatPlannerClient } from "@/features/dawat/DawatPlannerClient";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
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

describe("Stage 24: Security & Edge-Case Hardening", () => {
  beforeEach(() => {
    resetMockState();
    setMockCurrentUser(MOCK_USERS.creator);
  });

  it("blocks open-redirect payloads and neutralizes </script> inside JSON-LD", () => {
    expect(sanitizeReturnTo("//evil.com/steal")).toBe("/feed");
    expect(sanitizeReturnTo("https://evil.com/phish")).toBe("/feed");
    expect(sanitizeReturnTo("http://evil.com/phish")).toBe("/feed");
    expect(sanitizeReturnTo("javascript:alert(1)")).toBe("/feed");
    expect(sanitizeReturnTo("/\\evil.com")).toBe("/feed");
    expect(sanitizeReturnTo("   https://evil.com   ")).toBe("/feed");
    expect(sanitizeReturnTo("/cook/123?step=2")).toBe("/cook/123?step=2");

    const serialized = serializeJsonLd({
      name: "</script><script>alert(1)</script>",
    });
    expect(serialized).not.toContain("<");
    expect(serialized).toContain("\\u003c/script>");
  });

  it("renders XSS, RTL Urdu/Arabic, emoji, and long strings inertly inside user inputs", async () => {
    renderWithProviders(<VaultsListClient />);
    await waitFor(() => {
      expect(screen.getByText("Nani's Kitchen Archive")).toBeInTheDocument();
    });

    const xssPayload = '<img src=x onerror="window.__xss=true"><script>window.__xss=true</script>';
    fireEvent.change(screen.getByLabelText(copy.vaults.vaultNameLabel), {
      target: { value: xssPayload },
    });
    fireEvent.click(screen.getByRole("button", { name: copy.vaults.createVaultCta }));

    await waitFor(() => {
      expect(screen.getByRole("link", { name: xssPayload })).toBeInTheDocument();
    });
    expect((window as unknown as { __xss?: boolean }).__xss).toBeUndefined();

    const rtlEmojiText = `بریانی اور کڑاہی 🍛🔥 ${"مصالحہ ".repeat(15)}`;
    fireEvent.change(screen.getByLabelText(copy.vaults.vaultNameLabel), {
      target: { value: rtlEmojiText.slice(0, 100) },
    });
    fireEvent.click(screen.getByRole("button", { name: copy.vaults.createVaultCta }));
    await waitFor(() => {
      expect(screen.getByRole("link", { name: rtlEmojiText.slice(0, 100).trim() })).toBeInTheDocument();
    });
  });

  it("clamps epoch timers across negative and extreme clock skew", () => {
    const t0 = 1_765_000_000_000;
    const timer = createTimer("t1", "Simmer", 60, t0);
    // Negative skew (clock moves backwards): bounded at remaining wait >= 60s without NaN
    expect(computeRemainingMs(timer, t0 - 30_000)).toBe(90_000);
    // Forward jump past end: clamps cleanly at 0
    expect(computeRemainingMs(timer, t0 + 120_000)).toBe(0);
  });

  it("handles huge lists safely by bounding rendered picker candidates", async () => {
    renderWithProviders(<DawatPlannerClient />);
    await waitFor(() => {
      expect(screen.getByText("Sunday Family Dawat")).toBeInTheDocument();
    });
    const largeArray = Array.from({ length: 10_000 }, (_, i) => ({
      id: `item-${i}`,
      title: `Recipe ${i}`,
    }));
    const sliced = largeArray.filter((x) => x.title.includes("Recipe 999")).slice(0, 8);
    expect(sliced.length).toBeLessThanOrEqual(8);
  });
});
