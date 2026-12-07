import "@testing-library/jest-dom/vitest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { copy } from "@cookalong/config";
import { ToastProvider } from "@cookalong/ui";
import { generateMetadata } from "@/app/r/[slug]/page";
import { peekIntent } from "@/lib/intent";
import { MOCK_RECIPES } from "@/mocks/fixtures/recipes";
import { MOCK_USERS } from "@/mocks/fixtures/users";
import {
  resetMockState,
  setMockAvoidAllergens,
  setMockCurrentUser,
  setMockForceMutationError,
  setMockOpenCookingSessions,
} from "@/mocks/handlers";
import { RecipePageClient } from "./components/RecipePageClient";
import { buildRecipeJsonLd, serializeJsonLd } from "./json-ld";
import { fetchRecipeForPage } from "./server";

const mockPush = vi.fn();
const mockBack = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush, back: mockBack, replace: vi.fn() }),
  usePathname: () => "/r/lahori-chicken-karahi",
}));

function renderRecipe(slug: string, mutator?: (recipe: typeof MOCK_RECIPES[number]) => typeof MOCK_RECIPES[number]) {
  const base = MOCK_RECIPES.find((r) => r.slug === slug)!;
  const recipe = mutator ? mutator(structuredClone(base)) : base;
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return {
    recipe,
    ...render(
      <QueryClientProvider client={qc}>
        <ToastProvider>
          <RecipePageClient initialRecipe={recipe} />
        </ToastProvider>
      </QueryClientProvider>,
    ),
  };
}

function activateTab(label: string) {
  const tab = screen.getByRole("tab", { name: label });
  fireEvent.mouseDown(tab, { button: 0 });
  fireEvent.click(tab);
}

