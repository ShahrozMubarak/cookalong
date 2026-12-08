# UI Stage 22 — Performance Pass & Bundle Audit

## Built
- Added `document.hidden` idle render skips to [VoiceOrbWebGL.tsx](file:///Users/macbookpro/Music/projects/cookingsite/cookalong-web/apps/web/src/features/voice/VoiceOrbWebGL.tsx) and [DishDissolveWebGL.tsx](file:///Users/macbookpro/Music/projects/cookingsite/cookalong-web/apps/web/src/features/landing/DishDissolveWebGL.tsx) so WebGL GPU draw calls pause cleanly when tabs background.
- Fixed the React Hook dependency warning in [VerifyEmailView.tsx](file:///Users/macbookpro/Music/projects/cookingsite/cookalong-web/apps/web/src/features/auth/components/VerifyEmailView.tsx).
- Added [performance-pass.test.ts](file:///Users/macbookpro/Music/projects/cookingsite/cookalong-web/apps/web/src/lib/motion/performance-pass.test.ts) enforcing single-context `webGLManager` mutual exclusion, adaptive bar-count halving, and zero static `"three"` imports across `apps/web/src/`.

## Verified
- `corepack pnpm --filter @cookalong/web test src/lib/motion/performance-pass.test.ts` -> `3/3` PASS.
- `corepack pnpm --filter @cookalong/web build` -> PASS (`52/52` static pages + `/sw.js`; `/` = `21.6 kB`, First Load JS `315 kB`).

## Next
- Stage 23 (Accessibility and Section 10 reduced-motion parity audit).
