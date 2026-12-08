import { mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const SCREENSHOT_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../../../reports/screens/ui-stage-08",
);
mkdirSync(SCREENSHOT_DIR, { recursive: true });

test.describe("UI Stage 8 — Three.js Voice Orb, Fixture Audio, Fallback & Island View", () => {
  test("verifies all 5 Voice Orb states, fixture audio reactivity, CSS fallback, Island large state, reduced motion, and Axe", async ({
    page,
  }, testInfo) => {
    test.setTimeout(90_000);
    const projectName = testInfo.project.name;
    const isMobile = projectName === "mobile";
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];

    page.on("console", (msg) => {
      if (msg.type() === "error" && !msg.text().includes("the server responded with a status of 401")) {
        consoleErrors.push(msg.text());
      }
    });
    page.on("pageerror", (err) => pageErrors.push(err.message));

    if (!isMobile) {
      await page.setViewportSize({ width: 1440, height: 900 });
    } else {
      await page.setViewportSize({ width: 390, height: 844 });
    }

    await page.goto("/dev/ui");
    const section = page.getByTestId("dev-ui-voice-orb-section");
    await expect(section).toBeVisible();
    await section.scrollIntoViewIfNeeded();

    const orbBtn = section.getByTestId("voice-orb-button");
    const orbState = section.getByTestId("voice-orb-state");

    // Cycle all 5 Voice Orb states
    for (const label of ["Ready", "Listening", "Thinking", "Paused for audio", "Mic error"]) {
      await section.getByRole("button", { name: label, exact: true }).click();
      await expect(orbState).toHaveText(label);
    }

    // Light mode fixture audio reactivity check
    await page.getByRole("button", { name: "Light", exact: true }).click();
    await section.getByRole("button", { name: "Test fixture audio" }).click();
    await expect(section.getByTestId("voice-orb-level")).not.toHaveText("Level: 0.00");

    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, `${projectName}-orb-light.png`),
      fullPage: false,
    });

    // CSS fallback toggle & dark Island large integration
    await section.getByRole("switch", { name: "Force CSS fallback" }).click();
    await expect(orbBtn).toHaveAttribute("data-orb-mode", "fallback");

    await section.getByRole("button", { name: "Show orb in Island" }).click();
    const island = page.getByTestId("cookalong-island");
    await expect(island).toHaveAttribute("data-island-size", "large");
    await expect(island).toHaveAttribute("data-island-kind", "voice-listening");

    await page.getByRole("button", { name: "Dark", exact: true }).click();
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, `${projectName}-orb-island-dark.png`),
      fullPage: false,
    });

    const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    expect(axe.violations.filter((v) => v.impact === "serious" || v.impact === "critical")).toEqual([]);

    // Reduced-motion mode forces static orb
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/dev/ui");
    await expect(page.getByTestId("dev-ui-voice-orb-section").getByTestId("voice-orb-button")).toHaveAttribute(
      "data-orb-mode",
      "reduced-motion",
    );

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
