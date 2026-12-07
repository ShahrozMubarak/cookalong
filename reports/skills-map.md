# Cookalong Frontend — Skills, MCP & Tool Map

Mapped per Section 2 of the Frontend Build Plan before Stage 1 code.

| Role | Tool / Skill / MCP | How to Call | Notes / Limits |
|---|---|---|---|
| **[DOCS]** | `context7` MCP (`resolve-library-id`, `query-docs`) | Resolve library ID first, then query docs for the exact version in `package.json` | Rate/token budget: max 3 queries per topic; use before touching Next.js, React, TanStack Query, Radix, Serwist, Dexie, Playwright, MSW, openapi-typescript, dnd-kit, Recharts. |
| **[NAV]** | `repomap` MCP (`map`, `search`, `context`, `trace`, `impact`) & local `graphify` (`graphify-out/`) | `call_mcp_tool("repomap", ...)` or `read_file` with narrow `StartLine`/`EndLine` | Mandatory from Stage 3 onward before opening/editing code; re-index after large structural changes. |
| **[PACK]** | Built-in workspace tools / shell archiver (no `repomix` MCP installed) | N/A unless requested at Stage 25; produce compact bundle from `openapi.json` + shared types + plan if requested | No external packer MCP present; do not install tools without user permission. |
| **[BROWSER]** | `browser` subagent (`invoke_subagent`) + `chrome-devtools` MCP | Start local dev server (`run_command`), delegate UI walkthroughs / screenshots at `390x844` and `1440x900`, inspect console/network via `chrome-devtools` or Playwright | `browser` runs with `Model: "flash"`; verify `BROWSER_HOST_FACTS`; save checkpoint/stage screenshots under `reports/screens/`. |
| **[TEST]** | Terminal (`run_command`): `vitest`, `@testing-library/react`, `@playwright/test`, `@axe-core/playwright`, `tsc --noEmit`, `eslint` | `export PATH="/usr/local/bin:$PATH" && corepack pnpm ...` | Node `v24.12.0` under `/usr/local/bin` (nvm Node 20 avoided due to native addon segfaults). |
| **[SEC]** | Section 12 frontend security checklist + `pnpm audit` | Audit XSS (`dangerouslySetInnerHTML` forbidden), token storage (`HttpOnly` cookies only), open redirects in `returnTo`, CSP, upload pre-validation, `NEXT_PUBLIC_*` env hygiene | Mandatory in Stages 4, 18, 24, and whenever auth/uploads/user text are touched. |
| **[DESIGN]** | `frontend-design`, `apple-design`, `design-taste-frontend`, `web-design-guidelines`, `gsap-*`, `motion-design`, `21st` / `shadcn` | **DISABLED FOR THIS PHASE** | Per Section 0/1/17 rules: neutral structural tokens and layout utilities only; visual styling happens in the dedicated later UI phase. |
