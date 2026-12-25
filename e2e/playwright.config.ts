import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./tests",
  fullyParallel: true,
  forbidOnly: Boolean(process.env["CI"]),
  retries: process.env["CI"] ? 1 : 0,
  failOnFlakyTests: Boolean(process.env["CI"]),
  // The CI runner also hosts the cluster. Four workers starved it and saved no time.
  workers: 2,
  reporter: process.env["CI"]
    ? [
        ["list"],
        ["github"],
        ["html", { open: "never", outputFolder: "playwright-report" }],
        ["json", { outputFile: "playwright-results.json" }],
        ["./reporting/scenario-validator.mjs"],
        ...(process.env["E2E_DIAGNOSTICS"] === "1" ? [["./diagnostics/reporter.mjs"] as [string]] : []),
      ]
    : [["list"], ["./reporting/scenario-validator.mjs"]],
  use: {
    baseURL: process.env["E2E_BASE_URL"] ?? "http://taskmigo-client:3000",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    // Encoding a video of every scenario slows the whole suite down. The trace of the first failure holds screenshots.
    video: "on-first-retry",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
});
