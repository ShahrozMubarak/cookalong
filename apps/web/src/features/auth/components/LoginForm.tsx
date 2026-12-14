"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { BookMarked, Headphones, Loader2, Mic } from "lucide-react";
import { copy, ROUTES } from "@cookalong/config";
import { getApiClient } from "@/lib/api";
import { getApiErrorResult } from "@/lib/errors";
import { sanitizeReturnTo } from "@/lib/intent";

export const OAUTH_RETURN_TO_STORAGE_KEY = "cookalong.oauthReturnTo.v1";

function BrandPotMark() {
  return (
    <span
      aria-hidden="true"
      className="inline-grid h-12 w-12 place-items-center rounded-[15px] bg-[var(--accent)] text-[#0B0B0C] shadow-[0_6px_18px_rgba(242,112,92,0.28)]"
    >
      <svg
        viewBox="0 0 32 32"
        width={24}
        height={24}
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path
          d="M4 17h24l-1.5 8a4 4 0 0 1-4 3H9.5a4 4 0 0 1-4-3Z"
          fill="currentColor"
          stroke="none"
        />
        <path d="M2 17.5h28M6 13.7h20M10 9V6m6 3V2m6 7V5" />
      </svg>
    </span>
  );
}

export function GoogleMark({ size = 20 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" className="shrink-0">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.55-.2-2.27H12v4.3h6.44a5.5 5.5 0 0 1-2.39 3.61v3h3.87c2.26-2.08 3.57-5.15 3.57-8.64Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.94-2.91l-3.87-3c-1.07.72-2.44 1.15-4.07 1.15-3.13 0-5.78-2.11-6.73-4.95H1.28v3.1A12 12 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.29A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.56.37-2.29V6.61H1.28A12 12 0 0 0 0 12c0 1.94.46 3.77 1.28 5.39l3.99-3.1Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.76c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.61l3.99 3.1c.95-2.84 3.6-4.95 6.73-4.95Z"
      />
    </svg>
  );
}

const VALUE_BULLETS = [
  {
    icon: Headphones,
    bgClass: "bg-[var(--blush)] text-[color:var(--blush-text,var(--ink))]",
    title: "Hands-free voice steps",
    body: "Follow spoken cues and kitchen timers without touching your screen.",
  },
  {
    icon: BookMarked,
    bgClass: "bg-[var(--basil,var(--sage))] text-[color:var(--basil-text,var(--ink))]",
    title: "Save cookbooks & shopping lists",
    body: "Sync favorite dishes, offline packs, and grocery runs across devices.",
  },
  {
    icon: Mic,
    bgClass: "bg-[var(--butter)] text-[color:var(--butter-text,var(--ink))]",
    title: "Record your family recipes",
    body: "Capture real home cooks and heirloom voices in Creator Studio.",
  },
] as const;

