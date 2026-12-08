# UI Stage 5 Report — Light-Switch Cord, View Transitions & Kitchen Mode

## Built
- Created `apps/web/src/components/LightSwitchCord.tsx`:
  - Accessible `<button type="button" aria-pressed aria-label>` pull-chain using `SPRING.cord` (`stiffness: 240, damping: 14`): drag past `28px` and release toggles theme (`<28px` drag snaps back without toggling); tap, click, and Enter/Space toggle directly.
  - `document.startViewTransition` circular `clip-path` wipe expanding (`360ms` `cubic-bezier(0.22, 1, 0.36, 1)`) from the cord knob coordinates (`pendingThemeRef` tracks parity safely across 100+ rapid synchronous toggles; reduces cleanly to instant toggle under reduced motion or unsupported browsers).
  - Optional reused Web Audio bandpass click when `cordSoundEnabled` is toggled on (off by default).
- Wired theme and Kitchen mode controls:
  - `apps/web/src/components/AppShell.tsx`: mounted `<LightSwitchCord />` inside desktop `[data-testid="desktop-cord-slot"]`.
  - `apps/web/src/features/library/SettingsAccessibilityClient.tsx`: added `Theme` selector (`System` / `Light` / `Dark`), `Light-switch click sound` switch, and mobile inline cord pull (`testId="settings-light-switch-cord"`).
  - `apps/web/src/features/cooking/components/CookingExtrasSheets.tsx` & `CookingModeClient.tsx`: added transient per-session **Kitchen mode** switch (`html[data-kitchen-mode="true"]`) with unmount cleanup so persisted `themePreference` is never mutated.

## What to Check
- Desktop cord pull and radial theme wipe in header; light/dark theme controls & mobile cord on `/settings/accessibility`; Kitchen mode inside `/cook/[recipeId]` Options sheet (`reports/screens/ui-stage-05/*.png`).

## Verification Results
- `corepack pnpm --filter @cookalong/web exec vitest run src/components/light-switch-cord.test.tsx`: **5/5 passed**.
- `corepack pnpm lint` & `corepack pnpm typecheck` & `corepack pnpm build`: **PASS** (52 static pages).
- `playwright test tests/e2e/ui-stage-05-cord.spec.ts`: **2/2 passed** (`desktop` 5.8s, `mobile` 4.1s, 0 console/page errors, dark reload persistence, 100 rapid toggles, Kitchen mode isolation).
