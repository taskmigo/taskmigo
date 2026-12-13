import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./tests",
  fullyParallel: false,
  forbidOnly: Boolean(process.env["CI"]),
  retries: 0,
  workers: 1,
  reporter: process.env["CI"]
    ? [
        ["github"],
        ["html", { open: "never", outputFolder: "playwright-report" }],
        ["./reporting/scenario-validator.mjs"],
      ]
    : [["list"], ["./reporting/scenario-validator.mjs"]],
  use: {
    baseURL: process.env["E2E_BASE_URL"] ?? "http://taskmigo-client:3000",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "retain-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
});
