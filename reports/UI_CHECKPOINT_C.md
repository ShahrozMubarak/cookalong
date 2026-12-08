# UI Checkpoint C — Block C (Stages 11–15)

## Summary

All Block C gates passed with zero errors, zero warnings, and `104/104` Playwright E2E tests passing (`169/169` Vitest tests, `52` static pages built). The native Next.js landing experience (`apps/web/src/features/landing`) is live on `/` with the processed asset pipeline (`16` SVG cutouts + `5` PCM WAV loops), interactive Canvas 2D "The Voice Line" hero, reversible ScrollTrigger ingredients rise, Three.js WebGL Scroll-to-Cook dissolve stage, gesture-gated sound chips, single `--sage` Ask card, and live `Island` handoff.

## Stages Covered

- **UI Stage 11 (`acb478f`)**: Created `reports/ASSET_BRIEF.md`, `scripts/process-assets.ts` (`pnpm run landing:assets`), `16` SVG cutouts + `5` PCM WAV loops (`apps/web/public/landing/`), `assetManifest.generated.ts`, `assets.ts`, `CutoutImage.tsx` (`.landing-cutout-shadow`), and `assets.test.tsx` (`3/3`).
- **UI Stage 12 (`0423549`)**: Replaced `LandingMount` on `/` with native `LandingHero.tsx`, Canvas 2D `VoiceLineCanvas.tsx` (`96/48` bars, `7` `--accent` center bars, speech bursts, pointer/scroll/FFT-256 reactivity, reduced-motion static meter), `sharedUnlock.ts`, `LandingPageClient.tsx`, unified `MotionProvider.tsx`, `copy.landing`, `hero.test.tsx` (`11/11`), and `ui-stage-12-hero.spec.ts` (`12/12`).
- **UI Stage 13 (`1f60e7e`)**: Built `LandingIngredientsRise.tsx` (`ScrollTrigger` reversible scrub, `landing-idle-float`, `--ink` label pills with dark-mode fix, `<=6%` radial tint wash), `ingredients-rise.test.tsx` (`10/10`), and `ui-stage-13-ingredients.spec.ts` (`2/2`).
- **UI Stage 14 (`2b63ef3`)**: Built `LandingScrollToCook.tsx` + `DishDissolveWebGL.tsx` (lazy `three` GLSL premultiplied-alpha dissolve via `webGLManager`, `ScrollTrigger` playhead, `--accent` scrubber, reduced-motion stacked fallback), `scroll-to-cook.test.tsx` (`4/4`), and `ui-stage-14-scroll-to-cook.spec.ts` (`2/2` across `20` scroll passes).
- **UI Stage 15 (`acd62a2`)**: Built `LandingScenes3To5.tsx` (gesture-gated Sizzle/Simmer/Chop/Whistle chips driving `VoiceLineCanvas`, single `--sage` Ask-on-step card, Scene 5 live `Island` demo with unconditional `island.end(LANDING_DEMO_ISLAND_ID)` unmount cleanup), fixed `useReveal.ts` `IntersectionObserver` guard, `scenes-3-to-5.test.tsx` (`3/3`), and `ui-stage-15-scenes.spec.ts` (`2/2`).

## Verification Matrix

| Feature | Test | Result | Evidence | Fix |
|---|---|---|---|---|
| Workspace dependencies | `corepack pnpm install --frozen-lockfile` | PASS | Lockfile up to date (`Done in 1.6s`) | — |
| Lint & formatting | `corepack pnpm lint` | PASS | `0` errors, `0` warnings (`Done in 8.9s`) | — |
| TypeScript check | `corepack pnpm typecheck` | PASS | `packages/config` `1.1s`, `packages/client` + `packages/ui` `3.9s`, `apps/web` `4.8s` | — |
| Unit & component suites | `corepack pnpm test` | PASS | `169/169` passed (`@cookalong/ui`: `1` file / `5` tests; `@cookalong/web`: `38` files / `164` tests) | — |
| Production Next.js build | `corepack pnpm build` | PASS | `52/52` static pages + `/sw.js`; `/` `20.9 kB`, First Load JS `307 kB` (shared `104 kB`) | — |
| Full E2E + Checkpoint C suite | `corepack pnpm --filter @cookalong/web exec playwright test` (`ui-checkpoint-c.spec.ts`) | PASS | `104/104` passed (`11.6m`) across `desktop` (`1440x900`) and `mobile` (`390x844`), light/dark, reduced motion, & Axe WCAG 2A/2AA | — |
| Visual screenshots | `reports/screens/ui-checkpoint-c/{desktop-hero-light,desktop-cook-light,desktop-island-dark,mobile-island-dark}.png` | PASS | Crisp `#000`/`#FFF` contrast, `--accent` `#F2705C` active waveform/scrubber/Island icon, zero clipping or horizontal overflow | — |

## Known Issues & Scope Notes

- **API offline (mock mode):** Fastify backend on `127.0.0.1:3000` is offline; Playwright E2E suite executed under `NEXT_PUBLIC_API_MODE=mock` with MSW mocks.
- **Lighthouse CLI unavailable:** Global `lighthouse` CLI is not installed in this environment, so runtime Core Web Vitals were checked via Playwright median frame delta (`<22ms`) and Next.js production bundle output rather than a Lighthouse CLI trace.
- **Placeholder Astra assets active:** Curated SVG cutouts and procedural PCM WAVs are active so the asset pipeline runs offline; drop user-generated Astra assets into `apps/web/public/landing/raw/` and re-run `corepack pnpm run landing:assets` when ready.

## Next Step

Await user approval to begin **Block D (Stages 16 to 20)**.
