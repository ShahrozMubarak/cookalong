# UI Stage 16 — Landing Scenes 6–9, TicketTear, and Footer

## Built
- Added Scene 6 (`Scale`), Scene 7 (`Studio` blush card), Scene 8 (`Family voices`), Scene 9 (`Final CTA`), footer links, and `TicketTear` copy to [copy.ts](file:///Users/macbookpro/Music/projects/cookingsite/cookalong-web/packages/config/src/copy.ts).
- Built reusable [TicketTear.tsx](file:///Users/macbookpro/Music/projects/cookingsite/cookalong-web/apps/web/src/components/delight/TicketTear.tsx) (pointer-drag tear across dotted perforation line with `SPRING.soft` split, always-accessible `Start` fallback button, and reduced-motion instant state).
- Extended [VoiceLineCanvas.tsx](file:///Users/macbookpro/Music/projects/cookingsite/cookalong-web/apps/web/src/features/landing/VoiceLineCanvas.tsx) with a `dormant` flat-line mode that springs awake smoothly on hover/focus.
- Built [LandingScenes6To9.tsx](file:///Users/macbookpro/Music/projects/cookingsite/cookalong-web/apps/web/src/features/landing/LandingScenes6To9.tsx) and mounted it in [LandingPageClient.tsx](file:///Users/macbookpro/Music/projects/cookingsite/cookalong-web/apps/web/src/features/landing/LandingPageClient.tsx):
  - **Scene 6:** Interactive servings slider (`2–16`, `tabular-nums`), live ingredient scaling, 3-dish iOS-Clock-style vertical timeline, and `TicketTear` link to `/dawat`.
  - **Scene 7:** Second and final wide pastel card (`bg-[var(--blush)]`, keeping total `[data-landing-card]` count at `2 <= 3`) with segmented waveforms, `CutoutImage` thumbnails, and a flagged step drop-off bar in `--accent`.
  - **Scene 8:** Quiet unboxed family-voices section with `family-recipe-card` cutout and gesture-gated `sharedUnlock` sample playback.
  - **Scene 9 + Footer:** Dormant `VoiceLineCanvas` waking on CTA hover/focus plus pure `#000`/`#FFF` Apple-style footer.

## Verified
- `corepack pnpm typecheck` -> PASS (`packages/config`, `packages/client`, `packages/ui`, `apps/web`).
- `corepack pnpm --filter @cookalong/web test src/features/landing/scenes-6-to-9.test.tsx src/features/landing/scenes-3-to-5.test.tsx src/components/delight/delight.test.tsx` -> `11/11` tests PASS.

## Next
- Stage 17 (Home, recipe page, cards, imagery merge).
