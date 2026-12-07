import "@testing-library/jest-dom/vitest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { copy } from "@cookalong/config";
import { ToastProvider } from "@cookalong/ui";
import { ReconnectableSseClient } from "@/lib/sseClient";
import { MOCK_RECIPES } from "@/mocks/fixtures/recipes";
import { MOCK_USERS } from "@/mocks/fixtures/users";
import { resetMockState, setMockCurrentUser } from "@/mocks/handlers";
import { NotificationSettingsClient } from "@/features/notifications/NotificationSettingsClient";
import { NotificationsClient } from "@/features/notifications/NotificationsClient";
import { RecipeCommentsSection, type CommentThreadRecord } from "./RecipeCommentsSection";

const mockPush = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush, replace: vi.fn(), back: vi.fn() }),
  usePathname: () => "/notifications",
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

describe("Stage 14: Comments, Step Q&A & Notifications", () => {
  beforeEach(() => {
    resetMockState();
    mockPush.mockReset();
  });

  it("preserves exact backend ranking order without client re-sorting", async () => {
    const recipe = MOCK_RECIPES[0]!;
    const backendOrdered: CommentThreadRecord[] = [
      {
        id: "c-first",
        step_id: null,
        kind: "comment",
        body: "First by backend relevance",
        pinned: false,
        helpful_count: 1,
        author: { display_name: "User One", handle: "u1" },
        replies: [],
      },
      {
        id: "c-second",
        step_id: null,
        kind: "question",
        body: "Second even though pinned with high votes",
        pinned: true,
        helpful_count: 99,
        author: { display_name: "User Two", handle: "u2" },
        replies: [],
      },
    ];

    renderWithProviders(<RecipeCommentsSection recipe={recipe} initialComments={backendOrdered} />);

    const items = await screen.findAllByTestId("comment-thread");
    expect(items[0]?.textContent).toContain("First by backend relevance");
    expect(items[1]?.textContent).toContain("Second even though pinned with high votes");
  });

  it("asks a question on Step 3, creator pins it, and it appears in Q&A + Step FAQ", async () => {
    const recipe = MOCK_RECIPES[0]!;
    const step3 = recipe.steps[2]!;
    setMockCurrentUser(MOCK_USERS.creator);
    renderWithProviders(<RecipeCommentsSection recipe={recipe} />);

    fireEvent.change(screen.getByLabelText("Filter by step"), {
      target: { value: step3.id },
    });

    fireEvent.change(await screen.findByPlaceholderText(copy.comments.composerPlaceholder), {
      target: { value: "Can I toast whole cumin on step 3 first?" },
    });
    fireEvent.click(screen.getByRole("button", { name: copy.comments.postButton }));

    expect(await screen.findByText("Can I toast whole cumin on step 3 first?")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: copy.comments.pinButton }));

    await waitFor(() => {
      const faqMatches = screen.getAllByText("Can I toast whole cumin on step 3 first?");
      expect(faqMatches.length).toBeGreaterThanOrEqual(2);
    });
  });

  it("reconnects SSE with Last-Event-ID, deduplicates IDs, and keeps event order", async () => {
    const received: string[] = [];
    const seenHeaders: Array<string | null> = [];
    let attempt = 0;

    const fakeFetch: typeof fetch = async (_url, init) => {
      attempt += 1;
      const headers = new Headers(init?.headers);
      seenHeaders.push(headers.get("Last-Event-ID"));
      if (attempt === 1) {
        return new Response("id: e1\nevent: notification\ndata: {\"n\":1}\n\n", { status: 200 });
      }
      return new Response(
        "id: e1\nevent: notification\ndata: {\"n\":1}\n\nid: e2\nevent: notification\ndata: {\"n\":2}\n\n",
        { status: 200 },
      );
    };

    const client = new ReconnectableSseClient({
      url: "/api/v1/stream",
      fetchImpl: fakeFetch,
      reconnectDelayMs: 5,
      maxReconnects: 1,
      onEvent: (msg) => received.push(msg.id),
    });

    client.start();
    await waitFor(() => {
      expect(received).toEqual(["e1", "e2"]);
    });
    expect(seenHeaders[0]).toBeNull();
    expect(seenHeaders[1]).toBe("e1");
    client.close();
  });

  it("handles push permission granted, denied, and dismissed plus notification mark-all-read", async () => {
    setMockCurrentUser(MOCK_USERS.viewer);

    const { unmount } = renderWithProviders(
      <NotificationSettingsClient requestPermissionFn={async () => "denied"} />,
    );
    fireEvent.click(await screen.findByRole("button", { name: copy.notifications.enablePush }));
    fireEvent.click(screen.getByRole("button", { name: copy.notifications.explainerConfirm }));
    expect(await screen.findByText(copy.notifications.pushDenied)).toBeInTheDocument();
    unmount();

    const { unmount: unmount2 } = renderWithProviders(
      <NotificationSettingsClient requestPermissionFn={async () => "default"} />,
    );
    fireEvent.click(await screen.findByRole("button", { name: copy.notifications.enablePush }));
    fireEvent.click(screen.getByRole("button", { name: copy.notifications.explainerConfirm }));
    expect(await screen.findByText(copy.notifications.pushDismissed)).toBeInTheDocument();
    unmount2();

    const { unmount: unmount3 } = renderWithProviders(
      <NotificationSettingsClient requestPermissionFn={async () => "granted"} />,
    );
    fireEvent.click(await screen.findByRole("button", { name: copy.notifications.enablePush }));
    fireEvent.click(screen.getByRole("button", { name: copy.notifications.explainerConfirm }));
    expect(await screen.findByText(copy.notifications.pushEnabled)).toBeInTheDocument();
    unmount3();

    renderWithProviders(<NotificationsClient />);
    expect(await screen.findByText(/Chef Zainab replied to your step question/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: copy.notifications.markAllRead }));
    await waitFor(() => {
      expect(screen.getByRole("button", { name: copy.notifications.markAllRead })).toBeDisabled();
    });
  });
});
