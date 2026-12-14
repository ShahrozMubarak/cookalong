import "@testing-library/jest-dom/vitest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { RecipeCard, type RecipeCardItem, triggerSaveFly } from "@/components/RecipeCard";
import { usePlayerStore } from "@/stores/playerStore";
import { useUiStore } from "@/stores/uiStore";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
}));

vi.mock("@/lib/session", () => ({
  useSession: () => ({ status: "authed", user: { id: "u-1" } }),
}));

vi.mock("@cookalong/ui", async () => {
  const actual = await vi.importActual<typeof import("@cookalong/ui")>("@cookalong/ui");
  return {
    ...actual,
    useToast: () => ({ notify: vi.fn() }),
  };
});

const SAMPLE_RECIPE: RecipeCardItem = {
  id: "r-1",
  slug: "lahori-chicken-karahi",
  title: "Lahori Chicken Karahi",
  summary: "High-flame wok karahi with ginger finish.",
  difficulty: "medium",
  total_min: 35,
  step_count: 4,
  cover_is_ai: true,
  creator: { id: "c-1", handle: "zainab", display_name: "Chef Zainab" },
  cuisine: { slug: "pakistani", name: "Pakistani" },
};

describe("UI Stage 17 — YouTube-style RecipeCard, real food imagery, voice preview, and save-fly", () => {
  beforeEach(() => {
    usePlayerStore.setState({ recipeId: null, playing: false });
    useUiStore.setState({ reducedMotionOverride: null });
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("renders 16:9 dish photography, duration/steps badge, metadata row, and AI flag without heavy card border", () => {
    const { container } = render(<RecipeCard recipe={SAMPLE_RECIPE} ratingAvg={4.9} />);

    const card = screen.getByTestId("recipe-card");
    expect(card.className).not.toContain("border border-[var(--ui-border)]");
    expect(container.querySelector(".cover-edge-fade")).toBeInTheDocument();

    const img = screen.getByRole("img", { name: "Lahori Chicken Karahi" });
    expect(img).toHaveAttribute("src", "/images/recipes/lahori-chicken-karahi.png");
    expect(screen.getByText("35m · 4 steps")).toBeInTheDocument();
    expect(screen.getByText("@zainab")).toBeInTheDocument();
    expect(screen.queryByText(/★/)).not.toBeInTheDocument();
    expect(screen.getByText("AI generated")).toBeInTheDocument();
  });

  it("toggles inline 3-bar Tomato voice preview directly from the card", () => {
    render(<RecipeCard recipe={SAMPLE_RECIPE} />);

    const previewBtn = screen.getByTestId("recipe-card-preview");
    expect(previewBtn).toHaveAttribute("aria-pressed", "false");
    expect(previewBtn).toHaveAttribute("aria-label", "Play voice preview: Lahori Chicken Karahi");

    fireEvent.click(previewBtn);
    expect(usePlayerStore.getState().recipeId).toBe("r-1");
    expect(usePlayerStore.getState().playing).toBe(true);
    expect(previewBtn).toHaveAttribute("aria-pressed", "true");

    fireEvent.click(previewBtn);
    expect(usePlayerStore.getState().playing).toBe(false);
  });

  it("bumps the Saved tab target cleanly on triggerSaveFly including under reduced motion", () => {
    const tab = document.createElement("a");
    tab.setAttribute("data-saved-tab", "true");
    document.body.appendChild(tab);

    triggerSaveFly(null, true);
    expect(tab.classList.contains("saved-tab-bump")).toBe(true);
    tab.remove();
  });
});
