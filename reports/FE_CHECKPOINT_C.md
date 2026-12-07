# Frontend Checkpoint C Report (Stages 11–15 + Regression A & B)

- **Environment / Mode:** `NEXT_PUBLIC_API_MODE=mock` (live backend at `http://127.0.0.1:3000` was offline during Checkpoint C).
- **Lighthouse CLI:** `which lighthouse` returned not found locally; WCAG 2A/2AA automated accessibility was audited across all Block C routes via `@axe-core/playwright`.

## 1. Command & Check Summary (All Ran After Final Edit)
- `corepack pnpm install --frozen-lockfile`: **PASS** (lockfile up to date)
- `corepack pnpm gen:api && git diff --exit-code packages/client/src/schema.d.ts`: **PASS** (0 diff vs `recipevoice-api/openapi.json`)
- `corepack pnpm lint`: **PASS**
- `corepack pnpm typecheck`: **PASS** (5 workspace packages checked)
- `corepack pnpm test`: **PASS** (`@cookalong/ui`: `4/4` tests; `@cookalong/web`: `16` test files / `82/82` tests)
- `corepack pnpm --filter @cookalong/web build`: **PASS** (Next.js production build + Serwist `/sw.js`)
- `corepack pnpm --filter @cookalong/web exec playwright test`: **42 passed (3.3m)** (`desktop` `1440x900` + `mobile` `390x844` touch across Checkpoint A, Checkpoint B, Checkpoint C, and Stages 6–15)

## 2. Block C Scenario Coverage (`C1`–`C7`)
- **C1 (Feed, Explore, Trending, Profiles):** Shared `RecipeCard` (AI flag, offline `Downloaded` badge, Save + guest login redirect, quick menu, `IntersectionObserver` 50%/1s impression), `/feed` (`Continue cooking`, `For you` infinite scroll, pull-to-refresh, `sessionStorage` scroll restoration, `?empty=1`), `/explore`, `/trending`, and `/u/[handle]`.
- **C2 (Search):** `/search` URL-synced filters inside `<Suspense>`, `/v1/search/suggest`, recent searches, saved searches (`/v1/saved-searches`), typo-tolerance banner (`karahii` -> `karahi`), empty-state Fridge CTA, and non-dropped profile `avoid_allergens` across Clear all.
- **C3 (Fridge Search):** `/fridge` ingredient autocomplete chips, editable pantry staples sheet (`/v1/me` `prefs.pantry_staples`), `POST /v1/search/fridge` ranked by fewest missing with substitution hints, and `[Add missing to shopping list]`.
- **C4 (Social & Cookbooks):** `useOptimisticSocialToggle` + in-flight mutex locking preventing spam double-clicks, error rollback, `uploadStub.ts` client validation, `/cookbooks` & `/cookbooks/[id]` CRUD/keyboard+drag reorder/visibility/share, `/c/[cookbookId]`, and `CookPostComposer` on `/r/[slug]`.
- **C5 (Comments & Step Q&A):** `RecipeCommentsSection` preserving exact backend ranking order without client re-sort, step filter, Step FAQ synced dynamically with pinned Q&A (verified Step 3 ask -> creator pin -> FAQ), replies, helpful votes, author edit/delete, and report dialog.
- **C6 (Notifications & SSE):** `ReconnectableSseClient` (`Last-Event-ID` tracking, dedupe, event order), `/notifications` (`Unread`/`All`, `[Mark all read]`, per-item read + navigation), and `/settings/notifications` (per-channel/type toggles, push explainer handling `granted`/`denied`/`dismissed`, `[Send test notification]`).
- **C7 (Library & All Settings):** `/saved`, `/history`, `/lists*` (aisle grouping, inline qty/unit edit, `[Merge duplicates]`, `[Clear checked]`, `[Share list]`), `/settings/profile` (live handle availability check), `/settings/preferences`, `/settings/privacy` (analytics consent toggle, export polling `queued` -> `ready`, multi-step account deletion), and `/settings/accessibility` (global `data-text-size` & `data-reduced-motion` synced onto `<html>`).

## 3. Accessibility & Screenshots
- **`@axe-core/playwright` (WCAG 2A / 2AA):** Zero `serious` or `critical` violations on both `desktop` (`1440x900`) and `mobile` (`390x844`) across `/feed`, `/explore`, `/trending`, `/search`, `/fridge`, `/u/chef_zainab`, `/cookbooks`, `/c/50000000-0000-4000-8000-000000000002`, `/notifications`, `/settings/notifications`, `/saved`, `/history`, `/lists`, `/settings/profile`, `/settings/preferences`, `/settings/privacy`, and `/settings/accessibility`, alongside full regression on Checkpoint A & B routes.
- **Screenshots:** Saved under `reports/screens/stage-11/` through `reports/screens/stage-15/` and `reports/screens/checkpoint-c/`.
