# Cookalong Landing Asset Brief (`ASSET_BRIEF.md`)

> Place real generated images and audio into `apps/web/public/landing/raw/` using the exact IDs below, then run `corepack pnpm run landing:assets`. Swapping from placeholders to real photography/audio requires **zero code changes**.

---

## 1. Consistency Rules (Applies to Every Image)
- **Light direction:** Soft window light from **top-left**, gentle warm-neutral color temperature (~5200K).
- **No baked shadows:** Avoid hard cast shadows or table textures so cutouts sit cleanly on warm paper (`#F7F4EE`) and dark obsidian (`#0B0B0C`) with a CSS contact shadow beneath.
- **Backdrop for removal:** Plain flat off-white `#F7F4EE` or mid-neutral `#E8E3D9` seamless studio background, clean silhouette, zero overlap with edges.
- **No extras:** Zero text overlays, zero watermarks, zero logos, zero hands unless explicitly listed.
- **Edge hygiene:** Apply a **1px inward alpha choke / defringe** after background removal so no white or cream hairline halo appears on `#0B0B0C` dark canvas.
- **Exports:** Transparent **AVIF + WebP** at `1x`, `2x`, `3x` + tiny inline blurhash/LQIP data URI.

---

## 2. Visual Shot List & Astra Prompt Templates

### Set A — Hero Rising Ingredients (6 cutouts, 3/4 top-down, `800×800` master)
Common suffix to append to every Set A prompt:
> `Photographed 3/4 top-down on a seamless flat matte warm neutral backdrop, soft natural window light from the top-left, crisp edges, isolated whole single subject centered with generous breathing room, no table prop, no cast floor shadow, no text or watermark, editorial culinary still life.`

| Asset ID | Subject | Bar Index | Astra Prompt Focus |
|---|---|---|---|
| `ingredient-tomato` | Vine-ripened heirloom red tomato | `14` | Single plump glossy red tomato with fresh green calyx leaf on top |
| `ingredient-green-chili` | Fresh Pakistani green chili pepper | `28` | Single vibrant emerald green chili with curved tip and slender stem |
| `ingredient-onion-half` | Red onion half (cut face up) | `42` | Cleanly halved red onion showing violet-magenta concentric rings and crisp papery outer skin |
| `ingredient-garlic` | Fresh garlic head / peeled cloves | `56` | Whole ivory garlic bulb with two separated crisp cloves beside it |
| `ingredient-coriander` | Fresh cilantro / coriander sprig | `70` | Airy bunch of lush serrated fresh coriander leaves with delicate stems, no droplets |
| `ingredient-lemon` | Juicy yellow lemon wedge | `82` | Crisp triangular wedge of ripe yellow lemon with translucent citrus vesicles |

### Set B — Scroll-to-Cook Stages (5 cutouts, 45° angle, **locked camera & pan**, `1200×900` master)
> **Critical rule:** Keep the exact same dark cast-iron karahi / wide skillet angle (`45°`), rim position, and framing across all 5 frames so WebGL noise dissolve morphs smoothly without camera jump.

Common suffix for every Set B prompt:
> `Studio 45-degree angle shot of the exact same matte black two-handled iron karahi wok centered on a flat seamless light neutral backdrop, identical camera distance and crop across sequence, soft top-left window lighting, clean silhouette for alpha cutout, no hands, no kitchen table, no text.`

| Asset ID | Stage | Astra Prompt Focus |
|---|---|---|
| `dish-stage-1-laid-out` | 1. Whole ingredients laid out | Raw quartered red tomatoes, sliced onions, ginger strips, green chilies, and whole spices neatly arranged in the dry black karahi |
| `dish-stage-2-chopped` | 2. Chopped & tempered | Ghee glistening in the karahi with finely diced caramelized onions, crushed garlic, and cracked cumin/coriander seeds |
| `dish-stage-3-sizzling` | 3. High-heat sizzle | Golden sear with blistered tomatoes releasing glossy red oil and gentle wisps of translucent steam |
| `dish-stage-4-simmering` | 4. Rich thickened simmer | Deep terracotta reduced karahi gravy bubbling thickly around tender spice-coated pieces |
| `dish-stage-5-plated` | 5. Final garnish plated | Finished glossy Chicken Karahi in the karahi topped with fine julienned fresh ginger, green chili slivers, and coriander leaves |

### Set C — Hero Plated & Editorial Cutouts (5 cutouts)
| Asset ID | Angle & Master Size | Subject & Prompt Focus |
|---|---|---|
| `hero-dish` | 45° (`1200×900`) | Signature finished ceramic bowl of smoky karahi with charred flatbread edge, clean isolated silhouette, top-left window light |
| `family-recipe-card` | Top-down flat (`960×720`) | Aged warm cream index card with neat dark-ink handwritten Urdu/English spice notes (subtle tea corner tint, crisp cut edges) |
| `studio-step-1` | 45° (`900×675`) | Fresh cracked spices in a small brushed brass mortar |
| `studio-step-2` | 45° (`900×675`) | Tempered aromatic oil in a small copper tadka pan |
| `studio-step-3` | 45° (`900×675`) | Plated garnish bowl with julienned ginger and fresh herb leaves |

---

## 3. Audio Shot List & Technical Spec
- Format: Mono WAV (`44.1kHz`, 16-bit PCM) or high-bitrate WebM/AAC in `apps/web/public/landing/raw/`, loudness normalized to `-16 LUFS`, seamless loop boundaries (`0`-crossing fades on 2–3s loops), clean licensing (original recording or CC0).

| Audio ID | Duration | Content | Usage |
|---|---|---|---|
| `sample-voice` | `8.0 s` | Warm natural cook speaking step 1 ("Wait until the onions turn deep amber and smell sweet before adding the crushed tomatoes.") | Hero `▶ Hear a recipe` live FFT bar drive |
| `sizzle` | `2.4 s` loops | Brisk high-frequency pan oil & mustard-seed sizzle | Scene 3 Sound Chip #1 |
| `boil` | `2.4 s` loops | Gentle rolling pot/gravy simmer bubbles | Scene 3 Sound Chip #2 |
| `chop` | `2.4 s` loops | Even wooden cutting-board knife chops | Scene 3 Sound Chip #3 |
| `whistle` | `2.4 s` loops | Clean pressure-cooker valve steam whistle burst | Scene 3 Sound Chip #4 |

---

## 4. Folder Layout & Pipeline Command
```
apps/web/public/landing/
  raw/            <- Drop your ChatGPT Astra PNGs + real WAVs here (optional in dev)
    ingredient-tomato.png
    dish-stage-1-laid-out.png
    sample-voice.wav
    ...
  images/         <- Generated SVGs (placeholders) or choked 1x/2x/3x WebP/AVIF cutouts
  audio/          <- Generated or normalized WAV files
```
Run after adding raw files:
```bash
corepack pnpm run landing:assets
```

---

## 5. Edge & Theme QA Checklist
- [ ] Inspect every cutout against **`#F7F4EE` (light)** AND **`#0B0B0C` (dark)** at `200%` zoom.
- [ ] Confirm **zero rectangular crop box**, **zero cream halo**, and **zero dark outline ringing** on alpha edges.
- [ ] Confirm **dark mode rim readability** (`hero-dish`, dark iron karahi rim remains distinct on `#0B0B0C`).
- [ ] Confirm Set B (`dish-stage-1..5`) pan rim aligns within `±2px` when scrubbing across stages so Scene 2 WebGL dissolve has zero jump.
- [ ] Confirm `corepack pnpm --filter @cookalong/web test src/features/landing/assets.test.ts` passes after swapping in real files.
