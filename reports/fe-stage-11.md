# Frontend Stage 11 Report — Feed, Explore, Trending & Profiles

- **Mode:** `NEXT_PUBLIC_API_MODE=mock` (no live Docker backend running on `:3000`).
- **Delivered:**
  - `apps/web/src/components/RecipeCard.tsx`: shared card with AI flag (`copy.common.aiGeneratedFlag`), offline `Downloaded` badge, rank/rating/missing-ingredient badges, Save toggle with guest redirect, quick-actions menu (`⋯` + touch long-press), and `IntersectionObserver` 50% / 1s impression tracking.
  - `apps/web/src/features/discovery/FeedClient.tsx` + `/feed`: `Continue cooking` (`Resume`), `For you` infinite list, `From people you follow`, `Because you cooked ...`, pull-to-refresh + `Refresh`, scroll restoration via `sessionStorage`, `refetchOnMount: "always"`, and `?empty=1` empty state.
  - `apps/web/src/features/discovery/ExploreClient.tsx` + `/explore`: cuisines/diets/tags grids linking to `/search`, `[Try fridge search]` CTA, featured trending row.
  - `apps/web/src/features/discovery/TrendingClient.tsx` + `/trending`: time window selector (`24h`/`7d`/`30d`/`all`), `All` + cuisine + diet chips, ranked infinite list.
  - `apps/web/src/features/discovery/ProfileClient.tsx` + `/u/[handle]`: header with initials/badge/counts, `[Follow]` or `[Edit profile]`/`[Open Studio]` for self, `[Share]`, `[Report profile]`, and `Recipes`/`Cookbooks`/`Cooked` tabs.
  - Added `apps/web/public/favicon.ico` to eliminate `/favicon.ico` 404 console errors across routes.
- **Checks:**
  - `corepack pnpm lint`: pass
  - `corepack pnpm typecheck`: pass
  - `corepack pnpm test`: pass (`@cookalong/ui` 4/4, `@cookalong/web` 12 files / 64/64 tests including 5 Stage 11 tests)
  - `corepack pnpm --filter @cookalong/web build`: pass
  - `corepack pnpm --filter @cookalong/web exec playwright test tests/e2e/stage-11-discovery.spec.ts`: 2/2 passed (desktop `1440x900` + mobile `390x844`), zero console errors, screenshots saved to `reports/screens/stage-11/{desktop,mobile}.png`.
