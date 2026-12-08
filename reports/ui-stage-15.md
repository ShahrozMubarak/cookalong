# UI Stage 15 Report — Scenes 3 to 5 (Sizzle Chips, Ask Card, Live Island Demo)

## Built
- Built `LandingScenes3To5.tsx` (`apps/web/src/features/landing/LandingScenes3To5.tsx`) and mounted in `LandingPageClient.tsx`:
  - **Scene 3 ("Listen for the sizzle"):** `4` gesture-gated looping audio chips (`Sizzle`, `Simmer`, `Chop`, `Whistle`, `44px+` touch targets) driving the shared `VoiceLineCanvas` via Web Audio `AnalyserNode` (muted until user gesture, graceful synthetic fallback).
  - **Scene 4 ("Ask on any step"):** Single wide pastel `--sage` card (`data-landing-card="ask"`, `<= 3` card budget) with a step-tick timeline and scroll-revealed Q&A bubbles + pinned creator answers (`useReveal`).
  - **Scene 5 ("Timers that follow you"):** Drives the **real top `Island` component** across 5 states (`timer` `04:12`, `audio`, `download` `68%` progress ring, `done` toast, `offline` still playing) via `ScrollTrigger` + `IntersectionObserver` or manual clicks, clearing both `activities` and `queue` entries immediately via `island.end("landing-demo-island")` on viewport exit and unmount.
- Updated `useReveal.ts` (`apps/web/src/lib/motion/useReveal.ts`) to fall back safely when `IntersectionObserver` is unavailable (SSR / jsdom).

## Verification
- Vitest (`scenes-3-to-5.test.tsx`): **3/3 PASS**.
- Workspace `lint` (`0` warnings), `typecheck`, & `build`: **PASS** (`52` routes built).
- Playwright E2E (`ui-stage-15-scenes.spec.ts` desktop & mobile): **2/2 PASS** (`15.8s`, sizzle gesture toggle, card budget `<= 3`, live `cookalong-island` verification & scroll-away cleanup, `0` Axe serious/critical in light & dark).
- Visual screenshots inspected in `reports/screens/ui-stage-15/`.
