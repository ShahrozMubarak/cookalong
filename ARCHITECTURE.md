# Cookalong Frontend Architecture

## Routing & Shell Architecture

- `apps/web/src/components/AppShell.tsx` renders desktop top navigation, mobile bottom tabs, search suggestions, notification bell/unread badge, verification/offline/SW banners, and persistent cooking mini-player.
- **Full-Screen Shell Bypass:** `AppShell` automatically bypasses navigation chrome on:
  - `/` (Landing page)
  - `/cook/[recipeId]` (Distraction-free voice/audio cooking mode)
  - `/dawat/[planId]/run` (Full-screen multi-dish counter run mode)
- Next.js 15 App Router dynamic pages accept `params: Promise<{ ... }>` and client pages reading query parameters wrap `useSearchParams()` inside `<Suspense>`.

## Auth, RBAC & Open-Redirect Safety

- **Edge Middleware (`apps/web/src/middleware.ts`):** Protects private/role routes and preserves `?returnTo=...`.
- **Client Guard (`apps/web/src/features/auth/components/AuthGuard.tsx`):** Checks `useSession()` (`loading` / `guest` / authenticated), enforces `allowedRoles` (`creator`, `moderator`, `admin`), redirects suspended accounts to `/suspended`, and sanitizes `returnTo` with `sanitizeReturnTo()` (`apps/web/src/lib/intent.ts`) to reject `//`, protocol schemes, or backslash tricks.
- **API Client (`apps/web/src/lib/api.ts`):** Creates `@cookalong/client` pointing to `/api` (browser) or `API_PROXY_TARGET` (SSR). Errors map cleanly through `mapApiError()` (`apps/web/src/lib/errors.ts`).

## Core Engines (`apps/web/src/lib/`)

- **Audio Engine (`lib/audio/`):** `AudioEngine` (Opus/AAC `canPlayType` probe + codec fallback, double-element gapless step preload, `requestAnimationFrame` clock only while playing, Media Session metadata/handlers), `SfxBus` (Web Audio ducking gain chain + timer completion chimes), and binary-search media sync (`sync.ts` for step photos, word-level transcript highlight, and sound cues).
- **Cooking Engine (`lib/cooking/`):** Epoch `endsAt` timers (`timers.ts`) immune to background throttling and clock skew, resilient session sync outbox (`sessionSync.ts` with `pagehide` beacon), `WakeLockController` (`wakeLock.ts` with `visibilitychange` re-acquire), and speech-recognition voice command parser (`voiceControl.ts`).
- **Offline & PWA (`lib/offline/` & `apps/web/src/app/sw.ts`):** Dexie offline pack manifest & SHA-256 verification (`SubtleCrypto`), update checks (`POST /v1/offline/check`), queued offline analytics/sessions/saves, and custom Serwist HTTP `Range` (`206 Partial Content`) handler for offline audio scrubbing.
- **Analytics (`lib/analytics/`):** Batched event queue (`POST /v1/events`) with offline Dexie persistence, 7-day staleness pruning, and privacy opt-out enforcement.
- **Studio (`lib/studio/`):** Client image crop/compression (`imageCompress.ts`), IndexedDB-backed MediaRecorder with level meter & mime fallback (`recorder.ts`), and presigned/multipart resumable upload queue with tab-close warning (`uploadManager.ts`, `uploadStore.ts`).

## State Boundaries

- **Server Cache:** TanStack Query with centralized key factories in `apps/web/src/lib/query-keys.ts` (`authKeys`, `recipeKeys`, `feedKeys`, `searchKeys`, `fridgeKeys`, `libraryKeys`, `communityKeys`, `studioKeys`, `dawatKeys`, `vaultKeys`, `opsKeys`).
- **Ephemeral / Device UI State:** Zustand stores (`uiStore`, `cookingStore`, `offlineStore`, `uploadStore`).
- **Large Binary & Offline Queue Storage:** IndexedDB via Dexie + Cache Storage via Serwist.
