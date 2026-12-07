# Stage 1 — Recipe landing page

With Node.js 22.12+ installed, run `npm ci` and `npm run dev`. Open the URL Vite prints. For a production preview, run `npm run build`, then `npm run preview`.

The landing page uses Vite, vanilla ES modules, Three.js, GSAP ScrollTrigger, Lenis and self-hosted Inter. The five chapters share a sticky stage. All content is generated as semantic HTML at build time. The three lower feature sections, final call to action and footer follow in normal document flow.

Edit `src/config.js` for the brand, copy, palette, scroll intervals, camera shots and lighting. Typography, spacing and radii are in `src/styles/tokens.css`. Replace `createPot()` in `src/scene/models/pot.js` to upgrade the cylinder placeholder. The phone interface in the lower card is a static mockup.

## Review

- Add `?debug=1` to inspect scroll progress, chapter number, browser frame rate and a progress slider. The WebGL canvas redraws only when its pose or size changes. The FPS counter measures animation-frame cadence.
- Check the lid around 0.16–0.36 and the background at 0.38–0.48 and 0.95–1.00.
- Try widths of 360, 390, 768, 1024 and 1440 px. Resize across 900 px mid-story and scroll backwards.
- Enable reduced motion for a static pot and five ordinary sections. Disable WebGL for a pastel placeholder with readable chapter copy.
- Navigation moves within the page. The upload action is a placeholder. Stage 1 has no playback or recording.
