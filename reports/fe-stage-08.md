# Frontend Stage 8 Report — Cooking Mode Core UI, Session Sync, Timers & Wake Lock

**Date:** 2026-12-07
**Status:** Complete & Verified
**Brand Constant:** `BRAND_NAME` (`Cookalong`)

## 1. Summary of Changes
- **Cooking domain helpers (`apps/web/src/lib/cooking/`):**
  - `timers.ts`: `StepTimer` model, remaining-time calculation, `mm:ss` / `hh:mm:ss` formatting, Web Audio alarm chime fallback, and optional Web Notifications trigger.
  - `wakeLock.ts`: Screen Wake Lock controller (`navigator.wakeLock.request("screen")`) with visibility re-acquire and defensive `.release()` teardown.
  - `sessionSync.ts`: Debounced + step-change `PUT /v1/cooking-sessions/:id` sync, `POST /v1/cooking-sessions` bootstrap/resume, `POST /v1/cooking-sessions/:id/complete`, and offline queue fallback.
  - `index.ts`: Barrel export.
- **Cooking mode UI (`apps/web/src/features/cooking/` & `apps/web/src/app/cook/[recipeId]/page.tsx`):**
  - `program.ts`: Builds per-step timeline segments, captions/word-timestamp lookup, media keyframes, and cue markers from `RecipeDetail` + `/transcript`.
  - `components/CookingDialogs.tsx`: Step jump drawer/dialog and end-of-cook confirmation dialog.
  - `components/CookingModeClient.tsx`: Full-screen distraction-free mobile-first cooking surface (`Back`, step progress, synchronized image stage with manual `<` / `>` photo scrub and return-to-sync, active step text & live word-highlighted transcript, persistent per-step timers with `+1m` / pause / reset / dismiss, `0.75x–1.5x` speed, Play/Pause/Prev/Next transport, `Exit` / `Finish` flow, wake lock & keyboard shortcuts, and Stage 8 completion skeleton ready for Stage 9).
- **Shell & Mocks & Copy:**
  - `packages/config/src/copy.ts`: Added `copy.cooking.*` strings.
  - `apps/web/src/mocks/handlers.ts`: Added `POST /v1/cooking-sessions`, `GET/PUT /v1/cooking-sessions/:id`, `POST /v1/cooking-sessions/:id/complete`, and `GET /v1/recipes/:idOrSlug/transcript`.
  - `apps/web/src/components/AppShell.tsx`: Mini-player bar renders active running `cookingStore.timers`.

## 2. Verification Results
- `corepack pnpm lint` — PASS (0 errors)
- `corepack pnpm typecheck` — PASS (all 5 workspace packages)
- `corepack pnpm test` — PASS (`packages/ui`: 4/4; `apps/web`: 10 test files, 52/52 tests incl. `cooking.test.ts` 4/4 and `cooking-ui.test.tsx` 2/2, 0 unhandled errors)
- `corepack pnpm --filter @cookalong/web build` — PASS (51 routes incl. `ƒ /cook/[recipeId]`)
- Playwright (`apps/web/tests/e2e/stage-08-cooking.spec.ts`, `channel: "chrome"`):
  - Desktop (`1440x900`) & Mobile (`390x844` touch) — 2/2 PASS
  - Screenshots saved to `reports/screens/stage-08/desktop.png` (42K) and `reports/screens/stage-08/mobile.png` (33K).

## 3. Notes & Next Step
- Stage 9 adds Ingredients sheet, interactive sound cues (ducking voice), `[Oh no]` Rescue sheet, `[Ask]` Step Q&A sheet, auto-advance timing rules, Text size control, progressive Voice control, and the full Cooking Completion screen.
