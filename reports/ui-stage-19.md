# UI Stage 19 — Search, Fridge, Library, Auth, Settings, Onboarding, and Explore Globe

## Built
- Added `copy.onboarding`, `copy.exploreGlobe`, and `copy.offline.storageSegments` to [copy.ts](file:///Users/macbookpro/Music/projects/cookingsite/cookalong-web/packages/config/src/copy.ts).
- Built [OnboardingMoment.tsx](file:///Users/macbookpro/Music/projects/cookingsite/cookalong-web/apps/web/src/features/auth/components/OnboardingMoment.tsx) (Verified stamp, keyboard-accessible magnetic diet/cuisine/spice chips, waveform-to-initial avatar emblem, and single-play `"You're in, @handle"` Island toast, reduced-motion safe) wired cleanly with [VerifyEmailView.tsx](file:///Users/macbookpro/Music/projects/cookingsite/cookalong-web/apps/web/src/features/auth/components/VerifyEmailView.tsx) and [FeedClient.tsx](file:///Users/macbookpro/Music/projects/cookingsite/cookalong-web/apps/web/src/features/discovery/FeedClient.tsx).
- Built lazy-loaded [ExploreGlobe.tsx](file:///Users/macbookpro/Music/projects/cookingsite/cookalong-web/apps/web/src/features/discovery/ExploreGlobe.tsx) (`IntersectionObserver`, `webGLManager`, dynamic `import("three")`, automatic skip on reduced-motion / Save-Data / `hardwareConcurrency <= 2` with keyboard region links fallback) mounted in [ExploreClient.tsx](file:///Users/macbookpro/Music/projects/cookingsite/cookalong-web/apps/web/src/features/discovery/ExploreClient.tsx).
- Added the iOS Storage-style segmented storage breakdown bar (`data-testid="storage-bar"`) to [DownloadsClient.tsx](file:///Users/macbookpro/Music/projects/cookingsite/cookalong-web/apps/web/src/features/offline/DownloadsClient.tsx) and applied typographic / borderless contrast updates across [SearchClient.tsx](file:///Users/macbookpro/Music/projects/cookingsite/cookalong-web/apps/web/src/features/search/SearchClient.tsx), [FridgeClient.tsx](file:///Users/macbookpro/Music/projects/cookingsite/cookalong-web/apps/web/src/features/search/FridgeClient.tsx), [SavedClient.tsx](file:///Users/macbookpro/Music/projects/cookingsite/cookalong-web/apps/web/src/features/library/SavedClient.tsx), [HistoryClient.tsx](file:///Users/macbookpro/Music/projects/cookingsite/cookalong-web/apps/web/src/features/library/HistoryClient.tsx), and [ShoppingListsClient.tsx](file:///Users/macbookpro/Music/projects/cookingsite/cookalong-web/apps/web/src/features/library/ShoppingListsClient.tsx).

## Verified
- `corepack pnpm typecheck` -> PASS.
- `corepack pnpm --filter @cookalong/web test src/features/auth/onboarding-moment.test.tsx src/features/auth/auth.test.tsx src/features/search/search.test.tsx src/features/library/library-settings.test.tsx` -> `15/15` PASS.

## Next
- Stage 20 (Studio UI — overview, waveform markers, recorder, AI split visual, analytics).
