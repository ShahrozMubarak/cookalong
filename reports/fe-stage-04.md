# Frontend Stage 4 Report — Authentication Flows (`[SEC]`)

- **Status:** PASS
- **Docs / Versions Checked:** `react-hook-form` `7.93.0`, `@hookform/resolvers` `^5.1.1`, Next.js `15.5.29` (OpenAPI paths verified: `/v1/auth/forgot`, `/v1/auth/reset`, `GET /v1/auth/google/callback`).
- **[NAV]:** Located auth/session handlers and guard routes prior to implementation.

## Built
- Centralized `copy.auth.*` strings in `packages/config/src/copy.ts` and logged `/v1/auth/resend-verification` in `reports/backend-requests.md` (#4).
- Added stateful mock auth endpoints in `apps/web/src/mocks/handlers.ts` (`/v1/auth/{register,verify-email,resend-verification,login,logout,forgot,reset,google/start,google/callback}`, `/v1/me`, `/v1/me/sessions`, `DELETE /v1/me/sessions/:id`, `/v1/recipes/:idOrSlug/save`).
- Implemented Zod schemas (`apps/web/src/features/auth/schemas.ts`), `useIntentReplay`, `AuthGuard`, `UnverifiedGate`, `LoginForm`, `RegisterForm` (with strength meter), `VerifyEmailView`, `ForgotPasswordForm`, `ResetPasswordForm`, `GoogleCallbackView`, and `DevicesSettingsView` (with revoke/sign-out-all).
- Wired `/login`, `/register`, `/verify-email`, `/forgot`, `/reset`, `/auth/google/callback`, `/settings/devices`, `/suspended`, `/feed`, `/studio`, `/mod`, `/admin/{flags,costs,metrics}`.
- Configured Tailwind v4 package scanning (`@source "../../../../packages/ui/src";` in `apps/web/src/app/globals.css`), fixed `getApiErrorResult` in `apps/web/src/lib/errors.ts` and browser origin resolution in `packages/client/src/index.ts`, and added RTL `cleanup()` in `apps/web/vitest.setup.ts`.

## Security (`[SEC]`)
- Cookie-only auth (zero JWTs in `localStorage`/`sessionStorage`; verified in Vitest DOM tests and queued for Playwright browser verification in Checkpoint A).
- `sanitizeReturnTo` enforces same-origin relative redirects; `AuthGuard` enforces role (`creator`, `moderator`, `admin`) and `suspended` routing; generic reset messaging avoids email enumeration.

## Verification
- `corepack pnpm run lint` & `corepack pnpm run typecheck`: PASS across all 5 workspace packages.
- `corepack pnpm run test`: `packages/ui` `4/4` PASS; `apps/web` `25/25` PASS across 4 test files (including `auth.test.tsx`).
- `corepack pnpm run build`: PASS (`50/50` static pages).
- `[BROWSER]`: Verified `/login` wrong-password inline error, valid login -> `/feed`, `/settings/devices`, and mobile (`390x844`) `/register` password strength indicator (`0` console errors); [mobile.png](./screens/stage-04/mobile.png). (`localStorage`/`sessionStorage` browser eval was unsupported in the sandboxed webview runner; Playwright will verify directly at Checkpoint A.)

## Blocked Items / Backend Requests
- Logged `#4`: `POST /v1/auth/resend-verification` in `reports/backend-requests.md` (using MSW mock fallback).
