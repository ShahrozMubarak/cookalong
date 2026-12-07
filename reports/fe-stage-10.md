# Frontend Stage 10 Report — Offline Downloads, Range-Capable SW & `/downloads`

**Date:** 2026-12-07
**Status:** Complete & Verified
**Brand Constant:** `BRAND_NAME` (`Cookalong`)

## 1. Summary of Changes & Docs Checked
- **Context7 Docs Checked:** `dexie@4.4.7` (`EntityTable`, TypeScript subclassing, `bulkDelete`) and `serwist@9.6.0` (`CacheFirst`, `StaleWhileRevalidate`, custom `fetch` listener + `@serwist/next` config).
- **Range-Capable Service Worker & Caching (`apps/web/src/lib/offline/range.ts`, `apps/web/src/sw/sw.ts`, `apps/web/next.config.ts`):**
  - `parseByteRange` & `createRangeResponse`: handles single-byte, open-end, and suffix `Range` headers (`206 Partial Content` + `Content-Range` + `Accept-Ranges: bytes`, `416 Range Not Satisfiable`, `200` full fallback).
  - Updated `sw.ts`: intercepts Range / audio / cached `/fixtures/*` requests via `OFFLINE_MEDIA_CACHE`, provides normalized HTML offline fallbacks (`ignoreVary: true`) for `/cook/*` and `/downloads`, caches whitelisted public recipe JSONs (`/api/v1/recipes/:id` & `/api/v1/explore`), and excludes non-whitelisted `/api/` routes from `@serwist/next`'s `defaultCache`.
  - Updated `next.config.ts` with `cacheOnNavigation: false` and `reloadOnOnline: false` so reconnecting does not disrupt mid-cook state or reload over pending outbox syncs.
  - Updated `PwaRuntime.tsx` so `controllerchange` reloads only when `updateRequested` is triggered by the user and never offline.
- **Dexie v4 Store & Download Manager (`apps/web/src/lib/offline/{db,hash,manager,index}.ts`):**
  - `CookalongOfflineDb` (`"cookalong_offline"`): `packs` and `outbox` stores with SSR/Node in-memory adapter fallback.
  - `sha256Hex`: SubtleCrypto verification against offline manifest SHA-256 digests (`step-sample.wav`: `6ed709be54017653c6b25f203b641da044248498d3a909113aa0fa10a99a4648`).
  - `OfflineDownloadManager`: download with progress, cancel via `AbortController`, resume skipping already-verified assets, automatic delete + retry on checksum mismatch, `QuotaExceededError` error classification, first-download `navigator.storage.persist()`, safe version update preserving ready packs on failure, `checkForUpdates()`, and 7-day-pruned outbox replay (`POST /v1/offline/events` + `Idempotency-Key` mutations).
- **UI & Mocks (`DownloadsClient.tsx`, `OfflineCookingFallback.tsx`, `RecipeSheets.tsx`, `useRecipePageData.ts`, `CookingModeClient.tsx`, `handlers.ts`):**
  - Built `/downloads` manager (storage meter, persistent storage trigger, iOS non-standalone install hint, Lite/Standard tier switch, Update/Update all, Remove/Remove all, Cook offline link).
  - Wired `/r/[slug]` download sheet progress/cancel/quota error link and `/cook/[recipeId]` offline pack hydration + outbox queueing.
  - Added MSW handlers for `/offline-pack`, `/offline/check`, `/offline/downloads`, and `/offline/events`.

## 2. Verification Results
- `corepack pnpm lint` — PASS (0 errors, 0 warnings)
- `corepack pnpm typecheck` — PASS (all 5 workspace packages)
- `corepack pnpm test` — PASS (`packages/ui`: 4/4; `apps/web`: 11 test files, 59/59 tests incl. `offline.test.ts` 4/4)
- `corepack pnpm --filter @cookalong/web build` — PASS (51 routes, `sw.js` bundled)
- Playwright (`apps/web/tests/e2e/stage-10-offline.spec.ts`, `channel: "chrome"`):
  - Desktop (`1440x900`, 3.1s) & Mobile (`390x844` touch, 2.9s) — 2/2 PASS
  - Verified online Standard download -> `/downloads` Ready card -> `context.setOffline(true)` -> `Range: bytes=0-1023` returns HTTP `206` (`Content-Range: bytes 0-1023/80044`) -> offline navigation & full offline browser reload on `/cook/[id]` -> step advance -> reconnect outbox sync to `/v1/offline/events`.
  - Screenshots saved to `reports/screens/stage-10/desktop.png` (47K) and `reports/screens/stage-10/mobile.png` (38K).

## 3. Notes & Next Step
- Checkpoint B runs full cumulative regression (Checkpoint A + B1–B9 + `@axe-core/playwright`) and produces `reports/FE_CHECKPOINT_B.md`.
