# Frontend Checkpoint A Report (Stages 1 to 5)

- **Overall Status:** PASS
- **Mode:** Mock (`NEXT_PUBLIC_API_MODE=mock`) — live Docker backend run starts at Checkpoint B per Section 15.4.
- **Playwright Projects:** `desktop` (`1440x900`) and `mobile` (`390x844`, `hasTouch: true`, `isMobile: true`), executed against `next start -p 3001` via local Google Chrome `158.0.8127.108` (`channel: "chrome"`).

## Build, Static Checks & Unit Suites

| Check | Command | Result | Evidence |
|---|---|---|---|
| Frozen install | `corepack pnpm install --frozen-lockfile` | PASS | Lockfile up to date |
| OpenAPI codegen reproducibility | `corepack pnpm run gen:api && git diff --exit-code packages/client/src/schema.d.ts` | PASS | `openapi-typescript 7.13.0`, `160` paths / `191` ops, zero diff |
| ESLint | `corepack pnpm run lint` | PASS | Zero errors/warnings across all 5 packages |
| TypeScript | `corepack pnpm run typecheck` | PASS | All 5 packages (`config`, `client`, `ui`, `web`, root) clean |
| Unit & Component Tests | `corepack pnpm run test` | PASS | `packages/ui` `4/4`; `apps/web` `6` files, `34/34` |
| Production Build + SW | `corepack pnpm run build` | PASS | `50/50` static pages, `105 kB` shared First Load JS (`109 kB` on `/`), Serwist emitted `public/sw.js` |
| E2E + Axe Accessibility | `corepack pnpm run test:e2e` | PASS | `10/10` Playwright tests (`desktop` + `mobile`) + WCAG 2A/2AA Axe scan |

## Scenario Matrix (`A1`–`A8`)

| Feature | Test | Result | Evidence | Fix |
|---|---|---|---|---|
| A1: Boot, mock API, OpenAPI client | `checkpoint-a.spec.ts` (`A1 & A6`), `api.test.ts` (`3/3`), `gen:api` | PASS | `/manifest.webmanifest` returns HTTP 200 (`name: "Cookalong"`); `160` OpenAPI paths reproducible with zero diff | Added app `icon.svg` metadata link in `layout.tsx` to prevent favicon 404s |
| A2: Landing routing, 20x unmount, reduced-motion | `checkpoint-a.spec.ts` (`A2`), `landing.test.ts` (`3/3`) | PASS | `/` renders `Cookalong`; repeated `/` <-> `/explore` navigation + `reducedMotion: "reduce"` pass with zero page errors (`desktop-landing.png`, `mobile-landing.png`) | Preserved `apps/landing` untouched behind `adapter.js` + `scoped.css` |
| A3: Route guards & role checks | `checkpoint-a.spec.ts` (`A3 & A4`), `auth.test.tsx` (`3/3`) | PASS | Guest `/feed` & `/studio` redirect to `/login?returnTo=...`; viewer on `/studio` & `/admin/flags` renders `You do not have permission to view this page.` | Added `prefetch={false}` on protected shell `<Link>` targets + `router.refresh()` on auth transitions so Next Router Cache never replays stale guest redirects |
| A4: Auth flows, generic errors, cookie-only storage | `checkpoint-a.spec.ts` (`A3 & A4`), `auth.test.tsx` (`3/3`) | PASS | Wrong password shows generic error; login -> `/feed`; `/settings/devices` -> sign out everywhere -> `/login`; Google callback -> `/feed`; `localStorage` & `sessionStorage` verified free of JWT/bearer/access/refresh tokens (`desktop-login.png`, `mobile-login.png`) | Added `syncMockSessionCookie` so browser MSW sessions mirror `rv_session` for Next middleware (`live` mode uses backend HTTP-only `Set-Cookie`) |
| A5: Unified API error mapper | `errors.test.ts` (`16/16`) | PASS | Verified `401`, `403`, `404`, `409`, `413`, `422` field errors, `429` + `Retry-After`, `503`, offline, & zero raw secret leaks | Added `getApiErrorResult` helper for `openapi-fetch` responses |
| A6: Responsive AppShell & global search | `checkpoint-a.spec.ts` (`A1 & A6`), `AppShell.test.tsx` (`4/4`) | PASS | Desktop top bar & mobile 5-tab bar verified at `1440x900` / `390x844`; `"Chicken"` -> `"Lahori Chicken Karahi"`; offline/SW/unverified/install banners & mini-player tested (`desktop-explore.png`, `mobile-explore.png`) | Deduplicated `<aside>`/`<nav>` `aria-label` and added ARIA `combobox` role on global search |
| A7: PWA installability, SW precache, `/offline` fallback, update guard | `checkpoint-a.spec.ts` (`A7`), `AppShell.test.tsx` (`swUpdateWaiting` suppressed while cooking/recording) | PASS | `public/sw.js` controls `/explore?pwa=1`; under `context.setOffline(true)` uncached `/about` renders `/offline` fallback (`"You are offline"` + `"View downloads"`) (`desktop-offline.png`, `mobile-offline.png`) | Fixed `PwaRuntime` `controllerchange` to only reload when replacing an existing controller (`hadController`), plus `?pwa=1` MSW bypass so `/sw.js` owns `/` |
| A8: Analytics batching, offline IDB persistence, 7d prune, consent | `analytics.test.ts` (`5/5`) | PASS | Verified batch flush at `batchSize`, rapid-navigation dedupe, `7`-day expiry pruning, `sendBeacon` on `pagehide`, failed-network retention, and consent revocation | Mapped Section 11 events to OpenAPI `/v1/events` contract |

