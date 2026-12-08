# UI Stage 8 Report — Voice Orb (Three.js Shader + Mic Reactivity + Fallback)

## Built
- Created `apps/web/src/features/voice/`:
  - `micLevel.ts`: Web Audio `AnalyserNode` (`fftSize: 256`) RMS mic meter (`computeRmsLevel`, `createMicLevelController`) with strict explicit-gesture `getUserMedia`, track cleanup on disable/unmount, permission error states (`denied` / `unavailable`), and deterministic `startFixturePulse` fixture audio generator.
  - `VoiceOrbWebGL.tsx`: lazy-loaded `three` GLSL `ShaderMaterial` `IcosahedronGeometry` sphere registered with `webGLManager` (enforcing single active WebGL context), blending cream/butter/tomato Fresnel highlights across all 5 states (`idle`, `listening`, `thinking`, `speaking`, `error`), DPR capped (`2` desktop / `1.5` mobile), and full GPU disposal (`dispose()` + `forceContextLoss()`).
  - `VoiceOrb.tsx`: `160px` interactive orb button (`aria-pressed`, accessible state & toggle labels, privacy notice cue) with automatic WebGL fallback (`CSS` radial gradient scale) for low-end / `Save-Data` / unsupported browsers and static `reduced-motion` rendering.
- Integrated `VoiceOrb` into:
  - Cooking mode hands-free controls (`CookingExtrasSheets.tsx` Options sheet + `CookingModeClient.tsx` Island `large` state, active only when toggled on by user and automatically paused while recipe voice speaks).
  - `/dev/ui` interactive showcase (`UiGalleryClient.tsx`) with state pills, fixture audio test, CSS fallback switch, and Island preview.

## What to Check
- Visit `/dev/ui` ("Hands-free voice"), cycle all 5 states, run `Test fixture audio`, toggle `Force CSS fallback`, and trigger `Show orb in Island` (`reports/screens/ui-stage-08/{desktop-orb-light,mobile-orb-island-dark}.png`).

## Verification Results
- `corepack pnpm --filter @cookalong/web exec vitest run src/features/voice/voice-orb.test.tsx src/features/cooking/cooking-ui.test.tsx`: **8/8 passed** (`4` Voice Orb + `4` Cooking Mode).
- `corepack pnpm lint` & `corepack pnpm typecheck` & `corepack pnpm build`: **PASS** (52 static pages).
- `playwright test tests/e2e/ui-stage-08-voice-orb.spec.ts tests/e2e/stage-08-cooking.spec.ts`: **4/4 passed** (`desktop` & `mobile`, 0 Axe serious/critical violations, reduced-motion static orb verified, 0 console/page errors).
