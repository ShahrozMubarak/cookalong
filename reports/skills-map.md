# Cookalong UI, Motion & Delight — Skills, MCP & Tool Map

Updated for the UI, Motion and Delight Phase (Section 1).

| Role | Skill / MCP / Tool | How to Call / Apply | Scope & Notes |
|---|---|---|---|
| **[DESIGN]** | `apple-design`, `design-taste-frontend`, `better-typography`, `web-typography`, `glassmorphism`, `motion-design`, `60fps-animation`, `cinematic-motion` | Read active skill files before designing tokens, primitives, AppShell, Island, delight components, or landing scenes; state 3-line design reasoning before coding each UI stage | Visual system strictly follows Section 2 (`#F7F4EE`/`#0B0B0C` canvas, `#000`/`#FFF` text only, Inter Variable, 60/30/10, 3 motion types, compositor-only `transform`/`opacity`). |
| **[THREE]** | `threejs-scroll`, `threejs-camera-direction`, `threejs-procedural-vfx` + `three` | Single active WebGL context managed via `WebGLManager`; lazy chunks only | Used for Voice Orb (Stage 8), Scroll-to-Cook dissolve shader (Stage 14), optional Globe (Stage 19); automatic CSS/crossfade fallback for reduced motion/low-end. |
| **[DOCS]** | `context7` MCP (`resolve-library-id`, `query-docs`) + `svg-animation` / `gsap-animation` | Query exact installed library versions (`motion`, `gsap`, `lenis`, `three`, `next`, `radix-ui`) before coding | Verify View Transitions, `MotionConfig`, Lenis + ScrollTrigger sync, Document PiP. |
| **[NAV]** | `repomap` MCP / `grep` + scoped `read_file` | Search symbols and callers before editing; read only target line ranges | Keeps context small and changes surgical. |
| **[BROWSER]** | Playwright (`chromium` / `chrome` channel) + `browser` subagent / `chrome-devtools` MCP | Walkthrough every restyled route & animation at `390x844` and `1440x900` in **light & dark** themes | Save screenshots under `reports/screens/ui-stage-XX/` and `ui-checkpoint-X/`; verify 0 unexpected console/network errors. |
| **[TEST]** | `vitest`, `@testing-library/react`, `@playwright/test`, `@axe-core/playwright`, `tsc --noEmit`, `eslint` | `export PATH="/usr/local/bin:$PATH" && export COREPACK_ENABLE_DOWNLOAD_PROMPT=0 && corepack pnpm ...` | Every stage must pass both UI checks and all 70 existing functional E2E tests. |
| **[ASSET]** | Creator-supplied Astra assets + local export pipeline (`scripts/process-assets.ts`) | Prompt list, shot list, and QA checklist authored in Stage 11; placeholder cutouts enable Stages 12–16 | User generates and supplies real image/audio assets separately. |
