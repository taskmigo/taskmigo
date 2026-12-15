import { fileURLToPath } from "node:url";

import { defineConfig } from "@playwright/test";

const baselineDirectory =
  process.env.VISUAL_COMPARISON_BASELINES ?? fileURLToPath(new URL("../../../docs/design/", import.meta.url));

export default defineConfig({
  testDir: ".",
  testMatch: "compare.spec.mjs",
  outputDir: process.env.VISUAL_COMPARISON_OUTPUT ?? "../../visual-results/test-results",
  snapshotPathTemplate: `${baselineDirectory}/{arg}{ext}`,
  updateSnapshots: "none",
  forbidOnly: true,
  retries: 0,
  fullyParallel: Boolean(process.env.CI),
  workers: process.env.CI ? 3 : 1,
  reporter: "list",
  expect: {
    toMatchSnapshot: { threshold: 0, maxDiffPixels: 0 },
  },
});
