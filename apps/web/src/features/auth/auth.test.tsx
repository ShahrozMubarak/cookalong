import "@testing-library/jest-dom/vitest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { copy } from "@cookalong/config";
import { ToastProvider } from "@cookalong/ui";
import { saveIntent } from "@/lib/intent";
import { resetMockState } from "@/mocks/handlers";
import { AuthGuard } from "./components/AuthGuard";
import { GoogleCallbackView } from "./components/GoogleCallbackView";
import { LoginForm } from "./components/LoginForm";
import { RegisterForm } from "./components/RegisterForm";
import { ResetPasswordForm } from "./components/ResetPasswordForm";
import { VerifyEmailView } from "./components/VerifyEmailView";

const mockReplace = vi.fn();
const mockPush = vi.fn();
let mockSearchParams = new URLSearchParams();
let mockPathname = "/login";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mockReplace, push: mockPush }),
  useSearchParams: () => mockSearchParams,
  usePathname: () => mockPathname,
}));

function renderWithProviders(ui: React.ReactNode) {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={qc}>
      <ToastProvider>{ui}</ToastProvider>
    </QueryClientProvider>,
  );
}

describe("Stage 4: Google-only Authentication flows & [SEC] checks", () => {
  beforeEach(() => {
    resetMockState();
    mockReplace.mockReset();
    mockPush.mockReset();
    mockSearchParams = new URLSearchParams();
    mockPathname = "/login";
    window.localStorage.clear();
    window.sessionStorage.clear();
    document.cookie = "rv_session=; path=/; max-age=0";
  });

  it("renders Google-only Sign-In on LoginForm and RegisterForm with no email or password fields", () => {
    const { unmount } = renderWithProviders(<LoginForm />);
    expect(screen.getByRole("button", { name: copy.auth.googleCta })).toBeInTheDocument();
    expect(screen.queryByLabelText(/email/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/password/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/handle|name/i)).not.toBeInTheDocument();
    expect(screen.queryByText(copy.auth.forgotLink)).not.toBeInTheDocument();
    unmount();

    renderWithProviders(<RegisterForm />);
    expect(screen.getByRole("button", { name: copy.auth.googleCta })).toBeInTheDocument();
    expect(screen.queryByLabelText(/email/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/password/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/handle|name/i)).not.toBeInTheDocument();
  });

  it("triggers Google OAuth start, completes callback with safe returnTo, and keeps tokens out of web storage", async () => {
    mockSearchParams = new URLSearchParams("returnTo=/saved");
    const { unmount } = renderWithProviders(<LoginForm />);

    fireEvent.click(screen.getByRole("button", { name: copy.auth.googleCta }));
    await waitFor(() =>
      expect(mockPush).toHaveBeenCalledWith("/auth/google/callback?code=ok&state=mock-pkce"),
    );
    unmount();

    mockSearchParams = new URLSearchParams("code=ok&state=mock-pkce");
    renderWithProviders(<GoogleCallbackView />);
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith("/saved"));

    // [SEC] Zero tokens stored in localStorage or sessionStorage
    expect(JSON.stringify(window.localStorage)).not.toMatch(/token|rv_session|bearer/i);
    expect(JSON.stringify(window.sessionStorage)).not.toMatch(/token|rv_session|bearer/i);
  });

  it("blocks open-redirect returnTo during Google OAuth and replays pending intent safely", async () => {
    saveIntent({
      action: "save",
      payload: { recipeId: "20000000-0000-4000-8000-000000000001" },
      returnTo: "https://evil.com/phish",
    });
    mockSearchParams = new URLSearchParams("returnTo=//evil.com/steal");
    const { unmount } = renderWithProviders(<LoginForm />);

    fireEvent.click(screen.getByRole("button", { name: copy.auth.googleCta }));
    await waitFor(() =>
      expect(mockPush).toHaveBeenCalledWith("/auth/google/callback?code=ok&state=mock-pkce"),
    );
    unmount();

    mockSearchParams = new URLSearchParams("code=ok&state=mock-pkce");
    renderWithProviders(<GoogleCallbackView />);
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith("/feed"));
    expect(mockReplace).not.toHaveBeenCalledWith(expect.stringContaining("evil.com"));
  });

  it("handles Google callback errors, verify/reset views, and role guard rejection", async () => {
    mockSearchParams = new URLSearchParams("code=conflict&state=mock");
    const { unmount } = renderWithProviders(<GoogleCallbackView />);
    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent(/already exists/i),
    );
    unmount();

    mockSearchParams = new URLSearchParams("error=access_denied");
    const { unmount: unmountCancelled } = renderWithProviders(<GoogleCallbackView />);
    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent(/cancelled/i),
    );
    unmountCancelled();

    mockSearchParams = new URLSearchParams("token=valid-mock-token");
    const { unmount: unmountVerify } = renderWithProviders(<VerifyEmailView />);
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith("/feed"));
    unmountVerify();

    // Reset mock session so AuthGuard tests an unauthenticated visitor
    resetMockState();
    mockReplace.mockReset();

    mockSearchParams = new URLSearchParams("token=expired");
    const { unmount: unmountReset } = renderWithProviders(<ResetPasswordForm />);
    fireEvent.change(screen.getByLabelText("New password"), {
      target: { value: "NewStrongPass123!" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save new password" }));
    await waitFor(() =>
      expect(screen.getByText(/invalid or expired/i)).toBeInTheDocument(),
    );
    unmountReset();

    // Role guard rejects unauthenticated user with redirect to /login?returnTo=...
    mockPathname = "/studio";
    renderWithProviders(
      <AuthGuard allowedRoles={["creator"]}>
        <div>Secret Studio</div>
      </AuthGuard>,
    );
    await waitFor(() =>
      expect(mockReplace).toHaveBeenCalledWith("/login?returnTo=%2Fstudio"),
    );
    expect(screen.queryByText("Secret Studio")).not.toBeInTheDocument();
  });
});
