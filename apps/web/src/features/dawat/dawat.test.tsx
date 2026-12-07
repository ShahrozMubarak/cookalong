import "@testing-library/jest-dom/vitest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { copy } from "@cookalong/config";
import { ToastProvider } from "@cookalong/ui";
import { MOCK_USERS } from "@/mocks/fixtures/users";
import { resetMockState, setMockCurrentUser } from "@/mocks/handlers";
import { DawatPlannerClient } from "./DawatPlannerClient";
import { DawatPlanDetailClient } from "./DawatPlanDetailClient";
import { DawatRunClient } from "./DawatRunClient";
import { formatTMinus, getDawatItemKey, partitionRunTimeline, type DawatTimelineItem } from "./dawatSchedule";

const pushMock = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: pushMock, replace: vi.fn(), back: vi.fn() }),
  usePathname: () => "/dawat",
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

describe("Stage 21: Dawat Planner, Detail & Run Mode", () => {
  beforeEach(() => {
    pushMock.mockReset();
    resetMockState();
    setMockCurrentUser(MOCK_USERS.viewer);
  });

  it("formats T-minus offsets and partitions timeline into now/next/later/done", () => {
    expect(formatTMinus(-35)).toBe("T-35 min");
    expect(formatTMinus(0)).toBe("T-0 min");

    const baseNow = Date.parse("2026-12-08T12:00:00.000Z");
    const items: DawatTimelineItem[] = [
      {
        at_offset_min: -35,
        at_iso: new Date(baseNow - 60_000).toISOString(),
        finish_iso: new Date(baseNow + 240_000).toISOString(),
        recipe_id: "r1",
        recipe_title: "Karahi",
        step_id: "s1",
        step_position: 1,
        step_title: "Sear aromatics",
        audio_media_id: null,
        action: "start",
        duration_sec: 300,
        resources: { cooks: 1, burners: 1, ovens: 0 },
      },
      {
        at_offset_min: -25,
        at_iso: new Date(baseNow + 10 * 60_000).toISOString(),
        finish_iso: new Date(baseNow + 20 * 60_000).toISOString(),
        recipe_id: "r2",
        recipe_title: "Chai",
        step_id: "s2",
        step_position: 1,
        step_title: "Simmer milk",
        audio_media_id: null,
        action: "wait",
        duration_sec: 600,
        resources: { cooks: 0, burners: 1, ovens: 0 },
      },
      {
        at_offset_min: -5,
        at_iso: new Date(baseNow + 30 * 60_000).toISOString(),
        finish_iso: new Date(baseNow + 35 * 60_000).toISOString(),
        recipe_id: "r1",
        recipe_title: "Karahi",
        step_id: "s3",
        step_position: 3,
        step_title: "Garnish",
        audio_media_id: null,
        action: "check",
        duration_sec: 120,
        resources: { cooks: 1, burners: 1, ovens: 0 },
      },
    ];

    const doneSet = new Set<string>();
    const snoozeMap = new Map<string, number>();
    const initial = partitionRunTimeline(items, baseNow, doneSet, snoozeMap);
    expect(initial.now).toHaveLength(1);
    expect(initial.next).toHaveLength(1);
    expect(initial.later).toHaveLength(1);

    // Snoozing first item moves it to Next (+5m > +2m threshold)
    snoozeMap.set(getDawatItemKey(items[0]!, 0), 5);
    const snoozed = partitionRunTimeline(items, baseNow, doneSet, snoozeMap);
    expect(snoozed.now).toHaveLength(0);
    expect(snoozed.next).toHaveLength(2);
  });

  it("validates dish requirement, builds preview with warnings, and saves plan", async () => {
    renderWithProviders(<DawatPlannerClient />);

    await waitFor(() => {
      expect(screen.getByText("Sunday Family Dawat")).toBeInTheDocument();
    });

    // Empty dishes validation
    fireEvent.click(screen.getByRole("button", { name: copy.dawat.createPlanCta }));
    expect(await screen.findByText(copy.dawat.noDishesError)).toBeInTheDocument();

    // Add 3 dishes to trigger burner + cook overload warnings (1 cook, 1 burner)
    const picker = await screen.findByTestId("dawat-dish-picker");
    const dishButtons = picker.querySelectorAll("button");
    expect(dishButtons.length).toBeGreaterThanOrEqual(3);
    fireEvent.click(dishButtons[0]!);
    fireEvent.click(dishButtons[1]!);
    fireEvent.click(dishButtons[2]!);

    fireEvent.change(screen.getByLabelText(copy.dawat.burnersLabel), { target: { value: "1" } });
    fireEvent.change(screen.getByLabelText(copy.dawat.planTitleLabel), {
      target: { value: "Eid Feast" },
    });

    fireEvent.click(screen.getByRole("button", { name: copy.dawat.createPlanCta }));

    const preview = await screen.findByTestId("dawat-plan-preview");
    expect(preview).toBeInTheDocument();
    expect(screen.getByTestId("dawat-warnings-banner")).toBeInTheDocument();
    expect(screen.getByText(/BURNER_BOTTLENECK/)).toBeInTheDocument();
    expect(screen.getByTestId("dawat-start-by")).toBeInTheDocument();

    // Save plan
    fireEvent.click(screen.getByRole("button", { name: copy.dawat.savePlanCta }));
    await waitFor(() => {
      expect(pushMock).toHaveBeenCalledWith(expect.stringMatching(/^\/dawat\/d0000000-/));
    });
  });

  it("renders saved plan detail and advances run mode with clock & interactions", async () => {
    renderWithProviders(
      <DawatPlanDetailClient planId="d0000000-0000-4000-8000-000000000001" />,
    );
    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "Sunday Family Dawat" })).toBeInTheDocument();
    });
    expect(screen.getByTestId("dawat-timeline-list")).toBeInTheDocument();

    renderWithProviders(<DawatRunClient planId="d0000000-0000-4000-8000-000000000001" />);
    await waitFor(() => {
      expect(screen.getByText(/Sunday Family Dawat · Dawat Run Mode/)).toBeInTheDocument();
    });

    const initialNowCount = screen.queryAllByTestId("run-item-now").length;
    expect(initialNowCount).toBeGreaterThanOrEqual(1);

    // Play step audio + start timer on first active card
    const playBtns = screen.getAllByRole("button", { name: copy.dawat.playAudioCta });
    fireEvent.click(playBtns[0]!);
    expect(screen.getByRole("button", { name: copy.dawat.stopAudioCta })).toBeInTheDocument();

    const timerBtns = screen.getAllByRole("button", { name: copy.dawat.startTimerCta });
    fireEvent.click(timerBtns[0]!);
    expect(screen.getByTestId("run-timers-bar")).toBeInTheDocument();

    // Advance simulated clock (+5m x 4 = +20m) so later steps move forward
    const advanceBtn = screen.getByRole("button", { name: copy.dawat.advanceClockCta });
    fireEvent.click(advanceBtn);
    fireEvent.click(advanceBtn);
    fireEvent.click(advanceBtn);
    fireEvent.click(advanceBtn);
    expect(screen.getByText(/\+20m/)).toBeInTheDocument();

    // Mark first item done
    const doneButtons = screen.getAllByRole("button", { name: copy.dawat.doneCta });
    fireEvent.click(doneButtons[0]!);
    expect(screen.getByText(/Completed \(1\)/)).toBeInTheDocument();
  });
});
