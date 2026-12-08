import { fileURLToPath } from "node:url";

import { defineConfig } from "@playwright/test";

const baselineDirectory =
  process.env.VISUAL_COMPARISON_BASELINES ?? fileURLToPath(new URL("../../../docs/design/", import.meta.url));

export default defineConfig({
  testDir: ".",
  testMatch: "browser.spec.mjs",
  outputDir: process.env.VISUAL_COMPARISON_OUTPUT ?? "../../visual-results/browserless-results",
  snapshotPathTemplate: `${baselineDirectory}/{arg}{ext}`,
  updateSnapshots: "none",
  forbidOnly: true,
  retries: 0,
  workers: process.env.CI ? 3 : 1,
  reporter: "list",
  use: {
    browserName: "chromium",
    viewport: { width: 64, height: 64 },
    deviceScaleFactor: 1,
    launchOptions: { args: ["--disable-partial-raster"] },
  },
  expect: {
    toHaveScreenshot: {
      animations: "disabled",
      caret: "hide",
      scale: "css",
      threshold: 0,
      maxDiffPixels: 0,
    },
    toMatchSnapshot: { threshold: 0, maxDiffPixels: 0 },
  },
});
