import { mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const SCREENSHOT_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../../../reports/screens/ui-stage-09",
);
mkdirSync(SCREENSHOT_DIR, { recursive: true });

test.describe("UI Stage 9 — Delight Components (Receipt, Polaroid, Spice Jar, Sticker)", () => {
  test("verifies all 4 delight stories, Island receipt trigger, reduced-motion final states, and Axe", async ({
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
    const section = page.getByTestId("dev-ui-delight-section");
    await expect(section).toBeVisible();
    await section.scrollIntoViewIfNeeded();

    // Spice jar drop pinch increments 9 -> 10 cooks & unlocks Cumin
    await section.getByRole("button", { name: "Drop a pinch" }).click();
    await expect(section.getByTestId("spice-jar")).toContainText("Cumin · 10 cooks");

    // Sticker peel toggle
    const stickerBtn = section.getByTestId("sticker-peel-demo-milestone").getByRole("button");
    await expect(stickerBtn).toHaveAttribute("aria-pressed", "false");
    await stickerBtn.click();
    await expect(stickerBtn).toHaveAttribute("aria-pressed", "true");

    // Light screenshot
    await page.getByRole("button", { name: "Light", exact: true }).click();
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, `${projectName}-delight-light.png`),
      fullPage: false,
    });

    // Receipt print triggers Island large white paper receipt
    await section.getByRole("button", { name: "Print shopping receipt" }).click();
    const island = page.getByTestId("cookalong-island");
    await expect(island).toHaveAttribute("data-island-size", "large");
    await expect(island.getByTestId("receipt-print")).toContainText("+1 more");

    // Dark screenshot with receipt open in Island
    await page.getByRole("button", { name: "Dark", exact: true }).click();
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, `${projectName}-receipt-dark.png`),
      fullPage: false,
    });

    const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    expect(axe.violations.filter((v) => v.impact === "serious" || v.impact === "critical")).toEqual([]);

    // Reduced-motion final state check across all 4 components
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/dev/ui");
    const rmSection = page.getByTestId("dev-ui-delight-section");
    await expect(rmSection.getByTestId("receipt-print")).toHaveAttribute("data-delight-state", "final");
    await expect(rmSection.getByTestId("polaroid-develop")).toHaveAttribute("data-delight-state", "final");
    await expect(rmSection.getByTestId("spice-jar")).toHaveAttribute("data-delight-state", "final");
    await expect(rmSection.getByTestId("sticker-peel-demo-milestone")).toHaveAttribute(
      "data-delight-state",
      "final",
    );

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
