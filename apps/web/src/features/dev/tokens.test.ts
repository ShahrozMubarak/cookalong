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

describe("UI Stage 1 — Cookalong Design Tokens & Theme State", () => {
  it("defines the 60/30/10 Section 2 color tokens for both light and dark themes", () => {
    expect(TOKENS_CSS).toContain("--canvas: #F7F4EE");
    expect(TOKENS_CSS).toContain("--canvas: #0B0B0C");
    expect(TOKENS_CSS).toContain("--surface: #FFFFFF");
    expect(TOKENS_CSS).toContain("--surface: #151516");
    expect(TOKENS_CSS).toContain("--butter: #F6E3A1");
    expect(TOKENS_CSS).toContain("--sage: #CFE0C3");
    expect(TOKENS_CSS).toContain("--blush: #F4D3C9");
    expect(TOKENS_CSS).toContain("--cream: #F3E7D3");
    expect(TOKENS_CSS).toContain("--accent: #F2705C");
    expect(TOKENS_CSS).toContain("--island: #000000");
  });

  it("enforces strictly pure black (#000000) or pure white (#FFFFFF) for all text tokens", () => {
    const textAssignments = [
      ...TOKENS_CSS.matchAll(/--(text|fg|ui-fg|muted|ui-muted|color-text|color-muted|color-danger):\s*([^;]+);/g),
      ...GLOBALS_CSS.matchAll(/--(text|fg|ui-fg|muted|ui-muted|color-text|color-muted|color-danger):\s*([^;]+);/g),
    ];

    expect(textAssignments.length).toBeGreaterThan(0);
    for (const match of textAssignments) {
      const value = match[2]!.trim();
      expect(
        value === "#000000" || value === "#FFFFFF" || value === "var(--text)",
        `Disallowed non-black/white text token ${match[0]}`,
      ).toBe(true);
    }

    // Ensure no grey/blue/red hex literals were slipped into tokens.css or globals.css
    expect(TOKENS_CSS).not.toMatch(/#555|#666|#777|#888|#999|#dc2626|#2563eb/i);
    expect(GLOBALS_CSS).not.toMatch(/#555|#666|#777|#888|#999|#dc2626|#2563eb/i);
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
