import "@testing-library/jest-dom/vitest";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import {
  LANDING_AUDIO_MANIFEST,
  LANDING_IMAGE_MANIFEST,
} from "./assetManifest.generated";
import {
  getLandingAudio,
  getLandingImage,
  LANDING_DISH_STAGES,
  LANDING_INGREDIENTS,
  LANDING_SOUND_CHIPS,
  resolvePreferredImageSrc,
} from "./assets";
import { CutoutImage } from "./CutoutImage";

const PUBLIC_ROOT = path.resolve(process.cwd(), "public");

describe("UI Stage 11 — Landing Asset Pipeline & Cutout Loader", () => {
  it("resolves all 16 cutout image assets on disk with explicit aspect ratios and blur data URIs", () => {
    const entries = Object.values(LANDING_IMAGE_MANIFEST);
    expect(entries).toHaveLength(16);

    for (const entry of entries) {
      const filePath = path.join(PUBLIC_ROOT, entry.src.replace(/^\//, ""));
      expect(existsSync(filePath)).toBe(true);
      expect(entry.width).toBeGreaterThan(0);
      expect(entry.height).toBeGreaterThan(0);
      expect(entry.blurDataUrl.startsWith("data:image/")).toBe(true);
    }

    expect(LANDING_INGREDIENTS).toHaveLength(6);
    for (const ing of LANDING_INGREDIENTS) {
      expect(ing.barIndex).not.toBeNull();
      expect(ing.barIndex!).toBeGreaterThan(0);
      expect(ing.barIndex!).toBeLessThan(96);
    }
    expect(LANDING_DISH_STAGES).toHaveLength(5);
  });

  it("resolves all 5 WAV audio assets with valid RIFF/WAVE headers", () => {
    const audioEntries = Object.values(LANDING_AUDIO_MANIFEST);
    expect(audioEntries).toHaveLength(5);

    for (const audio of audioEntries) {
      const filePath = path.join(PUBLIC_ROOT, audio.src.replace(/^\//, ""));
      expect(existsSync(filePath)).toBe(true);
      const bytes = readFileSync(filePath);
      expect(bytes.toString("ascii", 0, 4)).toBe("RIFF");
      expect(bytes.toString("ascii", 8, 12)).toBe("WAVE");
      expect(audio.durationSec).toBeGreaterThan(1);
    }

    expect(LANDING_SOUND_CHIPS).toHaveLength(4);
    expect(getLandingAudio("sample-voice").kind).toBe("voice");
  });

  it("renders CutoutImage transparently with contact shadow and supports zero-code AVIF/WebP swap-in", () => {
    const realOverride = {
      ...getLandingImage("ingredient-tomato"),
      src: "/landing/images/ingredient-tomato.png",
      webpSrc: "/landing/images/ingredient-tomato@1x.webp",
      avifSrc: "/landing/images/ingredient-tomato@1x.avif",
      isPlaceholder: false,
    };

    expect(resolvePreferredImageSrc(realOverride, "avif")).toBe(
      "/landing/images/ingredient-tomato@1x.avif",
    );
    expect(resolvePreferredImageSrc(realOverride, "webp")).toBe(
      "/landing/images/ingredient-tomato@1x.webp",
    );

    const { container } = render(
      <CutoutImage id="ingredient-tomato" assetOverride={realOverride} />,
    );
    const wrapper = container.querySelector('[data-cutout-id="ingredient-tomato"]');
    expect(wrapper).toHaveAttribute("data-placeholder", "false");
    expect(container.querySelector('source[type="image/avif"]')).toHaveAttribute(
      "srcset",
      "/landing/images/ingredient-tomato@1x.avif",
    );
    expect(container.querySelector('source[type="image/webp"]')).toHaveAttribute(
      "srcset",
      "/landing/images/ingredient-tomato@1x.webp",
    );
    expect(screen.getByRole("img", { name: "Tomato" })).toHaveAttribute(
      "src",
      "/landing/images/ingredient-tomato.png",
    );
  });
});
