# Frontend Stage 14 Report — Comments, Step Q&A & Notifications

- **Mode:** `NEXT_PUBLIC_API_MODE=mock` (no live Docker backend running on `:3000`).
- **Delivered:**
  - `apps/web/src/features/comments/RecipeCommentsSection.tsx` wired into `/r/[slug]` (`RecipeQaTab`): step filter, Step FAQ block synced dynamically with pinned questions/answers, composer (`question | comment | tip`), replies, helpful vote toggles, creator Pin/Unpin, author Edit/Delete, report dialog, and strict preservation of backend ranking order without client-side re-sorting.
  - `apps/web/src/lib/sseClient.ts`: reconnectable SSE client tracking `Last-Event-ID`, preserving event order, and deduplicating repeated event IDs.
  - `apps/web/src/features/notifications/NotificationsClient.tsx` (`/notifications`): `All` & `Unread` views, `[Mark all read]`, per-item mark read + target link navigation, live SSE insertion, and empty state.
  - `apps/web/src/features/notifications/NotificationSettingsClient.tsx` (`/settings/notifications`): per-channel & per-type preferences, push permission explainer dialog handling `granted`/`denied`/`dismissed`, and `[Send test notification]`.
  - Logged `PATCH /v1/comments/{commentId}`, `"tip"` comment kind, and `POST /v1/notifications/test` in `reports/backend-requests.md`.
- **Checks:**
  - `corepack pnpm lint`: pass
  - `corepack pnpm typecheck`: pass
  - `corepack pnpm test`: pass (`@cookalong/ui` 4/4, `@cookalong/web` 15 files / 76/76 tests including 4 Stage 14 tests)
  - `corepack pnpm --filter @cookalong/web build`: pass
  - `corepack pnpm --filter @cookalong/web exec playwright test tests/e2e/stage-14-community.spec.ts`: 2/2 passed (desktop `1440x900` + mobile `390x844`), zero console errors, screenshots saved in `reports/screens/stage-14/`.