## Accessibility & Lighthouse Audits

- **Axe (`@axe-core/playwright`, WCAG 2A/2AA)** across `/`, `/explore`, `/login`, `/register`, `/how-it-works`, `/offline` on both `desktop` (`1440x900`) and `mobile` (`390x844`): **PASS — 0 `serious` or `critical` violations** (`2/2` Playwright Axe runs green).
- **Mobile Lighthouse (`chrome-devtools` MCP `lighthouse_audit`, `device: "mobile"`):**
  - `/` (Landing): Accessibility `96`, Best Practices `96`, SEO `100`, Agentic Browsing `100`.
    - Flagged `target-size` (24x24px touch target) on the 5 untouched `apps/landing` `.chapter-nav > a` dots (`17x32px`) and `errors-in-console` (single expected guest `401` on `GET /api/v1/me`).
  - `/explore`: Accessibility `100`, Best Practices `96`, SEO `100`, Agentic Browsing `100`.
    - Flagged `errors-in-console` only (single expected guest `401` on `GET /api/v1/me`).
  - Note: `chrome-devtools` `lighthouse_audit` omits Performance score; bundle baseline verified at `105 kB` shared First Load JS (`109 kB` on `/`).

## Screenshots (`reports/screens/checkpoint-a/`)
- [desktop-landing.png](./screens/checkpoint-a/desktop-landing.png) · [mobile-landing.png](./screens/checkpoint-a/mobile-landing.png)
- [desktop-explore.png](./screens/checkpoint-a/desktop-explore.png) · [mobile-explore.png](./screens/checkpoint-a/mobile-explore.png)
- [desktop-login.png](./screens/checkpoint-a/desktop-login.png) · [mobile-login.png](./screens/checkpoint-a/mobile-login.png)
- [desktop-offline.png](./screens/checkpoint-a/desktop-offline.png) · [mobile-offline.png](./screens/checkpoint-a/mobile-offline.png)

## Known Issues & Honest Gaps
1. **macOS 13 Playwright bundled Chromium:** `playwright@1.65.2` does not support installing bundled Chromium on macOS `13.7.8` (`mac13`), so `playwright.config.ts` targets the locally installed Google Chrome (`channel: "chrome"`).
2. **Guest `401` console warning & `[WebServer]` proxy message in `?pwa=1` test:** Unauthenticated pages probe `GET /api/v1/me` which returns HTTP `401`, triggering Chrome's built-in resource console log (`status of 401`). During the Playwright `?pwa=1` SW-only test where MSW is bypassed, `GET /api/v1/me` hits the Next `/api/v1` proxy without a live backend on port `3000` (logged on server stderr; UI degrades gracefully to guest state).
3. **Landing `.chapter-nav` touch target in Lighthouse:** Untouched `apps/landing` scene chapter dots (`17x32px`) score `96` instead of `100` on `/` mobile Accessibility; deferred unless authorized under Section 1.1.
4. **Pending backend contracts (`reports/backend-requests.md` `#1`–`#5`):** `#4` (`POST /v1/auth/resend-verification`) and `#5` (extra Section 11 analytics kinds + `anon_id`/`step_position`) remain mocked/mapped locally until added to `recipevoice-api`.
5. **Registration -> email verification Playwright round-trip:** Covered end-to-end in `auth.test.tsx`; Playwright tested login/wrong-password/guards/devices/logout/Google callback directly.
