# UI Stage 12 Report — Native Landing Hero "The Voice Line"

## Built
- Added shared Web Audio unlock (`apps/web/src/lib/audio/sharedUnlock.ts` -> `getSharedAudioContext`, `unlockSharedAudio`) and `copy.landing` strings in `packages/config/src/copy.ts`.
- Built Canvas 2D `VoiceLineCanvas` (`apps/web/src/features/landing/VoiceLineCanvas.tsx`):
  - `96` vertical rounded bars on desktop / `48` on mobile (`7` center bars in `--accent`), auto-halving if frame time stays `>20ms` for `2s`.
  - Spring-coupled speech-burst idle contour, `140px` pointer proximity lift, scroll velocity pulse, DPR cap (`2` desktop / `1.5` mobile), off-screen pause via `IntersectionObserver` + `visibilitychange`, real FFT `256` audio bin log-mapping, and static reduced-motion contour + accessible `progressbar` audio level meter.
- Built `LandingHero.tsx` & `LandingPageClient.tsx` and replaced `LandingMount` on `/` (`apps/web/src/app/page.tsx`) with native SSR/CSR rendering (`13.2 kB` route chunk), enabling Lenis + GSAP in `MotionProvider.tsx` while keeping `apps/landing/` untouched in git history.
- Wired `▶ Hear a recipe` to `/landing/audio/sample-voice.wav` via Web Audio `AnalyserNode` with graceful synthetic waveform fallback.

## Verification
- Vitest (`assets.test.tsx`, `hero.test.tsx`, `motion.test.tsx`): **11/11 PASS** across **3/3 files**.
- Workspace `lint` (`0` warnings), `typecheck`, & `build`: **PASS** (`52` routes built cleanly).
- Playwright E2E (`ui-stage-12-hero.spec.ts`, `checkpoint-a.spec.ts` desktop & mobile): **12/12 PASS** (`56.4s`, `medianDeltaMs < 22ms` desktop frame pacing, `0` console/page errors, `0` Axe serious/critical violations in light & dark).
- Visual screenshots inspected in `reports/screens/ui-stage-12/`.

## What to Check
- Open `/` on desktop and mobile in light and dark themes, move pointer over the wave, scroll lightly, and tap `▶ Hear a recipe` and the `LightSwitchCord`.
