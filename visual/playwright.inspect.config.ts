import { existsSync } from "node:fs";

import { defineConfig } from "@playwright/test";

import base from "./playwright.config.ts";

// Scenarios that a reviewer writes for one review. Git ignores them, and no baseline is read or written.
// Cloud sessions come with their own Chromium. Inspecting does not need the pinned build, as no picture is compared.
const installed = "/opt/pw-browsers/chromium";
const launchOptions = existsSync(installed) ? { ...base.use?.launchOptions, executablePath: installed } : undefined;

export default defineConfig({
  ...base,
  testDir: "./results/inspect",
  testMatch: "**/*.inspect.ts",
  // One folder for each run, so that running a part again keeps the earlier pictures.
  outputDir: "./results/inspect-output/" + (process.env["INSPECT_RUN"] ?? "latest"),
  workers: 4,
  fullyParallel: true,
  timeout: 30_000,
  expect: { timeout: 5_000 },
  use: { ...base.use, ...(launchOptions && { launchOptions }), trace: "off", actionTimeout: 5_000 },
  projects: base.projects!.filter((project) => project.name === "desktop-light" || project.name === "mobile-light"),
});
