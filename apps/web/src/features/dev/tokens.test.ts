import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { resolveEffectiveTheme, THEME_STORAGE_KEY, useUiStore } from "@/stores/uiStore";

const TOKENS_CSS = readFileSync(
  path.resolve(__dirname, "../../../../../packages/ui/src/tokens.css"),
  "utf8",
);
const GLOBALS_CSS = readFileSync(
  path.resolve(__dirname, "../../app/globals.css"),
  "utf8",
);

describe("UI Stage 1 — RecipeVoice Culinary Design Tokens & Theme State", () => {
  it("defines the RecipeVoice warm light and dark culinary palette tokens", () => {
    // Light theme tokens
    expect(TOKENS_CSS).toContain("--canvas: #F7F4EE");
    expect(TOKENS_CSS).toContain("--surface: #FFFFFF");
    expect(TOKENS_CSS).toContain("--surface-2: #FBF9F4");
    expect(TOKENS_CSS).toContain("--ink: #0B0B0C");
    expect(TOKENS_CSS).toContain("--ink-muted: #524E48");
    expect(TOKENS_CSS).toContain("--cream: #F3E7D3");
    expect(TOKENS_CSS).toContain("--basil: #BFD8B4");
    expect(TOKENS_CSS).toContain("--basil-text: #225430");
    expect(TOKENS_CSS).toContain("--butter: #F6E3A1");
    expect(TOKENS_CSS).toContain("--butter-text: #6B4E08");
    expect(TOKENS_CSS).toContain("--blush: #F6D2C9");
    expect(TOKENS_CSS).toContain("--blush-text: #7C2D22");
    expect(TOKENS_CSS).toContain("--accent: #F2705C");
    expect(TOKENS_CSS).toContain("--accent-press: #E25A46");
    expect(TOKENS_CSS).toContain("--accent-text: #C83E2B");
    expect(TOKENS_CSS).toContain("--amber: #D97706");

    // Dark theme tokens
    expect(TOKENS_CSS).toContain("--canvas: #0B0B0C");
    expect(TOKENS_CSS).toContain("--surface: #151517");
    expect(TOKENS_CSS).toContain("--surface-2: #1E1E22");
    expect(TOKENS_CSS).toContain("--ink: #FFFFFF");
    expect(TOKENS_CSS).toContain("--ink-muted: #B4B0A8");
    expect(TOKENS_CSS).toContain("--cream: #241F17");
    expect(TOKENS_CSS).toContain("--basil: #1D2D1B");
    expect(TOKENS_CSS).toContain("--basil-text: #9FD99A");
    expect(TOKENS_CSS).toContain("--butter: #2E2712");
    expect(TOKENS_CSS).toContain("--butter-text: #F6DC84");
    expect(TOKENS_CSS).toContain("--blush: #2F1A16");
    expect(TOKENS_CSS).toContain("--blush-text: #F7ACA0");
    expect(TOKENS_CSS).toContain("--accent-press: #FF816E");
    expect(TOKENS_CSS).toContain("--accent-text: #FF8573");
    expect(TOKENS_CSS).toContain("--amber: #F59E0B");
  });

  it("preserves backwards-compatible token aliases and culinary highlight utilities", () => {
    expect(TOKENS_CSS).toContain("--paper:");
    expect(TOKENS_CSS).toContain("--tomato: var(--accent)");
    expect(TOKENS_CSS).toContain("--sage: var(--basil)");
    expect(TOKENS_CSS).toContain("--ink-inverse:");
    expect(TOKENS_CSS).toContain("--text: var(--ink)");
    expect(TOKENS_CSS).toContain("--text-inverse: var(--ink-inverse)");

    expect(GLOBALS_CSS).toContain(".rv-hl-tomato");
    expect(GLOBALS_CSS).toContain(".rv-hl-basil");
    expect(GLOBALS_CSS).toContain(".rv-mark-butter");
    expect(GLOBALS_CSS).toContain(".rv-mark-blush");
    expect(GLOBALS_CSS).toContain(".rv-mark-basil");
    expect(GLOBALS_CSS).toContain(".rv-scrollbar-hide");
  });

  it("declares Inter Variable, tabular numerals, fluid type scale, and motion variables", () => {
    expect(TOKENS_CSS).toContain('"Inter Variable"');
    expect(TOKENS_CSS).toContain("--text-display: clamp(");
    expect(TOKENS_CSS).toContain("--ease-out: cubic-bezier(0.22, 1, 0.36, 1)");
    expect(GLOBALS_CSS).toContain("font-variant-numeric: tabular-nums");
  });

  it("resolves theme preferences cleanly and keeps kitchenMode transient (session-only)", () => {
    expect(THEME_STORAGE_KEY).toBe("cookalong.theme.v1");
    expect(resolveEffectiveTheme("system", false)).toBe("light");
    expect(resolveEffectiveTheme("system", true)).toBe("dark");
    expect(resolveEffectiveTheme("light", true)).toBe("light");
    expect(resolveEffectiveTheme("dark", false)).toBe("dark");

    useUiStore.getState().setThemePreference("dark");
    useUiStore.getState().setKitchenMode(true);
    expect(useUiStore.getState().themePreference).toBe("dark");
    expect(useUiStore.getState().kitchenMode).toBe(true);
  });
});
