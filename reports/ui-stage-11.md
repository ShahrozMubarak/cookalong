# UI Stage 11 Report — Landing Asset Pipeline & Placeholder Cutouts

## Built
- Written complete Astra shot list, lighting/angle prompts, audio specs, and light/dark edge-halo QA checklist in `reports/ASSET_BRIEF.md`.
- Built `scripts/process-assets.ts` (`pnpm run landing:assets`):
  - Generates `16` transparent organic SVG placeholder cutouts (`ingredient-tomato`, `ingredient-green-chili`, `ingredient-onion-half`, `ingredient-garlic`, `ingredient-coriander`, `ingredient-lemon`, `dish-stage-1..5`, `hero-dish`, `family-recipe-card`, `studio-step-1..3`) with explicit widths/heights and inline blur data URIs.
  - Synthesizes `5` 16-bit PCM WAV files (`sample-voice.wav` 8.0s + `sizzle.wav`, `boil.wav`, `chop.wav`, `whistle.wav` 2.4s loops) in `apps/web/public/landing/audio/`.
  - Auto-detects real files placed in `apps/web/public/landing/raw/` (with optional dynamic `sharp` WebP/AVIF + LQIP processing or direct passthrough) and outputs typed `apps/web/src/features/landing/assetManifest.generated.ts`.
- Built typed loader (`apps/web/src/features/landing/assets.ts`), `<CutoutImage />` (`CutoutImage.tsx`, `<picture>` AVIF/WebP fallback, zero-CLS explicit aspect ratio, contact shadow `.landing-cutout-shadow` + dark-mode rim brightness in `globals.css`), and unit tests (`assets.test.tsx`).

## Verification
- `corepack pnpm run landing:assets`: Generated `16` image assets and `5` WAV audio files cleanly.
- Vitest (`assets.test.tsx`): **3/3 PASS**.
- Workspace `lint` & `typecheck`: **PASS** (`0` errors, `0` warnings).

## What to Supply (User Action When Ready)
- Drop real transparent PNG/WebP images & real voice/sfx WAVs into `cookalong-web/apps/web/public/landing/raw/` per `reports/ASSET_BRIEF.md` and run `corepack pnpm run landing:assets` — swap-in requires zero code changes.
