import { randomUUID } from "node:crypto";
import { defineConfig, devices } from "@playwright/test";

import { scenarioPart } from "./scenario-parts.ts";

export default defineConfig({
  // Playwright serializes runner metadata into each worker configuration.
  metadata: process.env["E2E_DIAGNOSTICS"] === "1" ? { diagnosticsInvocationId: randomUUID() } : {},
  testDir: "./tests",
  ...scenarioPart(process.env["E2E_PART"]),
  fullyParallel: true,
  // A scenario drives a browser through several pages while the runner also hosts the cluster.
  timeout: 90_000,
  forbidOnly: Boolean(process.env["CI"]),
  retries: process.env["CI"] ? 1 : 0,
  failOnFlakyTests: Boolean(process.env["CI"]),
  // The CI runner also hosts the cluster. Four workers starved it and saved no time.
  workers: 2,
  reporter: process.env["CI"]
    ? [
        ["list"],
        ["github"],
        // Each part of the suite leaves a blob, and the job of its environment merges them into one report.
        ["blob"],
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
