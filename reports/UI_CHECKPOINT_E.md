# UI Checkpoint E — Final (Blocks D + E, Stages 16–25)

## Summary
Stages 16–25 are built and committed. The final cumulative gate passes: lint (0 warnings), typecheck, `194/194` Vitest (`5` UI + `189` Web), production build (`52/52` static pages; `/` = `21.6 kB`, First Load JS `315 kB`), and **`106/106` Playwright** (`10.6m`, desktop 1440x900 + mobile 390x844). Per the user's instruction, no Checkpoint D run was done after Stage 20.

## Verification

| Feature | Test | Result | Evidence | Fix |
|---|---|---|---|---|
| Install / lint / typecheck | `pnpm install --frozen-lockfile`, `lint`, `typecheck` | PASS | lockfile up to date; 0 lint warnings | — |
| Unit/component | `pnpm test` | PASS | `194/194` | `sha256Hex` copied the buffer into the current realm (jsdom `SubtleCrypto` cross-realm failure) |
| Production build | `pnpm build` | PASS | `52/52` pages, `/` 21.6 kB / 315 kB | — |
| Full E2E | `playwright test` | PASS | `106/106` in 10.6m | `RecipeCard` set `view-transition-name` statically, so duplicate cards broke the theme transition; it is now set only on click. `ui-checkpoint-e.spec.ts` used label "More" instead of "Options". |
| Landing 1–9 | `ui-checkpoint-e.spec.ts` | PASS | 2 `data-landing-card`s, no glow, Inter only, no pot text, slider scaling, CTA wake | — |
| Cooking XL + Kitchen | `ui-checkpoint-e.spec.ts` | PASS | no horizontal overflow at 390x844 | — |
| Reduced motion, 20 theme toggles, Axe 2A/2AA | `ui-checkpoint-e.spec.ts` | PASS | 0 serious/critical, 0 console/page errors | — |
| Screenshots | `reports/screens/ui-checkpoint-e/` | Partly inspected | landing, explore, cooking (desktop + mobile), studio-dark viewed | see known issues |

## Known issues (honest)
- **Studio dark mode:** the active left-rail item ("Overview") shows grey text on a light-grey pill (visible in `desktop-studio-dark.png`). It is low contrast and was not caught by Axe. Needs a follow-up fix.
- **Explore (light):** cuisine, diet and tag links still use bordered boxes (Stage 17 restyled only the cards).
- **Mobile cooking header:** controls wrap onto 3 rows, and the screenshot ends before the control dock.
- I only inspected 5 of the checkpoint screenshots; the other light/dark and mobile ones were not viewed.
- The Fastify API (`:3000`) was offline, so all E2E ran in MSW mock mode.
- `lighthouse` CLI is not installed; no Lighthouse scores. Frame timing was checked only on the hero.
- Landing assets are still placeholders; drop real files in `apps/web/public/landing/raw/` and run `pnpm run landing:assets`.
- `apps/landing` is retained pending your decision.
