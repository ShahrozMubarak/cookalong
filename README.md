# Cookalong Web (`cookalong-web`)

Audio-first cooking platform ("YouTube for cooking") built with Next.js 15 App Router, React 19, TypeScript, Tailwind CSS v4, TanStack Query, Zustand, Dexie, Serwist PWA, and MSW.

## Monorepo Structure

- `apps/web`: Main Next.js 15 application (App Router, SSR SEO recipe pages, voice/audio cooking player, Discovery/Library/Settings, Creator Studio, Dawat planner, Heirloom Family Vaults, Moderation & Admin consoles, Serwist `/sw.js`).
- `apps/landing`: Preserved "Talking Pot" Vite + Three.js + GSAP + Lenis landing page mounted safely on `/` with lifecycle cleanup.
- `packages/client`: `openapi-fetch` typed API client generated from backend OpenAPI (`packages/client/src/schema.d.ts`).
- `packages/config`: Shared constants (`BRAND_NAME`, `ROUTES`, `DEFAULT_FEATURE_FLAGS`) and centralized UI strings (`copy.ts`).
- `packages/ui`: Unopinionated accessible UI primitives (`Button`, `IconButton`, `Chip`, `Badge`, `Avatar`, `Input`, `Textarea`, `Select`, `Checkbox`, `Switch`, `Slider`, `Tabs`, `Dialog`, `Sheet`, `Popover`, `Menu`, `Tooltip`, `ToastProvider`, `Skeleton`, `EmptyState`, `ErrorState`, `InfiniteList`) backed by CSS custom properties (`tokens.css`).

## Prerequisites & Setup

- **Node.js:** `>= 22.0.0` (verified under Node v20/22+ with `pnpm@10.34.9` via Corepack)
- **Install dependencies:**
  ```bash
  corepack pnpm install --frozen-lockfile
  ```

## Environment Variables (`apps/web`)

- `NEXT_PUBLIC_API_MODE`: `"mock"` (MSW in browser & Vitest Node server) or `"live"` (proxies `/api/v1/*` to `API_PROXY_TARGET`).
- `API_PROXY_TARGET`: Backend API base URL (default: `http://127.0.0.1:3000`).
- `NEXT_PUBLIC_APP_ORIGIN`: Canonical origin for SSR JSON-LD & metadata links (default: `http://localhost:3001`).

## Workspace Scripts

Run from `cookalong-web/`:

- `pnpm dev`: Start `@cookalong/web` Next.js dev server (`http://localhost:3001`).
- `pnpm build`: Run `next build` + Serwist `/sw.js` production bundle.
- `pnpm lint`: Run ESLint across workspace packages.
- `pnpm typecheck`: Run `tsc --noEmit` across workspace packages.
- `pnpm test`: Run Vitest unit & component tests across packages (`maxWorkers: 2`).
- `pnpm test:e2e`: Run Playwright E2E suite on Chromium (`desktop` `1440x900` + `mobile` `390x844` touch).
- `pnpm gen:api`: Regenerate `@cookalong/client` OpenAPI TypeScript schema (`scripts/gen-api.mjs`).

## Deployment Notes

- Security & CSP response headers are configured via `headers()` in `apps/web/next.config.ts` (`frame-ancestors 'none'`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), geolocation=(), microphone=(self)`).
- Auth uses `HttpOnly` session cookies (`rv_session`) proxied through `/api/v1/*` rewrites; tokens are never written to `localStorage` or `sessionStorage`.
- Service worker `/sw.js` supports HTTP `Range` requests (`206 Partial Content`) so iOS/Safari and Chromium play downloaded offline audio packs smoothly.
