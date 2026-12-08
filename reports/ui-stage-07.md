# UI Stage 7 Report — Island Live Activities, SSE, Offline & PiP

## Built
- Created `apps/web/src/lib/island/IslandActivitySync.tsx` (mounted inside `IslandProvider.tsx`) to wire all live app activities into the Island engine:
  - **Cooking timers (`useCookingStore`)**: live 1-second ticking countdown (`formatTimerMs`), pause/resume/cancel controls, one-time background timer warning toast when Notification permission is not granted, automatic `alert` promotion + assertive live announcement when a timer finishes, and cross-route / reload persistence from `cookalong.cooking.v1`.
  - **Audio now-playing (`usePlayerStore`)**: stays quiet until playback starts for the current recipe, then syncs step progress, Play/Pause, Prev/Next, and "Open cooking mode" link across navigation until closed.
  - **Uploads (`useUploadStore`) & Offline downloads/connectivity (`useOfflineStore`)**: aggregate active upload and download progress into the SVG circular `ProgressRing` in `Island.tsx`, emit completion toast on download `ready`, and emit offline / back-online connectivity toasts.
- Created `apps/web/src/lib/island/pipTimer.ts`: progressive `window.documentPictureInPicture` floating timer (`300×120` dark tabular countdown) behind feature detection, exposed via `PictureInPicture2` button in `Island.tsx`.
- Wired real-time **SSE Notifications** (`apps/web/src/features/notifications/NotificationsClient.tsx`) and **AI Build stages** (`apps/web/src/features/studio/ai/AiTabPanel.tsx`) into the Island.

## What to Check
- Start Play + a timer in `/cook/20000000-0000-4000-8000-000000000001`, exit to `/feed` / `/explore` / `/r/lahori-chicken-karahi`, reload, and observe timer persistence + `alert` completion (`reports/screens/ui-stage-07/{desktop-split-light,mobile-alert-dark}.png`).

## Verification Results
- `corepack pnpm --filter @cookalong/web exec vitest run src/lib/island/island.test.tsx src/lib/island/island-activities.test.tsx`: **8/8 passed** (`5` engine tests + `3` fake-timer activity/PiP tests).
- `corepack pnpm lint` & `corepack pnpm typecheck` & `corepack pnpm build`: **PASS** (52 static pages).
- `playwright test tests/e2e/ui-stage-07-activities.spec.ts tests/e2e/stage-08-cooking.spec.ts tests/e2e/stage-09-extras.spec.ts`: **6/6 passed** (`desktop` & `mobile`, 0 Axe serious/critical violations, 0 console/page errors).
