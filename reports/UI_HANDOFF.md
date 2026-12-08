# Cookalong UI Design Phase Handoff

> **Status: UI, Motion & Delight Phase (Stages 1–25) Complete.**
> See [UI_GUIDE.md](file:///Users/macbookpro/Music/projects/cookingsite/cookalong-web/reports/UI_GUIDE.md) for the live 60/30/10 design system, motion springs, single-WebGL architecture, delight budget, and [ASSET_BRIEF.md](file:///Users/macbookpro/Music/projects/cookingsite/cookalong-web/reports/ASSET_BRIEF.md) for swapping final Astra cutouts/audio.

Behavioral structure, data flows, state machines, engines, accessibility roles, and routes are complete and tested alongside the full Apple-inspired UI, motion, Island, and delight implementation (`apps/landing` remains preserved in git history pending user sign-off).

---

## 1. Styling Extension Points (Do Not Touch Feature Logic)

- **Design Tokens:**
  - `packages/ui/src/tokens.css`: `--ui-bg`, `--ui-fg`, `--ui-muted`, `--ui-surface`, `--ui-border`, `--ui-focus`, `--ui-radius`, `--ui-touch-min` (`44px`), `--ui-space-1..6`, `.ui-touch-target`, `.ui-skip-link`, `.ui-sr-only`.
  - `apps/web/src/app/globals.css`: `--bg`, `--fg`, `--muted`, `--surface`, `--border`, `--focus`, `--touch-min`, plus global accessibility overrides (`html[data-text-size="large" | "xl"]`, `html[data-reduced-motion="true"]`).
- **Primitives Library (`packages/ui/src/`):**
  - `controls.tsx`: `Button` (`primary` | `secondary` | `ghost` | `danger`), `IconButton`, `Chip`, `Badge` (`neutral` | `info` | `warn`), `Avatar`.
  - `inputs.tsx`: `Input`, `Textarea`, `Select`, `Checkbox`, `Switch`, `Slider`.
  - `overlay.tsx`: `Tabs`, `Dialog`, `Sheet` (responsive side drawer on `>=768px`, bottom sheet on mobile), `Popover`, `Menu`, `Tooltip`, `ToastProvider` / `useToast`.
  - `data.tsx`: `Skeleton`, `EmptyState`, `ErrorState`, `InfiniteList`.
  - `a11y.tsx`: `SkipLink`, `VisuallyHidden`, `LiveRegion`, `useMediaQuery`, `useReducedMotion`.

---

## 2. Screen & State Inventory (All 62 App Router Routes)

Every route uses `Skeleton` while fetching, `EmptyState` when collections are empty, `ErrorState` on failures/timeouts, offline fallback messaging when `offlineStore.online === false`, and `AuthGuard` (`loading` -> redirect `/login?returnTo=...` or `<ErrorState>` on wrong role).

- **Landing & Public Info:** `/` (`apps/landing` isolated wrapper — keep visuals unchanged), `/how-it-works`, `/about`, `/guidelines`, `/terms`, `/privacy`, `/contact`, `/offline`, `/suspended`.
- **Auth:** `/login`, `/register`, `/verify-email`, `/forgot`, `/reset`, `/auth/google/callback`.
- **Discovery & Profiles:** `/feed` (continue-cooking rail + infinite feed), `/explore`, `/trending`, `/search` (URL-synced filters, saved searches), `/fridge` (chips, pantry staples, missing-ingredient transfer), `/u/[handle]`, `/c/[cookbookId]`, `/live`, `/live/[id]` (feature-flagged preview placeholder).
- **Recipe & Cooking:** `/r/[slug]` (SSR JSON-LD, audio preview, servings/Desi scaler, allergen banner, version changelog badge, Save/Like/Bookmark/Share, Step Q&A), `/cook/[recipeId]` (full-screen player, gapless step switch, active image/word sync, epoch timers tray, SFX chips, Rescue sheet, Hands-free voice indicator, wake lock pill, exit dialog).
- **Library & Account Settings:** `/saved`, `/cookbooks`, `/cookbooks/[id]`, `/history`, `/downloads` (offline packs, storage quota meter, update-available changelog drawer), `/lists`, `/lists/[id]` (merged shopping lists), `/notifications` (SSE live unread feed + push permission prompt), `/settings/profile`, `/settings/preferences` (avoid-allergens, units, spice, speed), `/settings/notifications`, `/settings/accessibility` (text size, reduced motion, high contrast), `/settings/devices`, `/settings/privacy` (data export polling + account delete confirmation).
- **Creator Studio (`creator` | `admin`):** `/studio`, `/studio/onboard`, `/studio/recipes`, `/studio/recipes/new`, `/studio/recipes/[id]/edit` (8 tabs: Details + conditional Heirloom fields, Ingredients paste-parse, Steps dnd-kit + keyboard reorder, MediaRecorder + UploadManager + Waveform Marker Editor, Cues, AI Build 8-step DAG + Creator AI Review, Preview-as-public, Publish/Versions drawer), `/studio/recipes/[id]/analytics` (8 tabs + CSV export), `/studio/inbox`, `/studio/insights`, `/studio/ai`, `/studio/settings`.
- **Dawat Planner (`authed`):** `/dawat` (multi-dish picker, resources form, T-minus preview, overload warnings, saved plans), `/dawat/[planId]`, `/dawat/[planId]/run` (full-screen clock-driven `Now`/`Next`/`Later`/`Completed`, timers, wake lock).
- **Heirloom Family Vaults (`authed`):** `/vaults`, `/vaults/[id]` (strict `404` non-member Not Found, owner vs contributor vs viewer role limits, heirloom attribution, handwritten photo attachment, PDF export polling & download), `/vault-invite/[token]`.
- **Moderation (`moderator` | `admin`) & Admin (`admin`):** `/mod`, `/mod/items/[id]` (side-by-side copy evidence, strike history, A/R/D keyboard shortcuts), `/admin/flags` (kill-switch `<Dialog>` confirmation), `/admin/costs`, `/admin/metrics`.
- **Dev Utility:** `/dev/audio` (waveform/engine sandbox).

---

## 3. Required Motion Points & Reduced-Motion Rules

- **High-Value Motion Surfaces:**
  1. Cooking Mode step photo transitions & word-level caption highlight cadence.
  2. Persistent Mini-Player dock / expand to full-screen cooking view.
  3. Mobile bottom `Sheet` (`Ingredients`, `Timers`, `Rescue`, `Comments`, `Upload Manager`).
  4. Studio drag-and-drop (`dnd-kit`) step/ingredient reordering & Waveform marker scrubbing.
  5. Dawat Run Mode `Now` / `Next` / `Later` priority card shifts and active timer pulse.
- **Constraint:** All transitions must honor `useReducedMotion()` and `html[data-reduced-motion="true"]` (dropping transform/duration to instant opacity/state swaps).

---

## 4. Non-Negotiable Honesty & Safety Elements

Final visual styling **must preserve high-contrast prominence** on:
1. **`ai_generated` badges** on every AI-generated recipe image (and never display unapproved AI images on public or preview-as-public views).
2. **Allergen Avoid-List Warnings** on recipe pages and cooking headers when ingredients match user avoid lists.
3. **Offline & Stale-Version Indicators** ("Offline ready", "Update available" with version diff changelog).
4. **Verified Creator, Pinned Answer, & Moderation Confidence Badges**.
5. **Wake-Lock & Background Timer Permission Advisories** in `/cook/[recipeId]` and `/dawat/[planId]/run`.
6. **Admin Kill-Switch Confirmation Dialog** (`enabled: true -> false`).
