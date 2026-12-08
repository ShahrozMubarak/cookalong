# UI Stage 4 Report — AppShell, Navigation & Responsive Gutters

## Built
- Restyled `apps/web/src/components/AppShell.tsx`:
  - Frosted translucent sticky top bar (`--canvas-translucent`, `backdrop-blur-lg backdrop-saturate-150`) with crisp `lucide-react` icons, pill search combobox, active nav indicator dots (`--accent`), compact desktop spacing across `lg`/`xl`/`2xl`, and desktop `[data-testid="desktop-cord-slot"]`.
  - Mobile 5-tab fixed bottom bar (`Home`, `Explore`, `+Create`, `Saved`, `Me`) with translucent surface, safe-area inset padding, `44px+` touch targets, and `--accent` active dot.
  - Rounded pill left section rail (`Profile`/`Studio`/`Mod`/`Admin`), `max-w-[var(--content-max)]` content container with responsive `--gutter-*` padding, and clean footer with mobile bottom bar clearance.
- Fixed two regressions uncovered during Stage 4 verification:
  - `apps/web/src/app/globals.css`: removed unlayered `h1, h2, h3` color override that clobbered `apps/landing` light heading text on dark sections.
  - `apps/web/src/lib/session.tsx` & `apps/web/src/features/auth/components/GoogleCallbackView.tsx`: populated session query cache and returned an awaitable `refetch()` promise before navigating to `/feed` in OAuth callback.
  - `packages/ui/src/inputs.tsx`: switched `<Input>` transition to `transition-[border-color]` so dark/light switches snap cleanly without mid-grey lag.

## What to Check
- Inspect `reports/screens/ui-stage-04/{desktop,mobile}-shell-{light,dark}.png`.

## Verification Results
- `corepack pnpm lint` & `corepack pnpm typecheck` & `corepack pnpm build`: **PASS** (52 static pages).
- `playwright test tests/e2e/ui-stage-04-shell.spec.ts`: **2/2 passed** (`desktop` & `mobile`, 0 horizontal overflow across `360/390/768/1024/1440` in light & dark, keyboard skip-link focus).
- `playwright test tests/e2e/checkpoint-a.spec.ts`: **10/10 passed** prior to the final CSS padding/input-transition tweak (including `/` Axe WCAG scan & Google OAuth callback).