describe("Stage 6: Recipe page SSR, JSON-LD, scaling, allergens & actions", () => {
  beforeEach(() => {
    resetMockState();
    mockPush.mockReset();
    mockBack.mockReset();
    window.localStorage.clear();
    window.sessionStorage.clear();
  });

  it("builds valid schema.org/Recipe JSON-LD and escapes XSS characters", () => {
    const base = MOCK_RECIPES[0]!;
    const crafted = { ...base, title: "Karahi <script>alert(1)</script>" };
    const ld = buildRecipeJsonLd(crafted, "http://127.0.0.1:3001/r/lahori-chicken-karahi");
    expect(ld["@type"]).toBe("Recipe");
    expect(ld.recipeIngredient).toHaveLength(base.ingredients.length);
    expect(ld.recipeInstructions[0]?.["@type"]).toBe("HowToStep");

    const html = serializeJsonLd(ld);
    expect(html).not.toContain("<script>");
    expect(html).toContain("\\u003cscript>");
  });

  it("handles public, unlisted, private, and removed states and robots metadata", async () => {
    expect((await fetchRecipeForPage("lahori-chicken-karahi")).kind).toBe("ok");
    expect((await fetchRecipeForPage("unlisted-seekh-kabab")).kind).toBe("ok");
    expect((await fetchRecipeForPage("private-draft-haleem")).kind).toBe("private");
    expect((await fetchRecipeForPage("removed-archive-recipe")).kind).toBe("removed");

    const pubMeta = await generateMetadata({ params: Promise.resolve({ slug: "lahori-chicken-karahi" }) });
    expect(pubMeta.robots).toEqual({ index: true, follow: true });

    const unlistedMeta = await generateMetadata({ params: Promise.resolve({ slug: "unlisted-seekh-kabab" }) });
    expect(unlistedMeta.robots).toEqual({ index: false, follow: false });

    const privMeta = await generateMetadata({ params: Promise.resolve({ slug: "private-draft-haleem" }) });
    expect(privMeta.robots).toEqual({ index: false, follow: false });
    expect(String(privMeta.title)).not.toContain("Haleem");
  });

  it("displays AI-generated flags and hides unapproved AI step images", async () => {
    renderRecipe("ai-illustrated-butter-chicken", (r) => {
      r.steps[0]!.media.push({
        id: "20000000-0000-4000-8000-000000009999",
        media_id: "20000000-0000-4000-8000-000000009998",
        position: 99,
        show_at_ms: 0,
        hide_at_ms: null,
        source: "ai",
        alt_text: "UNAPPROVED_SECRET_IMAGE",
        approved: false,
        media: {
          id: "20000000-0000-4000-8000-000000009998",
          kind: "image",
          status: "ready",
          mime: "image/png",
          blurhash: null,
          width: 640,
          height: 480,
          duration_ms: null,
          ai_generated: true,
          ai_model: "mock-image-v1",
          ai_prompt_hash: "sha256:test",
          variants: [],
        },
      });
      return r;
    });

    expect(screen.getAllByText(copy.common.aiGeneratedFlag).length).toBeGreaterThanOrEqual(1);
    activateTab(copy.recipe.tabs.steps);
    await waitFor(() => {
      expect(screen.getByText("Visual for step 1")).toBeInTheDocument();
    });
    expect(screen.queryByText("UNAPPROVED_SECRET_IMAGE")).not.toBeInTheDocument();
  });

  it("scales servings sub-linearly vs strict, converts Desi units, and warns on matching allergens", async () => {
    setMockCurrentUser(MOCK_USERS.viewer);
    setMockAvoidAllergens(["tree_nut"]);
    renderRecipe("desi-sooji-halwa");

    activateTab(copy.recipe.tabs.ingredients);

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(/tree_nut/i);
    });

    // Double servings from 4 -> 8 (pinch scales sub-linearly 2^0.75 = 1.68)
    const incBtn = screen.getByRole("button", { name: "Increase servings" });
    for (let i = 0; i < 4; i++) fireEvent.click(incBtn);

    await waitFor(() => {
      expect(screen.getByText(/2 katori fine semolina/i)).toBeInTheDocument();
      expect(screen.getByText(/1\.68 pinch saffron/i)).toBeInTheDocument();
    });

    // Strict scaling switches to linear factor 2
    fireEvent.click(screen.getByLabelText(copy.recipe.strictScaling));
    await waitFor(() => {
      expect(screen.getByText(/2 pinch saffron/i)).toBeInTheDocument();
    });

    // Switch to Metric translates katori into grams (~300 g)
    fireEvent.click(screen.getByRole("button", { name: copy.recipe.unitOptions.metric }));
    await waitFor(() => {
      expect(screen.getByText(/300 g fine semolina/i)).toBeInTheDocument();
    });
  });

  it("preserves guest intent on Save and rolls back optimistic mutations on error", async () => {
    const { unmount } = renderRecipe("lahori-chicken-karahi");
    fireEvent.click(screen.getAllByRole("button", { name: copy.recipe.save })[0]!);
    expect(peekIntent()?.action).toBe("save");
    expect(mockPush).toHaveBeenCalledWith(expect.stringContaining("/login?returnTo="));
    unmount();

    setMockCurrentUser(MOCK_USERS.viewer);
    setMockForceMutationError(true);
    renderRecipe("lahori-chicken-karahi");

    const saveBtn = screen.getAllByRole("button", { name: copy.recipe.save })[0]!;
    fireEvent.click(saveBtn);

    await waitFor(() => {
      expect(screen.getAllByRole("button", { name: copy.recipe.save })[0]).toHaveAttribute(
        "aria-pressed",
        "false",
      );
    });
  });

  it("opens version changelog and active session resume dialog", async () => {
    setMockCurrentUser(MOCK_USERS.viewer);
    const biryani = MOCK_RECIPES.find((r) => r.slug === "grand-20-step-biryani")!;
    setMockOpenCookingSessions([
      { session_id: "sess-1", recipe_id: biryani.id, current_step: 3, servings: 4 },
    ]);
    renderRecipe("grand-20-step-biryani");

    fireEvent.click(screen.getByRole("button", { name: copy.recipe.versionNote }));
    await waitFor(() => {
      expect(screen.getByText("Version 3")).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole("button", { name: "Close" }));

    fireEvent.click(screen.getAllByRole("button", { name: copy.recipe.startCooking })[0]!);
    await waitFor(() => {
      expect(screen.getByText(copy.recipe.resumeDialogTitle)).toBeInTheDocument();
      expect(screen.getByRole("button", { name: `${copy.recipe.resumeAtStep} 3` })).toBeInTheDocument();
    });
  });
});
