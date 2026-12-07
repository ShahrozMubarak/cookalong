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

describe("Stage 4: Authentication flows & [SEC] checks", () => {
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

  it("completes register -> verify email and keeps auth tokens out of web storage", async () => {
    renderWithProviders(<RegisterForm />);
    fireEvent.change(screen.getByLabelText("Email"), {
      target: { value: "fresh@cookalong.test" },
    });
    fireEvent.change(screen.getByLabelText("Handle"), {
      target: { value: "fresh_cook" },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "StrongPass123!" },
    });
    expect(screen.getByText(/Password strength: strong/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: copy.auth.registerTitle }));
    await waitFor(() => expect(mockPush).toHaveBeenCalledWith("/verify-email?sent=1"));

    mockSearchParams = new URLSearchParams("token=valid-mock-token");
    renderWithProviders(<VerifyEmailView />);
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith("/feed"));

    // [SEC] Zero tokens stored in localStorage or sessionStorage
    expect(JSON.stringify(window.localStorage)).not.toMatch(/token|rv_session|bearer/i);
    expect(JSON.stringify(window.sessionStorage)).not.toMatch(/token|rv_session|bearer/i);
  });

  it("shows identical generic errors on bad login / lockout and blocks open-redirect returnTo", async () => {
    mockSearchParams = new URLSearchParams("returnTo=//evil.com/steal");
    renderWithProviders(<LoginForm />);

    // Trigger 5 failed attempts with wrong password -> generic error then 429 lockout
    fireEvent.change(screen.getByLabelText("Email"), {
      target: { value: "viewer@cookalong.test" },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "wrong-password" },
    });

    for (let i = 0; i < 5; i++) {
      const btn = await screen.findByRole("button", { name: copy.auth.loginTitle });
      fireEvent.click(btn);
      await waitFor(() =>
        expect(screen.getByRole("alert")).toHaveTextContent(copy.auth.genericAuthFailure),
      );
    }

    fireEvent.click(screen.getByRole("button", { name: copy.auth.loginTitle }));
    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent(copy.auth.genericLockout),
    );

    // Log in with another valid account + saved intent + open-redirect returnTo
    saveIntent({
      action: "save",
      payload: { recipeId: "20000000-0000-4000-8000-000000000001" },
      returnTo: "https://evil.com/phish",
    });
    mockSearchParams = new URLSearchParams("returnTo=//evil.com/steal");
    renderWithProviders(<LoginForm />);
    const emailInputs = screen.getAllByLabelText("Email");
    const pwInputs = screen.getAllByLabelText("Password");
    fireEvent.change(emailInputs.at(-1)!, { target: { value: "creator@cookalong.test" } });
    fireEvent.change(pwInputs.at(-1)!, { target: { value: "Password123!" } });
    fireEvent.click(screen.getAllByRole("button", { name: copy.auth.loginTitle }).at(-1)!);

    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith("/feed"));
    expect(mockReplace).not.toHaveBeenCalledWith(expect.stringContaining("evil.com"));
  });

  it("handles Google callback errors, expired reset links, and role guard rejection", async () => {
    mockSearchParams = new URLSearchParams("code=conflict&state=mock");
    renderWithProviders(<GoogleCallbackView />);
    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent(/already exists/i),
    );

    mockSearchParams = new URLSearchParams("token=expired");
    renderWithProviders(<ResetPasswordForm />);
    fireEvent.change(screen.getByLabelText("New password"), {
      target: { value: "NewStrongPass123!" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save new password" }));
    await waitFor(() =>
      expect(screen.getByText(/invalid or expired/i)).toBeInTheDocument(),
    );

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
