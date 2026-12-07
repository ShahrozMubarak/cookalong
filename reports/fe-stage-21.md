# Stage 21 Report — Dawat Planner & Run Mode

## Scope Implemented
- **Routes:** `/dawat` (planner & saved plans), `/dawat/[planId]` (saved plan timeline view), `/dawat/[planId]/run` (full-screen kitchen run mode, AppShell header/nav bypassed).
- **Planner (`/dawat`):** Searchable dish picker seeded from `/v1/recipes` and `/v1/me/saved`, per-dish servings and `serve_temp` (`hot`/`warm`/`cold`), serving time picker, cooks (`1–3`), burners, ovens, empty-dish validation, inline `POST /v1/dawat/plan` preview (`Start by`, `Total duration`, feasibility badge, schedule warnings banner, T-minus timeline), `[Edit inputs]`, `[Save plan]` (`POST /v1/dawat/plans`), and saved plans list.
- **Run Mode (`/dawat/[planId]/run`):** Full-screen `Now`/`Next`/`Later`/`Completed` partitioning driven by live/simulated clock (`[Advance +5 min]`, `[Reset clock]`), `[Play step audio]` (`SfxBus` cue feedback), epoch-based timers (`createTimer`, `computeRemainingMs`, `fireTimerCompletionAlert` from `@/lib/cooking/timers`), `[Snooze +5m]`, `[Done]`, and `WakeLockController` toggle with visibility restoration.
- **Mock API (`apps/web/src/mocks/handlers.ts`):** Added `buildDawatSchedule`, seeded golden plan `Sunday Family Dawat`, and handlers for `POST /v1/dawat/plan`, `GET /v1/dawat/plans`, `POST /v1/dawat/plans`, `GET /v1/dawat/plans/:id`.

## Verification Results
- `corepack pnpm --filter @cookalong/web exec vitest run src/features/dawat/dawat.test.tsx`: **3/3 passed**.
- `corepack pnpm lint`: **0 errors, 0 warnings**.
- `corepack pnpm typecheck`: **0 errors** across all packages.
- `corepack pnpm build`: **0 errors** (51 static/dynamic App Router pages built).
- `corepack pnpm --filter @cookalong/web exec playwright test tests/e2e/stage-21-dawat.spec.ts`: **2/2 passed** (`desktop` 3.0s, `mobile` 2.9s), zero page errors.
- Screenshots captured in `reports/screens/stage-21/` (`desktop-*.png`, `mobile-*.png`).
