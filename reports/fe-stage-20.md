# Frontend Stage 20 Report — Studio Analytics, Inbox, Insights & AI Usage

**Date:** 2026-12-08
**Commit:** Stage 20 (on `main`)
**Mode:** `NEXT_PUBLIC_API_MODE=mock` (MSW v2)

## Summary
- Implemented golden analytics, inbox, CSV export, and AI usage ledger handlers in `apps/web/src/mocks/handlers.ts` (matching `packages/client/src/schema.d.ts` lines 9852–10494, supporting `?empty=1`).
- Built and wired Studio analytics & operational views under `<AuthGuard allowedRoles={["creator", "admin"]}>` cleanly with accessible `<svg>` charts + companion HTML tables (zero charting dependencies):
  - `/studio/recipes/[id]/analytics` (`RecipeAnalyticsClient` wrapped in `<Suspense>`): `7d`/`28d`/`90d` range toggle, version selector, `Export CSV`, empty state (`Not enough listens yet`), and 8 tabs (`Summary`, `Retention`, `Steps` with `[Edit this step]`, `Audience` + 24h UTC heatmap, `Traffic`, `Comments`, `Versions` comparison + verdict, and `Insights`).
  - `/studio/inbox` (`StudioInboxClient`): status & kind filters, unread counter, `Mark read`, `Mark unread`, `Dismiss`, and step/recipe deep links.
  - `/studio/insights` (`StudioInsightsClient`): cross-recipe friction cards with `[Fix this]` builder step links.
  - `/studio/ai` (`StudioAiUsageClient`): remaining credits, total spent, estimated USD spend, and credits ledger synced live with AI builds and regenerations.

## Verification Results
- `corepack pnpm lint`: **PASS** (`eslint src` clean).
- `corepack pnpm typecheck`: **PASS** (all 5 workspace packages clean).
- `corepack pnpm test`: **PASS** (`@cookalong/ui`: 1 file, 4/4 passed; `@cookalong/web`: 21 files, 100/100 passed including 3 new tests in `src/features/studio/analytics/analytics-studio.test.tsx`).
- `corepack pnpm --filter @cookalong/web build`: **PASS** (`next build` succeeded).
- `corepack pnpm --filter @cookalong/web exec playwright test tests/e2e/stage-20-analytics.spec.ts`: **PASS** (`2/2` desktop `1440x900` + mobile `390x844`).
- Screenshots captured in `reports/screens/stage-20/`:
  - `desktop-recipe-analytics.png`, `mobile-recipe-analytics.png`
  - `desktop-studio-ai-usage.png`, `mobile-studio-ai-usage.png`
