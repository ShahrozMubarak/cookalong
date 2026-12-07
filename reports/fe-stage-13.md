# Frontend Stage 13 Report — Social Actions & Cookbooks

- **Mode:** `NEXT_PUBLIC_API_MODE=mock` (no live Docker backend running on `:3000`).
- **Delivered:**
  - `apps/web/src/features/social/useOptimisticSocialToggle.ts` + in-flight mutex locking on `useRecipePageData` social toggles (spam clicks produce 1 request, failures roll back state/counters cleanly).
  - `apps/web/src/lib/uploadStub.ts`: client-side image MIME (`image/jpeg`, `image/png`, `image/webp`) and 5 MB validation + `/v1/media/uploads` & `/v1/media/{id}/complete` upload stub.
  - `apps/web/src/features/social/CookbooksListClient.tsx` (`/cookbooks`): list, `[New cookbook]` modal (`private`/`public`/`family`), rename, delete, share link copy.
  - `apps/web/src/features/social/CookbookDetailClient.tsx` (`/cookbooks/[id]`): visibility toggle, `[Add recipes]`, `[Move up]` / `[Move down]` keyboard + drag reorder, `[Remove]`, share link.
  - `apps/web/src/features/social/PublicCookbookClient.tsx` (`/c/[cookbookId]`): public cookbook view + 403/404 private/missing handling.
  - `apps/web/src/features/social/CookPostComposer.tsx` integrated inside `RecipeCookedTab` on `/r/[slug]` (rating, note, tweaks, validated dish photo stub, query invalidation).
  - Logged `PATCH /v1/cookbooks/{cookbookId}/reorder` & `"family"` visibility in `reports/backend-requests.md`.
  - Fixed `resetMockState()` in `handlers.ts` to call `setMockCurrentUser(null)` so `rv_session` cookie resets cleanly between isolated Vitest runs.
- **Checks:**
  - `corepack pnpm lint`: pass
  - `corepack pnpm typecheck`: pass
  - `corepack pnpm test`: pass (`@cookalong/ui` 4/4, `@cookalong/web` 14 files / 72/72 tests including 5 Stage 13 tests)
  - `corepack pnpm --filter @cookalong/web build`: pass
  - `corepack pnpm --filter @cookalong/web exec playwright test tests/e2e/stage-13-social.spec.ts`: 2/2 passed (desktop `1440x900` + mobile `390x844`), zero console errors, screenshots saved in `reports/screens/stage-13/`.
