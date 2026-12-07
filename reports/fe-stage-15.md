# Frontend Stage 15 Report — Library & Settings Pages

- **Mode:** `NEXT_PUBLIC_API_MODE=mock` (no live Docker backend running on `:3000`).
- **Delivered:**
  - Library routes: `/saved` (`SavedClient.tsx`: sort, downloaded filter, remove, move to cookbook), `/history` (`HistoryClient.tsx`: stats, `Resume` & `Cook again`), `/lists` & `/lists/[id]` (`ShoppingListsClient.tsx` & `ShoppingListDetailClient.tsx`: category/aisle grouping, checkboxes, inline qty/unit edit, `[Add recipe]`, `[Merge duplicates]` summary, `[Clear checked]`, `[Share list]` plain text copy).
  - Settings routes: `/settings/profile` (`SettingsProfileClient.tsx`: live handle availability check, bio/country, avatar upload via `uploadStub`), `/settings/preferences` (`SettingsPreferencesClient.tsx`: diets, avoid-allergens, units, spice level, playback speed, auto-advance, pantry staples, voice control), `/settings/privacy` (`SettingsPrivacyClient.tsx`: analytics consent toggle, export polling `queued` -> `ready`, multi-step account deletion), `/settings/accessibility` (`SettingsAccessibilityClient.tsx` + `PwaRuntime` & `globals.css` syncing `data-text-size` and `data-reduced-motion` onto `document.documentElement` app-wide).
  - Logged missing backend extensions in `reports/backend-requests.md`.
- **Checks:**
  - `corepack pnpm lint`: pass
  - `corepack pnpm typecheck`: pass
  - `corepack pnpm test`: pass (`@cookalong/ui` 4/4, `@cookalong/web` 16 files / 82/82 tests including 6 Stage 15 tests)
  - `corepack pnpm --filter @cookalong/web build`: pass
  - `corepack pnpm --filter @cookalong/web exec playwright test tests/e2e/stage-15-library-settings.spec.ts`: 2/2 passed (desktop `1440x900` + mobile `390x844`), zero console errors, screenshots saved in `reports/screens/stage-15/`.
