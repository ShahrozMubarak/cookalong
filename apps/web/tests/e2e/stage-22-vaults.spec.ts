import { mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";

const SCREENSHOT_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../../../reports/screens/stage-22",
);
mkdirSync(SCREENSHOT_DIR, { recursive: true });

test.describe("Stage 22 — Heirloom Family Vaults", () => {
  test("creates vault, adds heirloom recipe & book export, enforces non-member 404, and accepts invite", async ({
    page,
    context,
  }, testInfo) => {
    const projectName = testInfo.project.name;
    const consoleErrors: string[] = [];
    page.on("pageerror", (err) => consoleErrors.push(err.message));

    await context.addCookies([
      { name: "rv_session", value: "mock-creator", url: "http://127.0.0.1:3001" },
    ]);

    // 1. Create a new vault on /vaults
    await page.goto("/vaults");
    await expect(page.getByRole("heading", { name: "Heirloom Family Vaults" })).toBeVisible();
    await page.getByLabel("Vault name").fill("Bibi's Recipe Box");
    await page.getByRole("button", { name: "Create vault" }).click();
    await expect(page.getByRole("link", { name: "Bibi's Recipe Box" })).toBeVisible();

    await page.getByRole("link", { name: "Bibi's Recipe Box" }).click();
    await expect(page).toHaveURL(/\/vaults\/v0000000-/);
    await expect(page.getByRole("heading", { name: "Bibi's Recipe Box" })).toBeVisible();

    // Invite relative
    await page.getByLabel("Email address").fill("auntie@cookalong.test");
    await page.getByRole("button", { name: "Send invite" }).click();
    await expect(page.getByText(/auntie@cookalong\.test/).first()).toBeVisible();

    // Add family recipe with heirloom metadata & handwritten photo
    await page.getByRole("button", { name: "Add family recipe" }).click();
    await page.getByLabel("Recipe title").fill("Dadi's Yakhni Pulao");
    await page.getByLabel("Original cook's name").fill("Dadi Begum");
    await page.getByLabel("Relation").fill("Grandmother");
    await page.getByLabel("Family story").fill("Cooked every Eid morning.");
    await page.getByLabel("Handwritten recipe photo").setInputFiles({
      name: "handwritten-card.png",
      mimeType: "image/png",
      buffer: Buffer.from(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
        "base64",
      ),
    });
    await page.getByRole("button", { name: "Save family recipe" }).click();
    await expect(page.getByRole("link", { name: "Dadi's Yakhni Pulao" })).toBeVisible();

    // Export Book -> Download PDF appears
    await page.getByRole("button", { name: "Export book" }).click();
    await expect(page.getByRole("link", { name: "Download PDF" })).toBeVisible({ timeout: 5000 });

    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, `${projectName}-vault-detail.png`),
      fullPage: true,
    });

    // 2. Private non-member vault shows Not Found
    await page.goto("/vaults/v0000000-0000-4000-8000-000000000099");
    await expect(page.getByTestId("vault-not-found")).toBeVisible();
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, `${projectName}-vault-not-found.png`),
      fullPage: true,
    });

    // 3. Viewer accepts invite token -> joins vault as contributor without owner buttons
    await context.clearCookies();
    await context.addCookies([
      { name: "rv_session", value: "mock-viewer", url: "http://127.0.0.1:3001" },
    ]);
    await page.goto("/vault-invite/demo-family-invite");
    await expect(page.getByText("Khan Family Classics")).toBeVisible();
    await page.getByRole("button", { name: "Accept invite" }).click();
    await expect(page).toHaveURL(/\/vaults\/v0000000-0000-4000-8000-000000000002/);
    await expect(page.getByRole("button", { name: "Delete vault" })).toHaveCount(0);

    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, `${projectName}-vault-invite-accepted.png`),
      fullPage: true,
    });

    expect(consoleErrors).toEqual([]);
  });
});
