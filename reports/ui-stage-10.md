# UI Stage 10 Report — Drag & Reorder System

## Built
- Added `copy.reorder` strings to `packages/config/src/copy.ts`.
- Built `apps/web/src/components/reorder/` (`ReorderList.tsx`, `usePersistedOrder.ts`, `index.ts`) on `motion/react` `Reorder.Group` / `Reorder.Item` + `useDragControls`:
  - `SPRING.soft` neighbor reflow and `scale: 1.02` + `--shadow-float` lift while dragging (zero glow shadows).
  - Mouse grab handle (`GripVertical`) starts drag immediately; touch requires `350ms` long-press and cancels immediately on `>8px` scroll movement with `touch-action: pan-y` so normal scrolling never triggers accidental drags.
  - Full keyboard reordering (`Space` pick up/drop, `ArrowUp`/`ArrowDown` move, `Escape` cancel), explicit `>=44px` **Move up / Move down** buttons, `navigator.vibrate(10)` haptic feedback, `aria-live="assertive"` announcements (`Moved <item> to position X of Y`), and reduced-motion compliance.
- Wired `ReorderList` + `usePersistedOrder` across all Section 5.9 surfaces:
  - Home Feed sections (`FeedClient.tsx`, persisted under `cookalong.layout.feed.v1`)
  - Cookbooks (`CookbookDetailClient.tsx` API reorder + `CookbooksListClient.tsx` persisted under `cookalong.layout.cookbooks.v1`)
  - Shopping Lists (`ShoppingListsClient.tsx`, `cookalong.layout.lists.v1`)
  - Studio Overview widgets (`StudioOverviewClient.tsx`, `cookalong.layout.studio.v1`)
  - Recipe Builder ingredients & steps (`RecipeBuilderClient.tsx`)
  - Dawat selected dishes (`DawatPlannerClient.tsx`, `cookalong.layout.dawat.v1`)
  - `/dev/ui` interactive Drag & Reorder story (`UiGalleryClient.tsx`, `cookalong.layout.demo.v1`)
- Logged backend request `#17` (`PUT /v1/me` / `PATCH /v1/me` `prefs.layout`) in `reports/backend-requests.md`.

## Verification
- Vitest (`reorder.test.tsx`, `social.test.tsx`, `builder.test.tsx`, `studio-stage16.test.tsx`, `dawat.test.tsx`): **21/21 PASS** across **5/5 files**.
- Workspace `lint`, `typecheck`, `build`: **PASS** (`52` routes built cleanly).
- Playwright E2E (`ui-stage-10-reorder.spec.ts`, `stage-13-social.spec.ts`, `stage-17-builder.spec.ts`, `stage-21-dawat.spec.ts` desktop & mobile): **8/8 PASS**, `0` Axe serious/critical violations.
- Visual screenshots captured & inspected in `reports/screens/ui-stage-10/`.

## What to Check
- Visit `/dev/ui`, `/feed`, `/studio`, `/cookbooks`, `/lists`, `/dawat`, and `/studio/recipes/.../edit` to test mouse handle drag, touch long-press vs scroll, `Space` + Arrow keys, and `Move up`/`Move down` persistence across reloads.

## Blocked / Pending Items
- Cross-device persistence awaits backend `prefs.layout` field on `/v1/me` (`reports/backend-requests.md` #17); `localStorage` handles persistence meanwhile.
