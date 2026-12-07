# Frontend Stage 9 Report — Cooking Extras, Voice Control, Rescue, Q&A & Completion

**Date:** 2026-12-07
**Status:** Complete & Verified
**Brand Constant:** `BRAND_NAME` (`Cookalong`)

## 1. Summary of Changes
- **Progressive Voice Control (`apps/web/src/lib/cooking/voiceControl.ts`):**
  - Feature-detects `SpeechRecognition` / `webkitSpeechRecognition` (`isVoiceSupported()`), parses hands-free commands (`next`, `back`, `repeat`, `pause`, `play`, `faster`, `slower`, `timer`), and automatically pauses recognition while step audio is playing (`setAudioPlaying`) to avoid microphone feedback before resuming between clips.
  - Gated behind `"voice.control"` feature flag + progressive browser support; completely hidden when unsupported or disabled.
- **Cooking Extras Sheets (`apps/web/src/features/cooking/components/CookingExtrasSheets.tsx`):**
  - `[Ingredients]` sheet: scaled servings stepper (`cookingStore.servings`), unit preference selector (`metric` / `us` / `desi`) via `/v1/recipes/:idOrSlug/scaled`, Desi `~` approximate badges, and persistent ingredient checkboxes.
  - `[Oh no]` Rescue sheet: all 10 OpenAPI rescue problem choices (`too_salty` .. `bitter`), `POST /v1/recipes/:idOrSlug/rescue` integration, `food_safety` warning banner, tips with source attribution, and guarded `speechSynthesis` read-aloud option.
  - `[Ask]` Step Q&A sheet: displays current step FAQ from `GET /v1/recipes/:idOrSlug/faq` first, community questions via `GET /v1/recipes/:idOrSlug/comments`, and question submission (`POST /v1/recipes/:idOrSlug/comments`) with offline draft preservation.
  - `[Options]` sheet: `Auto-advance`, `Keep screen awake`, `Sound effect cues`, `Show transcript words`, `Text size` (`normal` / `large` / `xl`), conditional experimental Voice control toggle with help hint, and `[Report problem]`.
- **Cooking Mode & Completion Flow (`CookingModeClient.tsx` & `CookingCompletionView.tsx`):**
  - Interactive `sound` cues trigger `SfxBus.applyDuck(...)` + audio clip / Web Audio fallback with `sfx_play` analytics.
  - Auto-advance advances after 500ms only when `autoAdvance` is enabled and the step has no `timer_seconds` (never auto-advances past timed steps; displays `copy.cooking.autoAdvanceTimedHint`).
  - Full completion view (`CookingCompletionView`): 1–5 star rating, note & comma-separated tweaks, dish photo file picker, `POST /v1/recipes/:idOrSlug/cooked`, Save/Share/Cook again/Back links, and `GET /v1/recipes/:idOrSlug/pairs-well-with` pairing cards.
- **Mocks & Copy:** Added `copy.cooking.*` Stage 9 strings, `recipeKeys.faq`, and MSW handlers for `faq`, `POST /comments`, `rescue`, `sfx`, and `POST /cooked`.

## 2. Verification Results
- `corepack pnpm lint` — PASS (0 errors, 0 warnings)
- `corepack pnpm typecheck` — PASS (all 5 workspace packages)
- `corepack pnpm test` — PASS (`packages/ui`: 4/4; `apps/web`: 10 test files, 55/55 tests incl. `cooking.test.ts` 5/5 & `cooking-ui.test.tsx` 4/4)
- `corepack pnpm --filter @cookalong/web build` — PASS (51 routes incl. `ƒ /cook/[recipeId]`)
- Playwright (`apps/web/tests/e2e/stage-09-extras.spec.ts`, `channel: "chrome"`):
  - Desktop (`1440x900`) & Mobile (`390x844` touch) — 2/2 PASS (0 console errors)
  - Screenshots saved to `reports/screens/stage-09/desktop.png` (47K) and `reports/screens/stage-09/mobile.png` (35K).

## 3. Notes & Next Step
- Stage 10 implements Offline Downloads: Dexie `"cookalong_offline"` store, SHA-256 verification + resume/cancel/quota handling, HTTP `Range` (`206 Partial Content`) in `apps/web/src/sw/sw.ts`, `/downloads` manager UI, `/r/[slug]` download wiring, and `/cook/[recipeId]` offline pack playback + reconnect sync.
