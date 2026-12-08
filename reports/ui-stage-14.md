# UI Stage 14 Report — Pinned Scroll-to-Cook & WebGL Dissolve

## Built
- Built `DishDissolveWebGL.tsx` (`apps/web/src/features/landing/DishDissolveWebGL.tsx`):
  - Lazily imports `three`, acquires singleton context via `webGLManager` (`"landing-scroll-to-cook"`), renders a custom GLSL noise-displacement dissolve shader with `premultipliedAlpha: true` and straight-to-premultiplied alpha mixing so cutout edges remain crisp on `#F7F4EE` and `#0B0B0C`.
  - Cleanly disposes geometry, shader material, all 5 dish textures, and calls `renderer.dispose()` + `forceContextLoss()` on off-screen exit or unmount.
  - Automatically falls back to compositor `opacity` + `scale` crossfade on missing WebGL, low-end (`hardwareConcurrency <= 4`), `Save-Data`, or reduced motion.
- Built `LandingScrollToCook.tsx` (`apps/web/src/features/landing/LandingScrollToCook.tsx`):
  - Pinned ~`340vh` sticky scroll stage scrubbed via GSAP `ScrollTrigger` mapping progress (`0..1`) to transcript stages (`0..4`) with solid `--ink` pill highlights (hierarchy purely via size & weight, zero grey text).
  - Thin 36-bar waveform scrubber with `--accent` playhead (`translate3d`) and `5` accessible `>=44px` stage tick buttons (`01`–`05`).
  - Under `useReducedMotionPolicy()`, renders all 5 steps as an unpinned vertical stack.

## Verification
- Vitest (`scroll-to-cook.test.tsx`): **4/4 PASS**.
- Workspace `lint` (`0` warnings), `typecheck`, & `build`: **PASS** (`52` routes).
- Playwright E2E (`ui-stage-14-scroll-to-cook.spec.ts` desktop & mobile): **2/2 PASS** (`18.7s`, scroll playhead mapping, `20` rapid scroll passes w/ bounded DOM & `0` errors, reduced-motion unpinned stack, `0` Axe serious/critical in light & dark).
- Visual screenshots inspected in `reports/screens/ui-stage-14/`.
