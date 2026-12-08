# UI Stage 13 Report — Ingredients Rise & Continuous Scroll Engine

## Built
- Added `LandingIngredientsRise.tsx` (`apps/web/src/features/landing/LandingIngredientsRise.tsx`) and mounted inside `LandingPageClient.tsx` below `LandingHero`.
- Synced `6` ingredient cutouts (`tomato`, `green chili`, `onion half`, `garlic`, `coriander`, `lemon`) mapped to waveform bar positions via GSAP `ScrollTrigger` (`scrub: true`), translating from `+60px` to `0`, scaling `0.7 -> 1`, easing opacity, and gently floating (`landing-idle-float` in `globals.css`) once settled (disabled under reduced motion and low-end/Save-Data).
- Synced the `tomato · chili · onion · garlic · coriander · lemon` strip with an active `--ink` pill + `--text-inverse` highlight over a seamless `<= 6%` continuous warm radial wash.
- Fixed pill `<span>` dark-mode contrast lag by removing `transition-colors duration-200` on theme-token highlights.

## Verification
- Vitest (`assets.test.tsx`, `hero.test.tsx`, `ingredients-rise.test.tsx`): **10/10 PASS**.
- Workspace `lint` (`0` warnings), `typecheck`, & `build`: **PASS** (`52` routes built cleanly).
- Playwright E2E (`ui-stage-13-ingredients.spec.ts` desktop & mobile): **2/2 PASS** (`15.0s`, forward scrub, upward reversible scrub, `0` horizontal overflow, `0` Axe serious/critical violations in light & dark).
- Visual screenshots inspected in `reports/screens/ui-stage-13/`.
