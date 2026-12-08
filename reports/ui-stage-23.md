# UI Stage 23 — Accessibility and Section 10 Reduced Motion Audit

## Built
- Upgraded focus outline in [LightSwitchCord.tsx](file:///Users/macbookpro/Music/projects/cookingsite/cookalong-web/apps/web/src/components/LightSwitchCord.tsx) to `focus-visible:outline-[3px] focus-visible:outline-[var(--text)]` across light & dark themes, preserving `>= 44px` touch targets and `aria-pressed` semantics.
- Created [ui-a11y-reduced-motion.test.tsx](file:///Users/macbookpro/Music/projects/cookingsite/cookalong-web/apps/web/src/features/hardening/ui-a11y-reduced-motion.test.tsx) verifying Section 10 reduced-motion parity across Hero bars + audio level progressbar, Ingredients rise, Scroll-to-Cook stacked mode, VoiceOrb static fallback, LightSwitchCord instant toggle, View Transitions fallback, and immediate final states on Receipt, Polaroid, SpiceJar, Sticker, and TicketTear.

## Verified
- `corepack pnpm --filter @cookalong/web typecheck` -> PASS.
- `corepack pnpm --filter @cookalong/web test src/features/hardening/ui-a11y-reduced-motion.test.tsx src/features/dev/tokens.test.ts src/components/reorder/reorder.test.tsx src/lib/island/island.test.tsx` -> `17/17` PASS.

## Next
- Stage 24 (Cross-device QA checklist, safe-area audit, and full `ui-checkpoint-e.spec.ts` suite).
