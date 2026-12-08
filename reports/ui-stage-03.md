# UI Stage 3 Report — Motion System & Scroll Integration

## Built
- Created `apps/web/src/lib/motion/`:
  - `tokens.ts`: Section 2.4 constants (`EASING.out`, `EASING.inOut`, `DURATION`, `SPRING.soft`/`snappy`/`island`/`cord`, `40ms` stagger capped at 8 items).
  - `useReducedMotionPolicy.ts` & `MotionProvider.tsx`: `<MotionConfig reducedMotion="always"|"never">` combining OS `prefers-reduced-motion` with user override, plus `Lenis` (`autoRaf: false`) synchronized to GSAP `ScrollTrigger.update` and `gsap.ticker.lagSmoothing(0)` (disabled on `/` and under reduced motion).
  - `useReveal.ts`, `usePressable.ts` (`scale: 0.97` + 10ms optional haptic tick), `useScrub.ts` (`gsap.context` + `ScrollTrigger.config({ ignoreMobileResize: true })`), `viewTransitions.ts` (`document.startViewTransition` + fallback + shared-element naming), `webglManager.ts` (single active WebGL context enforcement), and `DevFpsOverlay.tsx`.
- Mounted `<MotionProvider>` in `apps/web/src/app/layout.tsx` and added Motion System demos + live reduced-motion/FPS toggles to `/dev/ui`.

## What to Check
- Visit `/dev/ui` and toggle `Reduce motion preview`, `Show FPS overlay`, and `Morph pill` (`reports/screens/ui-stage-03/*.png`).

## Verification Results
- `corepack pnpm --filter @cookalong/web exec vitest run src/lib/motion/motion.test.tsx`: **4/4 passed**.
- `corepack pnpm lint` & `corepack pnpm typecheck` & `corepack pnpm build`: **PASS**.
- `playwright test tests/e2e/ui-stage-03-motion.spec.ts`: **2/2 passed** (`desktop` 2.3s, `mobile` 1.9s).
