import { defineConfig } from "@playwright/test";
import visual from "./playwright.visual.config.js";

const mode = process.env["RENDER_PROFILE_MODE"] ?? "diagnostic";
if (!["diagnostic", "dev-control", "benchmark", "scan"].includes(mode)) throw new Error("Invalid render profile mode");
const label = process.env["RENDER_PROFILE_LABEL"] ?? "head";
if (!["head", "base"].includes(label)) throw new Error("Invalid render profile label");
const development = mode !== "benchmark";
const servers = visual.webServer;
if (!Array.isArray(servers)) throw new Error("Expected the visual fixture servers");

export default defineConfig({
  ...visual,
  testDir: "./visual/profiling",
  testMatch: "render-flow.spec.mjs",
  testIgnore: [],
  outputDir: `./visual-results/render-profile/${label}/${mode}`,
  workers: 1,
  timeout: 120_000,
  webServer: servers.map((server) =>
    development && server.command.includes("next start")
      ? { ...server, command: server.command.replace("next start", "next dev"), timeout: 120_000 }
      : server,
  ),
  projects: [{ name: "desktop-light", use: { viewport: { width: 1440, height: 900 } } }],
  use: { ...visual.use, trace: "off" },
});
