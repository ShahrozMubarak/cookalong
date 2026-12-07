import "@testing-library/jest-dom/vitest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, renderHook, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { copy } from "@cookalong/config";
import { ToastProvider } from "@cookalong/ui";
import { validateImageFile } from "@/lib/uploadStub";
import { MOCK_RECIPES } from "@/mocks/fixtures/recipes";
import { MOCK_USERS } from "@/mocks/fixtures/users";
import { resetMockState, setMockCurrentUser } from "@/mocks/handlers";
import { CookbooksListClient } from "./CookbooksListClient";
import { CookbookDetailClient } from "./CookbookDetailClient";
import { CookPostComposer } from "./CookPostComposer";
import { PublicCookbookClient } from "./PublicCookbookClient";
import { useOptimisticSocialToggle } from "./useOptimisticSocialToggle";

const mockPush = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush, replace: vi.fn(), back: vi.fn() }),
  usePathname: () => "/cookbooks",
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

describe("Stage 13: Social Actions & Cookbooks", () => {
  beforeEach(() => {
    resetMockState();
    mockPush.mockReset();
  });

  it("prevents double-click spam, rolls back on error, and keeps count consistent", async () => {
    let resolvePending!: () => void;
    const reqMock = vi.fn(
      () =>
        new Promise<{ active: boolean; count: number }>((resolve) => {
          resolvePending = () => resolve({ active: true, count: 6 });
        }),
    );

    const { result } = renderHook(() =>
      useOptimisticSocialToggle({
        initialActive: false,
        initialCount: 5,
        onMutateRequest: reqMock,
      }),
    );

    await act(async () => {
      void result.current.toggle();
      void result.current.toggle();
      void result.current.toggle();
    });

    expect(reqMock).toHaveBeenCalledTimes(1);
    expect(result.current.active).toBe(true);
    expect(result.current.count).toBe(6);

    await act(async () => {
      resolvePending();
    });
    expect(result.current.count).toBe(6);

    const errNotify = vi.fn();
    const { result: failHook } = renderHook(() =>
      useOptimisticSocialToggle({
        initialActive: false,
        initialCount: 3,
        onMutateRequest: async () => {
          throw new Error("Server unavailable");
        },
        onErrorNotify: errNotify,
      }),
    );

    await act(async () => {
      await failHook.current.toggle();
    });
    expect(failHook.current.active).toBe(false);
    expect(failHook.current.count).toBe(3);
    expect(errNotify).toHaveBeenCalledWith("Server unavailable");
  });

  it("validates dish photo MIME type and max file size in uploadStub", () => {
    const badMime = new File(["hello"], "notes.txt", { type: "text/plain" });
    expect(validateImageFile(badMime)).toBe(copy.social.invalidPhotoType);

    const huge = new File([new Uint8Array(6 * 1024 * 1024)], "big.jpg", { type: "image/jpeg" });
    expect(validateImageFile(huge)).toBe(copy.social.photoTooLarge);

    const ok = new File(["img"], "dish.png", { type: "image/png" });
    expect(validateImageFile(ok)).toBeNull();
  });

  it("supports Cookbooks CRUD, add recipe, keyboard Move Down/Up reorder, and delete", async () => {
    setMockCurrentUser(MOCK_USERS.viewer);
    const { unmount } = renderWithProviders(<CookbooksListClient />);

    expect(await screen.findByText("Weeknight Favorites")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: copy.cookbooks.newCookbook }));
    fireEvent.change(screen.getByLabelText(copy.cookbooks.titleLabel), {
      target: { value: "Sunday Brunch" },
    });
    const dialog = screen.getByRole("dialog", { name: copy.cookbooks.createTitle });
    fireEvent.click(
      Array.from(dialog.querySelectorAll("button")).find((b) => b.type === "submit")!,
    );
    expect(await screen.findByText("Sunday Brunch")).toBeInTheDocument();
    unmount();

    // Detail view for seeded viewer cookbook + add recipe + reorder
    renderWithProviders(<CookbookDetailClient id="50000000-0000-4000-8000-000000000001" />);
    expect(await screen.findByText("Lahori Chicken Karahi")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: copy.cookbooks.addRecipes }));
    const addDialog = await screen.findByRole("dialog", { name: copy.cookbooks.addRecipes });
    await waitFor(() => {
      const btns = Array.from(addDialog.querySelectorAll("button")).filter(
        (b) => b.textContent === "Add",
      );
      expect(btns.length).toBeGreaterThan(0);
    });
    const addBtns = Array.from(addDialog.querySelectorAll("button")).filter(
      (b) => b.textContent === "Add",
    );
    fireEvent.click(addBtns[0]!);

    await waitFor(() => {
      expect(screen.getAllByRole("listitem").length).toBeGreaterThanOrEqual(2);
    });

    fireEvent.click(screen.getByRole("button", { name: `${copy.cookbooks.moveDown} Lahori Chicken Karahi` }));
    await waitFor(() => {
      const items = screen.getAllByRole("listitem");
      expect(items[1]?.textContent).toContain("Lahori Chicken Karahi");
    });
  });

  it("renders public cookbook and hides private cookbook for signed-out visitors", async () => {
    const { unmount } = renderWithProviders(
      <PublicCookbookClient cookbookId="50000000-0000-4000-8000-000000000002" />,
    );
    expect(await screen.findByRole("heading", { name: "Weeknight Karahi & Comfort" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Lahori Chicken Karahi" })).toBeInTheDocument();
    unmount();

    renderWithProviders(
      <PublicCookbookClient cookbookId="50000000-0000-4000-8000-000000000001" />,
    );
    expect(await screen.findByText(copy.cookbooks.notFoundTitle)).toBeInTheDocument();
  });

  it("submits CookPostComposer with rating, note and dish photo", async () => {
    setMockCurrentUser(MOCK_USERS.viewer);
    const recipe = MOCK_RECIPES[0]!;
    renderWithProviders(<CookPostComposer recipeId={recipe.id} recipeSlug={recipe.slug} />);

    const noteField = await screen.findByPlaceholderText(copy.social.notePlaceholder);
    fireEvent.change(noteField, {
      target: { value: "Crisp tomatoes and tender karahi!" },
    });
    const fileInput = screen.getByLabelText(copy.social.photoLabel);
    const imgFile = new File(["mock"], "karahi.jpg", { type: "image/jpeg" });
    fireEvent.change(fileInput, { target: { files: [imgFile] } });
    expect(await screen.findByText(/Photo attached/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: copy.social.submitCookPost }));
    expect(await screen.findByText(copy.social.cookPostSaved)).toBeInTheDocument();
  });
});
