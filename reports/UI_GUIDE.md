# Cookalong UI, Motion, and Delight Architecture Guide

## 1. Design Tokens (60 / 30 / 10 System)
Defined in `packages/ui/src/tokens.css` and `apps/web/src/app/globals.css`:
- **60% Canvas & Surfaces:**
  - Light: `--canvas: #F7F4EE`, `--surface: #FFFFFF`, `--surface-2: #FBF9F4`
  - Dark: `--canvas: #0B0B0C`, `--surface: #151516`, `--surface-2: #1E1E20`
- **30% Ink & Pastels:**
  - `--ink: #0B0B0C` (light) / `#FFFFFF` (dark)
  - Pastels (max 2–3 wide cards per page): `--butter`, `--sage`, `--blush`, `--cream`
- **10% Accent:**
  - `--accent: #F2705C` (`--accent-press: #E25A46`). Reserved for waveform center bars, playhead, Record trigger, timer rings, progress fills, active tab dot, and flagged bars. Never carries small text; any text on `--accent` is strictly `#000000`.
- **Text Rule:** Pure `#000000` (light) or `#FFFFFF` (dark) via `--text` / `--text-inverse`. Hierarchy comes from font size and weight (`Inter Variable`: `800` display, `700` headings, `600` body/UI) and `.tabular-nums` for all timers, quantities, and analytics.

## 2. Motion & Single-WebGL Contract
Defined in `apps/web/src/lib/motion/`:
- **Motion types:** Reveal (fade + 12–24px rise), Scrub (scroll-linked), and Morph (Island, View Transitions, liquid wipe).
- **Springs:** `SPRING.soft` (`170/22`), `SPRING.snappy` (`320/28`), `SPRING.island` (`380/30/0.9`), `SPRING.cord` (`240/14`).
- **Easers:** `EASING.out` (`cubic-bezier(0.22, 1, 0.36, 1)`), `EASING.inOut` (`cubic-bezier(0.65, 0, 0.35, 1)`).
- **Reduced Motion:** `useReducedMotionPolicy()` checks `uiStore.reducedMotionOverride`, OS `prefers-reduced-motion`, and `Save-Data`; Section 10 fallbacks replace scrubs/springs/WebGL with clean static states or instant crossfades.
- **Single WebGL Context:** All Three.js canvases (`DishDissolveWebGL`, `VoiceOrbWebGL`, `ExploreGlobe`) lazy-load `three` dynamically and coordinate ownership through `webGLManager` with `document.hidden` pause and GPU disposal on unmount.

## 3. Component & Delight Catalog
- **Global Shell:** Frosted translucent `AppShell`, mobile bottom tabs (`env(safe-area-inset-bottom)`), `LightSwitchCord` (pendulum drag/tap + View Transitions circular reveal + transient `kitchenMode`), and morphing top-center `Island` (`idle`, `compact`, `medium`, `large`, `split`, `alert` + `ProgressRing` + optional PiP).
- **Landing (`apps/web/src/features/landing/`):** Native Next.js Scenes 1–9 (`LandingHero` + `VoiceLineCanvas`, `LandingIngredientsRise`, `LandingScrollToCook` + `DishDissolveWebGL`, `LandingScenes3To5`, `LandingScenes6To9`) using only `2` wide pastel cards (`<= 3` rule) and `CutoutImage` photography merged onto `--canvas`.
- **Delight Budget (`apps/web/src/components/delight/`):** `delightBudget` enforces at most `1` delight trigger per screen across `ReceiptPrint`, `PolaroidDevelop`, `SpiceJar`, `StickerPeel`, and `TicketTear`.
- **Interactive Modules:** `VoiceOrb` (hands-free Web Audio shader), `ReorderList` (mouse, 350ms touch long-press, `Space` + Arrows, Move up/down buttons), `OnboardingMoment` (Verified stamp, magnetic chips, waveform emblem), `ExploreGlobe` (lazy region filter + WebGL), and `AiTabPanel` waveform-split timeline (no pots).

## 4. Asset Pipeline & Astra Swap-In
- See [ASSET_BRIEF.md](file:///Users/macbookpro/Music/projects/cookingsite/cookalong-web/reports/ASSET_BRIEF.md).
- Place final transparent alpha cutouts and normalized PCM WAV loops under `apps/web/public/landing/raw/` and run:
  ```bash
  corepack pnpm run landing:assets
  ```
  to regenerate `apps/web/src/features/landing/assetManifest.generated.ts` with zero code edits.
