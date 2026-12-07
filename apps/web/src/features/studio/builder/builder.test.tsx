import "@testing-library/jest-dom/vitest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { copy } from "@cookalong/config";
import { ToastProvider } from "@cookalong/ui";
import { MOCK_USERS } from "@/mocks/fixtures/users";
import { resetMockState, setMockCurrentUser } from "@/mocks/handlers";
import { useOfflineStore } from "@/stores/offlineStore";
import { parseIngredientBlock, parseIngredientLine } from "./ingredientParser";
import { clearLocalDraft, loadLocalDraft } from "./draftStorage";
import { RecipeBuilderClient } from "./RecipeBuilderClient";

let currentSearch = "tab=details";
const replaceMock = vi.fn((nextUrl: string) => {
  const q = nextUrl.split("?")[1] ?? "";
  currentSearch = q;
});

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: replaceMock, back: vi.fn() }),
  usePathname: () => "/studio/recipes/20000000-0000-4000-8000-000000000098/edit",
  useSearchParams: () => new URLSearchParams(currentSearch),
}));

function renderWithProviders(node: React.ReactNode) {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const utils = render(
    <QueryClientProvider client={qc}>
      <ToastProvider>{node}</ToastProvider>
    </QueryClientProvider>,
  );
  return { ...utils, qc };
}

describe("Stage 17: Recipe Builder, Parser, Cues, Preview, Publish & Versions", () => {
  beforeEach(() => {
    currentSearch = "tab=details";
    replaceMock.mockClear();
    resetMockState();
    setMockCurrentUser(MOCK_USERS.creator);
    useOfflineStore.setState({ online: true });
    clearLocalDraft("20000000-0000-4000-8000-000000000098");
    clearLocalDraft("20000000-0000-4000-8000-000000000001");
  });

  it("parses standard & Desi ingredient lines with groups, fractions and optional notes", () => {
    const single = parseIngredientLine("1 1/2 katori yogurt, whisked (optional)");
    expect(single).toEqual({
      group_name: "Main",
      raw_text: "1 1/2 katori yogurt, whisked (optional)",
      quantity: 1.5,
      unit_code: "katori",
      note: "whisked",
      optional: true,
    });

    const block = parseIngredientBlock("Tempering:\n2 tbsp ghee\n1 tsp cumin seeds");
    expect(block).toHaveLength(2);
    expect(block[0]?.group_name).toBe("Tempering");
    expect(block[0]?.unit_code).toBe("tbsp");
    expect(block[1]?.quantity).toBe(1);
  });

  it("detects allergens live, saves offline fallback draft, and opens 409 conflict modal", async () => {
    const recipeId = "20000000-0000-4000-8000-000000000098";
    renderWithProviders(<RecipeBuilderClient recipeId={recipeId} />);

    const titleInput = await screen.findByLabelText("Recipe title");
    expect(titleInput).toHaveValue("Smoked Butter Dal (Draft)");

    // May-contain checkbox triggers live allergen badge immediately
    fireEvent.click(screen.getByLabelText("peanut"));
    expect(screen.getByLabelText("Detected allergens")).toHaveTextContent("peanut");

    // Offline fallback saves locally instead of losing work
    useOfflineStore.setState({ online: false });
    fireEvent.change(titleInput, { target: { value: "Offline Safe Dal" } });
    fireEvent.click(screen.getByRole("button", { name: copy.builder.saveNow }));
    expect(await screen.findByText(copy.builder.savedOffline)).toBeInTheDocument();
    expect(loadLocalDraft(recipeId)?.patch?.title).toBe("Offline Safe Dal");

    // Online + [CONFLICT] triggers 409 dialog
    useOfflineStore.setState({ online: true });
    fireEvent.change(titleInput, { target: { value: "Dal [CONFLICT]" } });
    fireEvent.click(screen.getByRole("button", { name: copy.builder.saveNow }));
    expect(await screen.findByText(copy.builder.conflictTitle)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: copy.builder.conflictKeep }));
    expect(await screen.findByText(copy.builder.saved)).toBeInTheDocument();
  });

  it("pastes and reorders ingredients, configures cues, publishes & restores versions", async () => {
    const draftId = "20000000-0000-4000-8000-000000000098";
    currentSearch = "tab=ingredients";
    const { rerender, qc } = renderWithProviders(<RecipeBuilderClient recipeId={draftId} />);

    expect(await screen.findByRole("button", { name: copy.builder.pasteListCta })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: copy.builder.pasteListCta }));
    fireEvent.change(screen.getByRole("textbox", { name: copy.builder.pasteListTitle }), {
      target: { value: "2 tbsp peanut oil\n1 katori red lentils" },
    });
    fireEvent.click(screen.getByRole("button", { name: copy.builder.pasteListApply }));
    expect(await screen.findByDisplayValue("2 tbsp peanut oil")).toBeInTheDocument();

    // Move bottom ingredient up via keyboard button
    const moveUpBtns = screen.getAllByRole("button", { name: new RegExp(`^${copy.builder.moveUp} #`) });
    fireEvent.click(moveUpBtns[moveUpBtns.length - 1]!);

    // Switch to Cues tab and attach SFX cue
    currentSearch = "tab=cues";
    rerender(
      <QueryClientProvider client={qc}>
        <ToastProvider>
          <RecipeBuilderClient recipeId={draftId} />
        </ToastProvider>
      </QueryClientProvider>,
    );
    expect(await screen.findByText("Pan sizzle")).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole("button", { name: "Select SFX" })[0]!);
    fireEvent.click(screen.getByRole("button", { name: copy.builder.attachCue }));
    expect(await screen.findByText(/SOUND: Pan sizzle/i)).toBeInTheDocument();

    // Switch to Publish tab: v1 publish, then require changelog for v2 & restore v1
    currentSearch = "tab=publish";
    rerender(
      <QueryClientProvider client={qc}>
        <ToastProvider>
          <RecipeBuilderClient recipeId={draftId} />
        </ToastProvider>
      </QueryClientProvider>,
    );
    const publishBtn = await screen.findByRole("button", { name: copy.builder.publishCta });
    expect(publishBtn).toBeEnabled();
    fireEvent.click(publishBtn);
    expect(await screen.findByText(copy.builder.publishedToast)).toBeInTheDocument();

    // Now published -> publish requires changelog
    await waitFor(() => {
      expect(screen.getByRole("button", { name: copy.builder.publishCta })).toBeDisabled();
    });
    fireEvent.change(screen.getByLabelText(/Version changelog/i), {
      target: { value: "Added peanut oil allergen note" },
    });
    fireEvent.click(screen.getByRole("button", { name: copy.builder.publishCta }));
    expect(await screen.findByText("v2")).toBeInTheDocument();

    // Open Version History and restore v1
    fireEvent.click(screen.getByRole("button", { name: copy.builder.versionsCta }));
    const restoreBtns = await screen.findAllByRole("button", { name: copy.builder.restoreVersion });
    fireEvent.click(restoreBtns[restoreBtns.length - 1]!);
    expect(await screen.findByText(copy.builder.restoredToast)).toBeInTheDocument();
  });
});
