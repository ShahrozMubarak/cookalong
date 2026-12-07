# Frontend Stage 6 Report — Recipe Page (`/r/[slug]`)

- **Status:** PASS
- **Docs / Versions Checked (`context7`):** Next.js `15.5.29` (`generateMetadata` async `params`, `next/og` `ImageResponse` for `opengraph-image.tsx`), OpenAPI `/v1/recipes/{idOrSlug}`, `/scaled`, `/versions`, `/comments`, `/cooked`, `/related`, `/pairs-well-with`, `/cookbooks`, `/shopping-lists`, `/cooking-sessions`, `/reports`.
- **[NAV]:** Indexed `cookalong-web` with `repomap` (`154` files, `457` symbols).

## Built
- Centralized `copy.recipe.*` strings in `packages/config/src/copy.ts` and logged `#6` (`GET /v1/me` `prefs` omission) in `reports/backend-requests.md`.
- Added stateful/golden Stage 6 MSW handlers in `apps/web/src/mocks/handlers.ts` (`scaled` sub-linear seasoning vs strict linear + Desi gram conversions, `versions`, `comments`, `cooked`, `related`, `pairs-well-with`, `like`, `save`, `my-state`, `follow`, `cookbooks`, `shopping-lists`, `cooking-sessions`, `feed/continue-cooking`, `reports`, and `GET /v1/me` `prefs`) plus test helpers (`setMockAvoidAllergens`, `setMockForceMutationError`, `setMockOpenCookingSessions`).
- Implemented `apps/web/src/features/recipe/server.ts` (`fetchRecipeForPage`), `json-ld.ts` (`buildRecipeJsonLd` + XSS-safe `serializeJsonLd`), `apps/web/src/app/r/[slug]/page.tsx` (SSR/ISR `revalidate = 300`, `generateMetadata` with `noindex` on unlisted/private/removed, JSON-LD, private & removed screens), and `apps/web/src/app/r/[slug]/opengraph-image.tsx` (`ImageResponse` `1200x630`).
- Built modular `useRecipePageData.ts`, `RecipeHeader.tsx`, `RecipeIngredientsTab.tsx`, `RecipeStepsTab.tsx`, `RecipeCommunityTabs.tsx`, `RecipeSheets.tsx`, and `RecipePageClient.tsx` (`1440x900` 2-col sticky rail, `390x844` sticky bar, AI honesty guards hiding unapproved AI images and flagging `ai_generated`, inline preview audio toggle, optimistic Save/Like/Follow with rollback + guest intent replay, allergen warning banner, servings stepper + strict + Desi units, Version > 1 changelog sheet, and open-session Resume dialog).
- Added unit/component suite (`apps/web/src/features/recipe/recipe.test.tsx`) and Playwright desktop/mobile verification (`apps/web/tests/e2e/stage-06-recipe.spec.ts`).

## Verification
- `corepack pnpm run lint` & `corepack pnpm run typecheck`: PASS (`0` errors).
- `corepack pnpm run test`: PASS (`packages/ui` `4/4`, `apps/web` `7` files, `40/40` tests including `recipe.test.tsx` `6/6`).
- `corepack pnpm run build`: PASS (`50/50` static pages + dynamic `r/[slug]` & `r/[slug]/opengraph-image`).
- SSR HTML check (`curl`): verified `"Lahori Chicken Karahi"` + `application/ld+json` (`"@type":"Recipe"`) on `/r/lahori-chicken-karahi`, and `"Private recipe"` + `noindex` (no title leak) on `/r/private-draft-haleem`.
- Playwright E2E (`desktop` `1440x900` + `mobile` `390x844` touch): `2/2` PASS (`0` console errors excluding expected guest `401` on `/v1/me`, `0` horizontal overflow on mobile); [desktop.png](./screens/stage-06/desktop.png) · [mobile.png](./screens/stage-06/mobile.png).

## Blocked Items / Backend Requests
- Logged `#6`: include user `prefs` (`avoid_allergens`, `units`, `diets`) in `GET /v1/me` in `reports/backend-requests.md`.
