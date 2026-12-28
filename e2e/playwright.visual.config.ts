import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseEnv } from "node:util";

import { defineConfig } from "@playwright/test";

const baselineDirectory = fileURLToPath(new URL("../docs/design/", import.meta.url));
const snapshotDirectory = process.env["VISUAL_CANDIDATE_DIR"] ?? baselineDirectory;
const outputDirectory = process.env["VISUAL_OUTPUT_DIR"] ?? "./visual-results/test-results";

const webOrigin = "http://127.0.0.1:4173";
const backendOrigin = "http://127.0.0.1:4174";
const apiOrigin = "http://127.0.0.1:4175";
const fixtureEnvironment = {
  ...parseEnv(readFileSync(new URL("../client/hosts/web/.env.example", import.meta.url), "utf8")),
  TM_BROWSER_HOST_NAME: webOrigin,
  TASKMIGO_API_INTERNAL_URL: apiOrigin,
  TASKMIGO_REDIS_MODE: process.env["TASKMIGO_REDIS_MODE"] ?? "standalone",
  TASKMIGO_REDIS_HOST: process.env["TASKMIGO_REDIS_HOST"] ?? "localhost",
  TASKMIGO_AUTH_ISSUER: backendOrigin,
  TASKMIGO_AUTH_CLIENT_ID: "visual-fixture",
  TASKMIGO_AUTH_CLIENT_SECRET: "visual-fixture-client-secret-not-for-production",
  TASKMIGO_AUTH_SESSION_SECRET: "visual-fixture-session-secret-not-for-production",
};

export default defineConfig({
  testDir: "./visual",
  testMatch: "**/*.visual.spec.ts",
  testIgnore: ["**/comparison/**", "**/parity/**", "**/profiling/**"],
  outputDir: outputDirectory,
  snapshotPathTemplate: `${snapshotDirectory}/{arg}{ext}`,
  updateSnapshots: "none",
  // Allow the growing single-spec viewport suites to share the three CI worker slots.
  fullyParallel: Boolean(process.env["CI"]),
  forbidOnly: Boolean(process.env["CI"]),
  retries: 0,
  workers: process.env["CI"] ? 3 : 1,
  reporter: "list",
  webServer: [
    {
      command: "node visual/backend/auth/server.mjs",
      url: backendOrigin + "/health",
      env: { VISUAL_OIDC_NETWORK_LOG: resolve(outputDirectory + "-network", "oidc.jsonl") },
      reuseExistingServer: false,
      timeout: 60_000,
    },
    {
      command: "node visual/backend/api/server.mjs",
      url: apiOrigin + "/health",
      reuseExistingServer: false,
      timeout: 60_000,
    },
    {
      // Match the production Docker image layout, including Next.js static assets.
      command: "cp -R .next/static .next/standalone/hosts/web/.next/ && exec node .next/standalone/hosts/web/server.js",
      cwd: fileURLToPath(new URL("../client/hosts/web/", import.meta.url)),
      url: webOrigin,
      env: { ...fixtureEnvironment, HOSTNAME: "127.0.0.1", PORT: "4173" },
      reuseExistingServer: false,
      timeout: 60_000,
    },
  ],
  expect: {
    toHaveScreenshot: {
      animations: "disabled",
      caret: "hide",
      scale: "css",
      threshold: 0,
      maxDiffPixels: 0,
    },
  },
  use: {
    browserName: "chromium",
    // Raw traces are safe only in this synthetic loopback fixture, never deployed E2E.
    trace: {
      mode: process.env["VISUAL_TRACE_ALL"] === "1" ? "on" : "retain-on-failure",
      screenshots: false,
      snapshots: true,
      sources: false,
      attachments: false,
    },
    // Avoid history-dependent tile rasterization when client navigation or filters repaint the page.
    launchOptions: { args: ["--disable-partial-raster"] },
    baseURL: webOrigin,
    locale: "en-US",
    timezoneId: "UTC",
    colorScheme: "light",
    contextOptions: {
      reducedMotion: "reduce",
    },
    deviceScaleFactor: 1,
  },
  projects: [
    { name: "desktop-light", use: { viewport: { width: 1440, height: 900 } } },
    { name: "large-desktop-light", use: { viewport: { width: 1920, height: 1080 } } },
    { name: "tablet-landscape-light", use: { viewport: { width: 1194, height: 834 }, hasTouch: true } },
    { name: "tablet-portrait-light", use: { viewport: { width: 834, height: 1194 }, hasTouch: true } },
    { name: "mobile-light", use: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } },
  ],
});
