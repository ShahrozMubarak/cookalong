# UI Stage 17 — Home, Recipe Page, Cards, and Imagery Merge

## Built
- Added `.cover-edge-fade`, `.ambient-tint-layer`, `@keyframes saved-tab-bump`, and `@keyframes liquid-wipe-in` (reduced-motion safe) in [globals.css](file:///Users/macbookpro/Music/projects/cookingsite/cookalong-web/apps/web/src/app/globals.css).
- Marked the mobile Saved tab in [AppShell.tsx](file:///Users/macbookpro/Music/projects/cookingsite/cookalong-web/apps/web/src/components/AppShell.tsx) with `data-saved-tab="true"`.
- Restyled [RecipeCard.tsx](file:///Users/macbookpro/Music/projects/cookingsite/cookalong-web/apps/web/src/components/RecipeCard.tsx) to be photo-first and edge-merged directly on the canvas with a deterministic `<= 8%` ambient radial tint wash, View Transitions shared-element naming, an inline `▶` voice-preview mini button with 3-bar waveform, visible AI-generated badge, and Save-fly + single Saved-tab bump animation.
- Restyled [RecipeHeader.tsx](file:///Users/macbookpro/Music/projects/cookingsite/cookalong-web/apps/web/src/features/recipe/components/RecipeHeader.tsx) and [RecipePageClient.tsx](file:///Users/macbookpro/Music/projects/cookingsite/cookalong-web/apps/web/src/features/recipe/components/RecipePageClient.tsx) with edge-faded covers, ambient tint, translucent mobile action dock, and SVG progress-ring feedback on the download button.
- Updated [FeedClient.tsx](file:///Users/macbookpro/Music/projects/cookingsite/cookalong-web/apps/web/src/features/discovery/FeedClient.tsx), [ExploreClient.tsx](file:///Users/macbookpro/Music/projects/cookingsite/cookalong-web/apps/web/src/features/discovery/ExploreClient.tsx), and [TrendingClient.tsx](file:///Users/macbookpro/Music/projects/cookingsite/cookalong-web/apps/web/src/features/discovery/TrendingClient.tsx) for calm spacing, waveform pull-to-refresh indicator, and `#000`/`#FFF` typography.

## Verified
- `corepack pnpm --filter @cookalong/web typecheck` -> PASS.
- `corepack pnpm --filter @cookalong/web test src/features/discovery/stage17-imagery-cards.test.tsx src/features/discovery/discovery.test.tsx src/features/recipe/recipe.test.tsx src/features/dev/tokens.test.ts` -> `18/18` PASS.

## Next
- Stage 18 (Cooking mode UI).
