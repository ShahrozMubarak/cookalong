import { mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";

const SCREENSHOT_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../../../reports/screens/stage-14",
);
mkdirSync(SCREENSHOT_DIR, { recursive: true });

test.describe("Stage 14: Comments, Step Q&A & Notifications — Desktop & Mobile", () => {
  test("posts step Q&A, marks notifications read, and configures notification preferences", async ({
    page,
  }, testInfo) => {
    const projectName = testInfo.project.name;
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error" && !msg.text().includes("the server responded with a status of 401")) {
        consoleErrors.push(msg.text());
      }
    });

    // Login as creator so Pin FAQ & replies work end-to-end
    await page.goto("/login");
    await page.getByLabel("Email").fill("creator@cookalong.test");
    await page.getByLabel("Password").fill("Password123!");
    await page.getByRole("button", { name: "Log in", exact: true }).click();
    await page.waitForURL(/\/feed$/);

    // Visit recipe Q&A tab -> filter step 3 -> ask -> pin -> verify FAQ
    await page.goto("/r/lahori-chicken-karahi");
    await page.getByRole("tab", { name: "Q&A" }).click();
    await page.getByRole("combobox", { name: "Filter by step" }).click();
    await page.getByRole("option", { name: /Step 3/i }).click();

    await page
      .getByPlaceholder("Ask a question, share a tip, or leave a comment...")
      .fill("When should crushed coriander go into the wok?");
    await page.getByRole("button", { name: "Post", exact: true }).click();
    await expect(
      page.getByText("When should crushed coriander go into the wok?").first(),
    ).toBeVisible();

    await page.getByRole("button", { name: "Pin FAQ" }).first().click();
    await expect(page.getByRole("button", { name: "Unpin" }).first()).toBeVisible();

    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, `${projectName}-qa.png`),
      fullPage: true,
    });

    // Notifications inbox & settings
    await page.goto("/notifications");
    await expect(page.getByRole("heading", { name: "Notifications" })).toBeVisible();
    await expect(page.getByText(/Chef Zainab replied to your step question/i)).toBeVisible();
    await page.getByRole("button", { name: "Mark all read" }).click();
    await expect(page.getByRole("button", { name: "Mark all read" })).toBeDisabled();

    await page.goto("/settings/notifications");
    await expect(page.getByRole("heading", { name: "Notification preferences" })).toBeVisible();
    await page.getByRole("button", { name: "Send test notification" }).click();
    await expect(page.getByText("Test notification sent").first()).toBeVisible();

    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, `${projectName}.png`),
      fullPage: true,
    });

    expect(consoleErrors).toEqual([]);
  });
});
