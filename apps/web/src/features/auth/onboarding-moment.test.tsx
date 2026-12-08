import "@testing-library/jest-dom/vitest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { ToastProvider } from "@cookalong/ui";
import { copy } from "@cookalong/config";
import { ExploreGlobe } from "@/features/discovery/ExploreGlobe";
import { DownloadsClient } from "@/features/offline/DownloadsClient";
import { island, useIslandStore } from "@/lib/island";
import { useUiStore } from "@/stores/uiStore";
import { OnboardingMoment } from "./components/OnboardingMoment";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

describe("UI Stage 19 — Onboarding moment, ExploreGlobe fallback, & Storage bar", () => {
  beforeEach(() => {
    island.clearAll();
    useUiStore.setState({ reducedMotionOverride: null });
  });

  afterEach(() => {
    cleanup();
    island.clearAll();
  });

  it("plays Verified stamp, magnetic chip selection, waveform avatar assembly, and Island greeting once", async () => {
    const onComplete = vi.fn();
    render(<OnboardingMoment handle="zainab" onComplete={onComplete} />);

    expect(screen.getByTestId("verified-stamp")).toHaveTextContent(copy.onboarding.verifiedStamp);
    const avatar = screen.getByTestId("waveform-avatar");
    expect(avatar).toHaveAttribute("data-assembled", "false");

    const halalChip = screen.getByRole("button", { name: "Halal" });
    expect(halalChip).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(halalChip);
    expect(halalChip).toHaveAttribute("aria-pressed", "true");

    fireEvent.click(screen.getByRole("button", { name: "Hot" }));
    fireEvent.click(screen.getByRole("button", { name: copy.onboarding.finishCta }));

    await waitFor(() => {
      expect(onComplete).toHaveBeenCalledWith({
        diets: ["Halal"],
        cuisines: [],
        spiceLevel: "Hot",
      });
    });

    expect(avatar).toHaveAttribute("data-assembled", "true");
    expect(avatar).toHaveTextContent("Z");
    const queue = useIslandStore.getState().queue;
    expect(queue.some((q) => q.activity.data.title === "You're in, @zainab")).toBe(true);
  });

  it("skips WebGL on ExploreGlobe under reduced motion while rendering region filter links", () => {
    useUiStore.setState({ reducedMotionOverride: true });
    const { container } = render(<ExploreGlobe />);

    const globeHost = container.querySelector('[data-globe-mode="fallback"]');
    expect(globeHost).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Lahore & Punjab" })).toHaveAttribute(
      "href",
      "/search?cuisine=pakistani",
    );
  });

  it("renders iOS Storage-style segmented storage bar on DownloadsClient", async () => {
    render(
      <ToastProvider>
        <DownloadsClient />
      </ToastProvider>,
    );

    const bar = await screen.findByTestId("storage-bar");
    expect(bar).toBeInTheDocument();
    expect(screen.getByText(copy.offline.storageSegments.recipes)).toBeInTheDocument();
    expect(screen.getByText(copy.offline.storageSegments.audio)).toBeInTheDocument();
    expect(screen.getByText(copy.offline.storageSegments.images)).toBeInTheDocument();
  });
});
