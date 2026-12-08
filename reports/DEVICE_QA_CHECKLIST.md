# Cross-Device QA Checklist (Stage 24)

Automated verification runs in Playwright across **Desktop Chrome (`1440x900`)** and **Mobile Chrome (`390x844`)** in [ui-checkpoint-e.spec.ts](file:///Users/macbookpro/Music/projects/cookingsite/cookalong-web/apps/web/tests/e2e/ui-checkpoint-e.spec.ts). Use this checklist for physical-device verification before release:

| Surface / Condition | Verification Item | Expected Result |
|---|---|---|
| **iOS Safari (17+)** | Safe areas & home-indicator clearance (`AppShell` bottom nav + sticky recipe dock) | `env(safe-area-inset-bottom)` prevents overlap with Home indicator |
| **iOS Safari (17+)** | Audio unlock gesture (`Hear a recipe` / Cooking `Play`) | First user tap unlocks Web Audio `AudioContext` + `HTMLAudioElement` |
| **Android Chrome** | Install PWA banner & `Display: standalone` | `beforeinstallprompt` offers install once without blocking cooking |
| **390x844 Portrait (`xl` text size)** | Cooking mode step text + dock buttons (`Prev`, `Play`, `Next`, `Replay`, `More`) | Zero horizontal overflow (`scrollWidth <= clientWidth`), zero clipped buttons |
| **Landscape (`844x390` / `1024x768`)** | Two-column cooking view | Left column keeps photo + scrubber; right column keeps step instructions |
| **Desktop Chrome / Firefox / Safari** | `LightSwitchCord` pull > 28px & View Transitions circular reveal | Smooth theme switch or clean crossfade fallback on Firefox/Safari |
| **Low-end / Save-Data (`<= 2` cores)** | Landing dissolve & Explore globe | Automatically disables heavy WebGL shaders and displays crisp 2D / region pills fallback |
| **Reduced Motion (`prefers-reduced-motion`)** | Landing, Island, Orb, Delight, Drag lists | Instant or short crossfades; zero bounce/scrub loops; explicit Move up/down controls |
