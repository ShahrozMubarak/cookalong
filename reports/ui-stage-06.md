# UI Stage 6 Report — Morphing Island Engine & Toast Bridge

## Built
- Implemented the Island Engine in `apps/web/src/lib/island/`:
  - `types.ts`: all 8 activity kinds & strict priority hierarchy (`voice-listening: 80` > `alert: 70` > `audio-playing: 60` > `timer-running: 50` > `progress: 40` > `notification: 30` > `toast: 20` > `idle: 10`), and exact dimensions for `idle` (`92×32`), `compact` (`180×36`), `split` (`264×36`), `medium` (`340×72`), `large` (`340×168`), and `alert` (`340×72`).
  - `store.ts`: Zustand store, `island.{show,update,end,showToast,expand,collapse,dismissCurrent,setHoverPaused,clearAll}`, `useIsland()` hook, priority-ordered ephemeral queue (max 3 items, 3000ms auto-dismiss with hover pause/resume remainder tracking), `split` pairing for 2 items, and `+N` overflow expansion to `large`.
  - `Island.tsx`: fixed top-center `--island` capsule morphing width/height/border-radius with `SPRING.island` (`useReducedMotionPolicy()` instant swap fallback), `<AnimatePresence mode="popLayout">` blurred content swaps, swipe-up rubber-band dismiss (`drag="y"`), click-outside collapse, global `g` + `i` focus shortcut, `Escape` dismiss, one-shot `island-alert-pulse` ring, and `aria-live="polite"|"assertive"` status region.
  - `IslandProvider.tsx`: mounts `<Island />` and bridges `@cookalong/ui` `ToastProvider` notifications into the Island queue without breaking `useToast()`.
- Added `copy.island` in `packages/config/src/copy.ts`, `@keyframes island-alert-pulse` in `apps/web/src/app/globals.css`, wired `<IslandProvider>` in `apps/web/src/app/layout.tsx`, and added the **Island Engine** interactive demo section in `apps/web/src/features/dev/UiGalleryClient.tsx`.

## What to Check
- Visit `/dev/ui` ("Island Engine") to cycle all 6 visual states (`idle`, `compact`, `split`, `medium`, `large`, `alert`) and trigger `useToast()` routing + `g` then `i` keyboard focus (`reports/screens/ui-stage-06/{desktop-split-light,mobile-large-dark}.png`).

## Verification Results
- `corepack pnpm test`: **136/136 passed** (`@cookalong/ui`: `1` file / `5` tests; `@cookalong/web`: `29` files / `131` tests, including `5/5` fake-timer tests in `src/lib/island/island.test.tsx`).
- `corepack pnpm lint` & `corepack pnpm typecheck` & `corepack pnpm build`: **PASS** (52 static pages).
- `playwright test tests/e2e/ui-stage-06-island.spec.ts`: **2/2 passed** (`desktop` 5.2s with 60fps median frame delta `<18.5ms`, `mobile` 3.9s, 0 Axe serious/critical violations, 0 horizontal overflow, 0 console/page errors).
