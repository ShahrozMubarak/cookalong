# Cookalong Testing Guide

## 1. Unit & Component Tests (Vitest + RTL)

Configuration (`apps/web/vitest.config.ts`) runs jsdom suites with `maxWorkers: 2`, `testTimeout: 15000`, and MSW Node handlers (`apps/web/src/mocks/server.ts`).

```bash
cd cookalong-web
corepack pnpm test
```

Single feature test example:
```bash
corepack pnpm --filter @cookalong/web exec vitest run src/features/dawat/dawat.test.tsx
```

## 2. End-to-End Tests (Playwright)

Configuration (`apps/web/playwright.config.ts`) boots Next.js in production or mock mode on `http://127.0.0.1:3001` across two Chromium projects (`channel: "chrome"`, `workers: 1`):
- `desktop`: `1440x900`
- `mobile`: `390x844` with `hasTouch: true`

Run the entire Playwright regression suite (Checkpoints A–E and Stages 6–24):
```bash
cd cookalong-web
corepack pnpm --filter @cookalong/web exec playwright test
```

Run an individual stage or checkpoint spec:
```bash
corepack pnpm --filter @cookalong/web exec playwright test tests/e2e/checkpoint-e.spec.ts
```

## 3. MSW Mock Scenarios

When `NEXT_PUBLIC_API_MODE=mock`:
- Query flags simulate fault modes in tests and manual QA: `?mock=slow`, `?mock=offline`, `?mock=errors`, `?mock=quota`, and `?empty=1`.
- Test session roles switch via the `rv_session` cookie (`mock-viewer`, `mock-creator`, `mock-moderator`, `mock-admin`), defaulting all passwords in mock handlers to `Password123!`.

## 4. Accessibility & Security Audits

- Every checkpoint spec (`checkpoint-a` through `checkpoint-e`) scans covered routes using `@axe-core/playwright` (`wcag2a`, `wcag2aa`) asserting zero serious or critical violations across both `desktop` and `mobile` viewports.
- Stage 24 (`hardening.test.tsx` & `stage-24-hardening.spec.ts`) verifies CSP headers, zero `securitypolicyviolation` events, inert XSS rendering, open-redirect blocking on `returnTo`, RTL/emoji text layout, offline/online flapping, multi-tab cooking resume, and `401` session expiration handling.

## 5. Live Backend Execution

When the Docker backend is running on `http://127.0.0.1:3000` with `AI_MODE=mock`:
```bash
export NEXT_PUBLIC_API_MODE=live
export API_PROXY_TARGET=http://127.0.0.1:3000
corepack pnpm build
corepack pnpm --filter @cookalong/web exec playwright test
```