export function LoginForm({ mode = "login" }: { mode?: "login" | "register" }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [googleBusy, setGoogleBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function onGoogleStart() {
    setErrorMsg(null);
    setGoogleBusy(true);
    try {
      const rawReturnTo = searchParams.get("returnTo");
      if (rawReturnTo && typeof window !== "undefined") {
        const safeDest = sanitizeReturnTo(rawReturnTo, "");
        try {
          if (safeDest) {
            window.sessionStorage.setItem(OAUTH_RETURN_TO_STORAGE_KEY, safeDest);
          } else {
            window.sessionStorage.removeItem(OAUTH_RETURN_TO_STORAGE_KEY);
          }
        } catch {
          // Ignore storage failures in restricted browsers
        }
      }

      const api = getApiClient();
      const res = await api.GET("/v1/auth/google/start");
      const mapped = getApiErrorResult(res as { error?: unknown; response?: Response });
      if (mapped) {
        setErrorMsg(mapped.message);
        return;
      }

      const url = (res.data as { url?: string } | undefined)?.url;
      if (url && /^https?:\/\//i.test(url)) {
        window.location.assign(url);
        return;
      }

      const nextPath = sanitizeReturnTo(url, "/auth/google/callback?code=ok&state=mock");
      router.push(nextPath);
    } catch {
      setErrorMsg(copy.errors.offline);
    } finally {
      setGoogleBusy(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-[calc(100vh-14rem)] w-full max-w-[460px] flex-col items-center justify-center py-6 sm:py-10">
      <section className="w-full rounded-[32px] border-[1.5px] border-[var(--border)] bg-[var(--surface)] p-6 shadow-[var(--shadow-float)] sm:p-9">
        <div className="space-y-6">
          {/* Brand + Badge */}
          <div className="flex items-center justify-between gap-3">
            <BrandPotMark />
            <span className="inline-flex items-center rounded-full border border-[var(--border)] bg-[var(--cream)] px-3.5 py-1 text-xs font-bold text-[color:var(--ink,var(--text))]">
              {mode === "register" ? "Free kitchen account" : "Voice-first cooking"}
            </span>
          </div>

          {/* Headline */}
          <header className="space-y-2.5">
            <h1 className="text-[clamp(1.75rem,3.6vw,2.25rem)] font-extrabold leading-[1.08] tracking-[-0.035em] text-[color:var(--ink,var(--text))] text-balance">
              Cook with{" "}
              <span className="text-[color:var(--accent-text,var(--accent))]">voice</span>, hands
              free
            </h1>
            <p className="text-[15px] leading-relaxed font-medium text-[color:var(--ink-muted,var(--text))]">
              {mode === "register"
                ? `Join ${copy.brandName} in one tap with Google to start cooking and saving recipes.`
                : `Sign in to ${copy.brandName} with Google to pick up right where your kitchen left off.`}
            </p>
          </header>

          {/* 3 Icon-Led Value Bullets */}
          <ul className="space-y-3" aria-label="What you unlock with Cookalong">
            {VALUE_BULLETS.map((item) => {
              const Icon = item.icon;
              return (
                <li
                  key={item.title}
                  className="flex items-start gap-3.5 rounded-2xl border border-[var(--border)] bg-[var(--surface-2)] p-3.5"
                >
                  <span
                    aria-hidden="true"
                    className={`mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${item.bgClass}`}
                  >
                    <Icon strokeWidth={2.1} className="h-[18px] w-[18px]" />
                  </span>
                  <div className="min-w-0 space-y-0.5">
                    <div className="text-sm font-bold text-[color:var(--ink,var(--text))]">
                      {item.title}
                    </div>
                    <p className="text-xs leading-relaxed text-[color:var(--ink-muted,var(--text))]">
                      {item.body}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>

          {/* Error Alert */}
          {errorMsg ? (
            <div
              role="alert"
              className="rounded-2xl border border-[var(--accent)]/45 bg-[var(--blush)] px-4 py-3 text-sm font-semibold text-[color:var(--blush-text,var(--ink))]"
            >
              {errorMsg}
            </div>
          ) : null}

          {/* Primary Google-Only CTA */}
          <div className="space-y-3 pt-1">
            <button
              type="button"
              onClick={onGoogleStart}
              disabled={googleBusy}
              className="inline-flex min-h-[52px] w-full items-center justify-center gap-3 rounded-full border-[1.5px] border-[var(--border-strong)] bg-[var(--ink)] px-6 py-3 text-[15px] font-bold tracking-[-0.01em] text-[color:var(--ink-inverse,var(--text-inverse))] shadow-[0_8px_22px_rgba(0,0,0,0.12)] transition-all duration-150 hover:opacity-92 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-60"
            >
              {googleBusy ? (
                <>
                  <Loader2 aria-hidden="true" className="h-5 w-5 animate-spin" />
                  <span>Connecting to Google...</span>
                </>
              ) : (
                <>
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-white shadow-xs">
                    <GoogleMark size={17} />
                  </span>
                  <span>{copy.auth.googleCta}</span>
                </>
              )}
            </button>

            <p className="text-center text-xs font-medium text-[color:var(--ink-muted,var(--text))]">
              Passwordless Google sign-in. By continuing, you agree to our{" "}
              <Link href={ROUTES.terms} className="underline hover:opacity-80">
                Terms
              </Link>{" "}
              and{" "}
              <Link href={ROUTES.privacy} className="underline hover:opacity-80">
                Privacy Policy
              </Link>
              .
            </p>
          </div>
        </div>
      </section>

      <div className="mt-5 text-center text-sm font-semibold text-[color:var(--ink-muted,var(--text))]">
        <Link href={ROUTES.explore} className="underline underline-offset-4 hover:opacity-80">
          Keep browsing recipes without signing in
        </Link>
      </div>
    </main>
  );
}
