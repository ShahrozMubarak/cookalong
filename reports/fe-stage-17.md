# Frontend Stage 17 Report — Recipe Builder, Parser, Cues, Preview & Versioning

**Date:** 2026-12-08
**Commit:** Stage 17 (on `main`)
**Mode:** `NEXT_PUBLIC_API_MODE=mock` (MSW v2)

## Summary
- Wired `/studio/recipes/[id]/edit` (`AuthGuard` + `<Suspense>`) to `RecipeBuilderClient`, `PublishAndVersionsPanel`, `ingredientParser.ts`, and `draftStorage.ts`.
- Implemented all 8 URL-synced tabs (`?tab=details|ingredients|steps|media|cues|ai|preview|publish` & `?step=`):
  - **Details:** metadata, cover image stub, `may_contain_allergens`, and live auto-detected allergen badges.
  - **Ingredients:** native drag reorder + keyboard `Move up`/`Move down`, inline edit, and `Paste list` bulk parser (supporting groups, fractions, Desi units, and `(optional)` notes).
  - **Steps:** ordered step editor, heat/timer/tip controls, `?step=` highlight deep-linking, and recorder slot hook for Stage 18.
  - **Cues:** SFX library search (`GET /api/v1/sfx`), inline preview toggle, and step cue attachment (`PUT /api/v1/steps/:stepId/cues`).
  - **Preview:** read-only cooking mode preview strictly hiding unapproved AI images and showing `AI generated` badges on approved AI visuals.
  - **Publish & Versions:** live readiness checklist with `[Fix]` tab/step jump links, required changelog when updating a published recipe, `Version history` drawer with comparison snapshot & `Restore draft`.
- Built debounced autosave with `mutationSeqRef` stale-response guard, offline localStorage fallback + reconnect sync, `beforeunload` dirty guard, and `409` Conflict resolution dialog.
- Logged `POST /v1/recipes/{idOrSlug}/versions/{versionRef}/restore` in `reports/backend-requests.md` (item #14).

## Verification Results
- `corepack pnpm lint`: **PASS** (`eslint src` clean, 0 warnings).
- `corepack pnpm typecheck`: **PASS** (all 5 workspace packages clean).
- `corepack pnpm test`: **PASS** (`@cookalong/ui`: 1 file, 4/4 passed; `@cookalong/web`: 18 files, 90/90 passed including 3 new tests in `src/features/studio/builder/builder.test.tsx`).
- `corepack pnpm --filter @cookalong/web build`: **PASS** (`next build` succeeded).
- `corepack pnpm --filter @cookalong/web exec playwright test tests/e2e/stage-17-builder.spec.ts`: **PASS** (`2/2` desktop `1440x900` + mobile `390x844`).
- Screenshots captured in `reports/screens/stage-17/`:
  - `desktop-builder-details.png`, `mobile-builder-details.png`
  - `desktop-builder-publish.png`, `mobile-builder-publish.png`
