import { mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";

const SCREENSHOT_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../../../reports/screens/stage-07",
);
mkdirSync(SCREENSHOT_DIR, { recursive: true });

test.describe("Stage 7: /dev/audio real fixture playback & sync", () => {
  test("syncs active image and word with fixture audio and stops rAF on pause", async ({
    page,
  }, testInfo) => {
    const projectName = testInfo.project.name;
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error" && !msg.text().includes("the server responded with a status of 401")) {
        consoleErrors.push(msg.text());
      }
    });

    await page.goto("/dev/audio");
    await expect(page.getByRole("heading", { name: /Audio & Sync Engine Harness/i })).toBeVisible();
    await expect(page.getByTestId("active-image")).toHaveText("img-1");

    // Start real playback of /fixtures/step-sample.wav via user click
    await page.getByRole("button", { name: "Play", exact: true }).click();
    await expect(page.getByTestId("playing-state")).toHaveText("true");
    await expect(page.getByTestId("raf-active")).toHaveText("true");

    // Within ~1.1s playback crosses 800ms -> img-2 and word "oil" (or later if fast)
    await expect(page.getByTestId("active-image")).toHaveText(/img-(2|3)/, { timeout: 3000 });

    // Seek to 1700ms and assert img-3 & "until" word highlight sync cleanly
    await page.getByRole("button", { name: "Seek 1700ms" }).click();
    await expect(page.getByTestId("active-image")).toHaveText("img-3");
    await expect(page.getByTestId("active-word")).toHaveText(/until|shimmering/);

    // Pause stops rAF immediately
    await page.getByRole("button", { name: "Pause" }).click();
    await expect(page.getByTestId("playing-state")).toHaveText("false");
    await expect(page.getByTestId("raf-active")).toHaveText("false");

    // Gapless next transitions to step 2
    await page.getByRole("button", { name: "Next step" }).click();
    await expect(page.getByTestId("step-index")).toHaveText("1");
    await expect(page.getByTestId("active-image")).toHaveText("img-4");

    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, `${projectName}.png`),
      fullPage: true,
    });

    expect(consoleErrors).toEqual([]);
  });
});
