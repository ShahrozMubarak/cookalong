# Frontend Stage 12 Report — Search & Fridge Search

- **Mode:** `NEXT_PUBLIC_API_MODE=mock` (no live Docker backend running on `:3000`).
- **Delivered:**
  - `apps/web/src/features/search/SearchClient.tsx` + `/search` (wrapped in `<Suspense>`): URL-synced filters (`q`, `cuisine`, `diet`, `avoid_allergens`, `respect_profile`, `difficulty`, `max_time`, `creator`, `sort`), live `/v1/search/suggest` dropdown, local recent searches with clear, authenticated `/v1/saved-searches`, desktop left filter panel & mobile `<Sheet>`, typo banner, empty state with `[Try fridge search]`, and `[Clear all]` that never silently drops profile `avoid_allergens`.
  - `apps/web/src/features/search/FridgeClient.tsx` + `/fridge`: ingredient chip autocomplete via `/v1/taxonomy/ingredients`, editable pantry staples sheet synced to `/v1/me` `prefs.pantry_staples`, diet/max-time filters, `POST /v1/search/fridge` ranked results with `missingCount`, missing badges, substitution hints, and `[Add missing to shopping list]`.
  - Logged 3 pending backend endpoints in `reports/backend-requests.md` (`saved-searches`, `prefs.pantry_staples`, `POST /v1/shopping-lists/{id}/items`).
- **Checks:**
  - `corepack pnpm lint`: pass
  - `corepack pnpm typecheck`: pass
  - `corepack pnpm test`: pass (`@cookalong/ui` 4/4, `@cookalong/web` 13 files / 67/67 tests including 3 Stage 12 tests)
  - `corepack pnpm --filter @cookalong/web build`: pass
  - `corepack pnpm --filter @cookalong/web exec playwright test tests/e2e/stage-12-search.spec.ts`: 2/2 passed (desktop `1440x900` + mobile `390x844`), zero console errors, screenshots saved in `reports/screens/stage-12/`.
