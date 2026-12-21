import { fileURLToPath } from "node:url";

import { defineConfig } from "@playwright/test";

import visual from "./playwright.visual.config.js";

const servers = visual.webServer;
if (!Array.isArray(servers)) throw new Error("Expected the visual fixture servers");
const scanBundle = fileURLToPath(new URL("./visual-results/render-profile-bundle/scan.js", import.meta.url));

// Test workers inherit this variable; it opts the shared SDK fixture into capture.
process.env["RENDER_PROFILE_SCAN_BUNDLE"] = scanBundle;

// Runs the existing visual screens against the development client with React Scan installed.
// Screenshot assertions are ignored: development rendering is not the approved production baseline.
export default defineConfig({
  ...visual,
  ignoreSnapshots: true,
  outputDir: "./visual-results/render-profile/system",
  timeout: 120_000,
  workers: 1,
  projects: [{ name: "desktop-light", use: { viewport: { width: 1440, height: 900 } } }],
  webServer: servers.map((server) =>
    server.command.includes("next start")
      ? {
          ...server,
          command: server.command.replace("next start", "next dev"),
          timeout: 120_000,
        }
      : server,
  ),
});
