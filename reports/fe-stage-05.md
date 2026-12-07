# Frontend Stage 5 Report — App Shell, PWA Baseline & Analytics Client

- **Status:** PASS
- **Docs / Versions Checked (`context7`):** `dexie` `4.4.7` (`EntityTable`, `bulkDelete`, `below`), `@serwist/next` `9.6.0` & `serwist` `9.6.0` (`withSerwistInit`, `register: false`, `Serwist`, `fallbacks` -> `/offline`).
- **[NAV]:** Indexed `cookalong-web` with `repomap` (`141` files, `374` symbols).

## Built
- Centralized `copy.shell.*`, `copy.accountMenu.*`, and `copy.staticPages.*` in `packages/config/src/copy.ts`; logged `#5` (`/v1/events` extra Section 11 event kinds & `anon_id` / `step_position`) in `reports/backend-requests.md`.
- Configured Serwist in `apps/web/next.config.ts` (`swSrc: "src/sw/sw.ts"`, `swDest: "public/sw.js"`, `register: false`) and wrote `apps/web/src/sw/sw.ts` (precache, `/offline` document fallback, `skipWaiting: false`, `SKIP_WAITING` listener); ignored generated `apps/web/public/sw.js*` in `.gitignore`.
- Added PWA assets (`apps/web/public/manifest.webmanifest`, SVG `icon-192.svg`, `icon-512.svg`), wired `manifest` + `themeColor` in `apps/web/src/app/layout.tsx`, and built `PwaRuntime.tsx` (online/offline state, `beforeinstallprompt`, storage estimate, and SW registration / update banner handling).
- Built responsive `AppShell.tsx` (bypassed on `/` and `/cook/*`; desktop top bar, `/` search shortcut, debounced `/v1/search/suggest`, notifications unread badge, creator credits badge, role-gated account `<Menu>`, Studio/Settings/Admin left rails, mobile 5-tab bar, offline/update/unverified/install banners, iOS install sheet, mini-player container).
- Implemented Dexie v4 analytics client (`apps/web/src/lib/analytics/{db.ts,client.ts,index.ts}`) with persisted `anon_id`, per-visit `session_id`, batching (`10s` or `20` events), `sendBeacon` on `pagehide`, 7-day pruning, consent revocation, rapid-nav deduplication, and no personal text.
- Replaced `/how-it-works`, `/about`, `/guidelines`, `/terms`, `/privacy`, `/contact`, and `/offline` placeholders with `StaticDocPage.tsx` and semantic copy.

## Verification
- `corepack pnpm run lint` & `corepack pnpm run typecheck`: PASS (`0` errors across all 5 packages).
- `corepack pnpm run test`: `packages/ui` `4/4` PASS (`0` unhandled errors); `apps/web` `6` test files, `34/34` PASS (`analytics.test.ts` `5/5`, `AppShell.test.tsx` `4/4`).
- `corepack pnpm run build`: PASS (`50/50` static pages, Serwist emitted `public/sw.js` `48K`).
- `[BROWSER]` (`http://127.0.0.1:3001`): verified `1440x900` `/explore` (top bar, search suggestions `"Chicken"` -> `"Lahori Chicken Karahi"` & `"Velvet Butter Chicken"`), `/how-it-works`, `/manifest.webmanifest` (HTTP 200), and `390x844` `/offline` (5 mobile bottom tabs, zero horizontal overflow), `0` console errors, `0` HTTP `>= 400` responses; [mobile.png](./screens/stage-05/mobile.png).

## Blocked Items / Backend Requests
- Logged `#5`: Section 11 event kinds (`impression`, `save`, `like`, `share`, `question`, `sfx_play`, `search`, `search_click`) & optional `anon_id` / `step_position` fields in `reports/backend-requests.md`.
