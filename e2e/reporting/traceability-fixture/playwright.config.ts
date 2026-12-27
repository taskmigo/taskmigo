import { defineConfig } from "@playwright/test";

// Listed by the discovery check only. Two projects show that one declaration counts once.
export default defineConfig({ testDir: ".", projects: [{ name: "first" }, { name: "second" }] });
