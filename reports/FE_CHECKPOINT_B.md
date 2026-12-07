# Frontend Checkpoint B Verification Report (Stages 1–10)

**Date:** 2026-12-07
**Scope:** Block B (Stages 6–10: Recipe Page, Audio & Media Sync, Cooking Mode Core & Extras, Offline Downloads & Range SW) + Full Block A Regression
**Mode Verified:** `NEXT_PUBLIC_API_MODE=mock` (`channel: "chrome"`, Desktop `1440x900` & Mobile `390x844` touch)

## 1. Suite & Build Checks
- `corepack pnpm install --frozen-lockfile`: **PASS** (lockfile up to date)
- `corepack pnpm gen:api` + `git diff --exit-code packages/client/src/schema.d.ts`: **PASS** (0 schema drift against `recipevoice-api/openapi.json`)
- `corepack pnpm lint`: **PASS** (`eslint src`: 0 errors, 0 warnings across all 5 packages)
- `corepack pnpm typecheck`: **PASS** (`tsc --noEmit` across `config`, `client`, `ui`, `web`)
- `corepack pnpm test`: **PASS** (`packages/ui`: 1 file / 4 tests; `apps/web`: 11 test files / 59 tests)
- `corepack pnpm --filter @cookalong/web build`: **PASS** (`next build` 51 routes + Serwist `/sw.js`)
- `corepack pnpm --filter @cookalong/web exec playwright test`: **PASS** (**26/26 passed** in 1.4m across `desktop` and `mobile`: `checkpoint-a`, `checkpoint-b`, `stage-06-recipe`, `stage-07-audio`, `stage-08-cooking`, `stage-09-extras`, `stage-10-offline`)

## 2. Verification Matrix (`A1–A8` Regression & `B1–B9`)

| Feature | Test | Result | Evidence | Fix |
|---|---|---|---|---|
| **A1–A2** App boot & 3D landing | `checkpoint-a.spec.ts`, `landing.test.ts` | PASS | `2/2` Playwright desktop/mobile, 20x mount/unmount leak test (`3/3` Vitest) | None |
| **A3–A4** Auth, guards & token safety | `checkpoint-a.spec.ts`, `auth.test.tsx` | PASS | Desktop/mobile Playwright + `3/3` Vitest | Added explicit `Email` visible wait before `/login` nav in `checkpoint-a.spec.ts` to eliminate client-redirect race |
| **A5–A6** Error mapper & AppShell | `errors.test.ts`, `AppShell.test.tsx`, `checkpoint-a.spec.ts` | PASS | `16/16` error unit + `4/4` shell tests + Playwright | None |
| **A7–A8** PWA shell offline & analytics | `checkpoint-a.spec.ts`, `analytics.test.ts` | PASS | `/offline` SW fallback desktop/mobile + `5/5` analytics tests | Preserved manual `updateRequested` SW reload gate cleanly |
| **B1** Recipe SSR, JSON-LD, scaling, allergens | `recipe.test.tsx`, `stage-06-recipe.spec.ts`, `checkpoint-b.spec.ts` | PASS | Valid `"@type":"Recipe"` JSON-LD in SSR, `6/6` Vitest + Playwright desktop/mobile | None |
| **B2** Save/like/follow actions | `recipe.test.tsx`, `stage-06-recipe.spec.ts` | PASS | Optimistic state + rollback + guest `returnTo` verified | None |
| **B3–B4** Audio engine & sync | `audio.test.ts`, `stage-07-audio.spec.ts` | PASS | `6/6` unit tests + real `step-sample.wav` sync & paused-rAF Playwright (`2/2`) | None |
| **B5** Cooking mode complete run | `cooking-ui.test.tsx`, `stage-08-cooking.spec.ts`, `checkpoint-b.spec.ts` | PASS | Wake lock, Media Session, step jump, exit dialog, shortcuts verified | None |
| **B6** Multi-timers & non-timed advance | `cooking.test.ts`, `cooking-ui.test.tsx`, `stage-08-cooking.spec.ts` | PASS | Epoch-ms countdown, step survival, mini-player timer, timed step advance guard | None |
| **B7** Cross-device resume & changelog | `sessionSync.ts`, `recipe.test.tsx`, `stage-08-cooking.spec.ts` | PASS | Open-session resume dialog + outbox `Idempotency-Key` replay | None |
| **B8** Ingredients, SFX, Rescue, Q&A, Voice, Completion | `cooking.test.ts`, `cooking-ui.test.tsx`, `stage-09-extras.spec.ts`, `checkpoint-b.spec.ts` | PASS | All 10 Rescue choices, Q&A post, experimental SpeechRecognition auto-pause, `/cooked` post + pairing | Fixed `SfxBus.applyDuck` call & `Sheet` props in Stage 9 |
| **B9** Offline downloads, Range 206 SW & outbox | `offline.test.ts`, `stage-10-offline.spec.ts` | PASS | `4/4` unit + Playwright desktop/mobile (`206 Content-Range: bytes 0-1023/80044`, offline cook reload, reconnect `/v1/offline/events` sync) | Set `cacheOnNavigation: false` & `reloadOnOnline: false` in `next.config.ts`; stripped `Vary` headers in `OFFLINE_PAGES_CACHE` |
| **Accessibility** WCAG 2A/2AA Axe scan | `checkpoint-a.spec.ts`, `checkpoint-b.spec.ts` | PASS | **0 serious/critical violations** across `/`, `/explore`, `/login`, `/register`, `/how-it-works`, `/offline`, `/r/lahori-chicken-karahi`, `/cook/[id]`, `/downloads` | None |

## 3. Captured Screenshots
- `reports/screens/checkpoint-b/desktop-recipe.png` (91K) & `mobile-recipe.png` (70K)
- `reports/screens/checkpoint-b/desktop-cook.png` (45K) & `mobile-cook.png` (33K)
- `reports/screens/checkpoint-b/desktop-downloads.png` (56K) & `mobile-downloads.png` (47K)
- Stage evidence in `reports/screens/stage-06/`, `stage-07/`, `stage-08/`, `stage-09/`, and `stage-10/`.

## 4. Known Issues / Items Not Run in This Environment
1. **Live Docker Backend (`http://127.0.0.1:3000`) Not Running:** `curl http://127.0.0.1:3000/v1/health` returned `Connection refused`, so Checkpoint B verified the complete frontend contract in `NEXT_PUBLIC_API_MODE=mock` (`openapi.json` schema parity confirmed via `gen:api` with 0 diff). Live-backend E2E parity remains pending Docker backend startup.
2. **Lighthouse Mobile CLI (`lighthouse`):** `lighthouse` CLI is not installed on PATH in this environment (`which lighthouse` not found), so Block B mobile Lighthouse scores were not measured locally.
