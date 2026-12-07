import { mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";

const SCREENSHOT_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../../../reports/screens/stage-18",
);
mkdirSync(SCREENSHOT_DIR, { recursive: true });

test.describe("Stage 18 — Recorder, Upload Manager, Media Quality Coach & Waveform", () => {
  test("creator records audio step, views Upload Manager, denoises clip and adjusts photo marker", async ({
    page,
    context,
  }, testInfo) => {
    const projectName = testInfo.project.name;
    await context.addInitScript(() => {
      class MockMediaRecorder {
        static isTypeSupported = () => true;
        state = "inactive";
        mimeType = "audio/webm";
        ondataavailable: ((ev: { data: Blob }) => void) | null = null;
        onstop: (() => void) | null = null;
        start() {
          this.state = "recording";
          this.ondataavailable?.({ data: new Blob(["step-audio-chunk"], { type: "audio/webm" }) });
        }
        pause() {
          this.state = "paused";
        }
        resume() {
          this.state = "recording";
        }
        stop() {
          this.state = "inactive";
          this.onstop?.();
        }
      }
      (window as unknown as { MediaRecorder: unknown }).MediaRecorder = MockMediaRecorder;
      Object.defineProperty(navigator, "mediaDevices", {
        configurable: true,
        value: {
          enumerateDevices: async () => [
            { deviceId: "kitchen-usb-mic", kind: "audioinput", label: "Kitchen USB Mic" },
          ],
          getUserMedia: async () => ({
            getTracks: () => [{ stop: () => {} }],
          }),
        },
      });
    });

    await context.addCookies([
      { name: "rv_session", value: "mock-creator", url: "http://127.0.0.1:3001" },
    ]);

    // Record audio on Step 1 of draft recipe
    await page.goto("/studio/recipes/20000000-0000-4000-8000-000000000098/edit?tab=steps");
    await expect(page.getByRole("button", { name: "Start recording" }).first()).toBeVisible();
    await page.getByRole("button", { name: "Start recording" }).first().click();
    await expect(page.getByRole("button", { name: "Stop recording" })).toBeVisible();
    await page.getByRole("button", { name: "Stop recording" }).click();
    await page.getByRole("button", { name: "Use this recording" }).click();

    await expect(page.getByText(/Attached audio clip:/i).first()).toBeVisible();
    const uploadsBtn = page.getByRole("button", { name: /Uploads/i });
    await expect(uploadsBtn).toBeVisible();
    await uploadsBtn.click();
    const uploadsDialog = page.getByRole("dialog", { name: "Uploads" });
    await expect(uploadsDialog).toBeVisible();
    await expect(uploadsDialog.getByText("done", { exact: true })).toBeVisible();

    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, `${projectName}-recorder-upload.png`),
      fullPage: true,
    });
    await uploadsDialog.getByRole("button", { name: "Close" }).click();

    // Media tab on Lahori Chicken Karahi (has waveform + Audio Quality Coach + photo markers)
    await page.goto("/studio/recipes/20000000-0000-4000-8000-000000000001/edit?tab=media");
    await expect(page.getByText("Audio Quality Coach").first()).toBeVisible();
    await page.getByRole("button", { name: "Denoise clip" }).first().click();
    await expect(page.getByText("Clip denoised", { exact: true }).first()).toBeVisible();

    const markerSlider = page.getByRole("slider", { name: "Photo marker 1" }).first();
    await markerSlider.focus();
    await markerSlider.press("ArrowRight");
    await expect(markerSlider).toHaveAttribute("aria-valuenow", "500");
    await page.getByRole("button", { name: "Save marker" }).first().click();
    await expect(page.getByText("Marker timing saved", { exact: true }).first()).toBeVisible();

    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, `${projectName}-media-waveform.png`),
      fullPage: true,
    });
  });
});
