# Frontend Stage 16 Report — Studio Shell, Onboarding, Overview, Recipe List & Settings

**Date:** 2026-12-08
**Commit:** Stage 16 (on `main`)
**Mode:** `NEXT_PUBLIC_API_MODE=mock` (MSW v2)

## Summary
- Wired `AuthGuard` and Studio views across all Stage 16 routes:
  - `/studio` (`StudioOverviewClient` — creator/admin role guard): `7d`/`28d`/`90d` analytics range toggle, 6 channel metric tiles, unanswered questions banner linking to `/studio/inbox`, latest recipes list, top insights with `[Fix this]` deep links to `/studio/recipes/[id]/edit?tab=steps&step=[pos]`, `+ New recipe` CTA, and `UnverifiedGate` notice for unverified emails.
  - `/studio/onboard` (`StudioOnboardClient` — authenticated viewer allowed): channel name, bio, channel avatar upload via `uploadImageStub`, creator guidelines acceptance, `POST /api/v1/creators/onboard`, session invalidation, and redirect to `/studio`.
  - `/studio/recipes` (`StudioRecipesClient` — creator/admin): live search & status filter (`All|draft|review|published`), multi-select bulk unpublish/delete, row `Edit`, `Analytics`, `View live` (published only), `Duplicate`, `Unpublish`, and `Delete`.
  - `/studio/recipes/new` (`StudioNewRecipeClient` — creator/admin): title input + mode toggle (`Start from scratch` -> `?tab=details` vs `Magic Mode (one voice note)` -> `?tab=ai`).
  - `/studio/settings` (`StudioSettingsClient` — creator/admin): channel name, bio, `auto_approve_ai_images` toggle with honesty note, and Desi unit calibrations (`katori`, `handful`, `pinch`, `chai_spoon`) saved to `PATCH /v1/creators/me` and `PUT /v1/creators/me/calibrations`.
- Centralized copy under `copy.studio` in `packages/config/src/copy.ts`.
- Logged missing/extended Studio contracts in `reports/backend-requests.md` (item #13).
- Added stateful `mockRecipesStore` and creator/studio endpoints in `apps/web/src/mocks/handlers.ts`.

## Verification Results (All Run After Final Edit)
- `corepack pnpm lint`: **PASS** (`eslint src` clean).
- `corepack pnpm typecheck`: **PASS** (all 5 workspace packages clean).
- `corepack pnpm test`: **PASS** (`@cookalong/ui`: 1 file, 4/4 passed; `@cookalong/web`: 17 files, 87/87 passed including 5 new tests in `src/features/studio/studio-stage16.test.tsx`).
- `corepack pnpm --filter @cookalong/web build`: **PASS** (`next build` production bundle succeeded).
- `corepack pnpm --filter @cookalong/web exec playwright test tests/e2e/stage-16-studio-shell.spec.ts`: **PASS** (`2/2` desktop `1440x900` + mobile `390x844`).
- Screenshots captured in `reports/screens/stage-16/`:
  - `desktop-studio-overview.png`, `mobile-studio-overview.png`
  - `desktop-studio-settings.png`, `mobile-studio-settings.png`
