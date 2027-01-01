import { readFileSync } from "node:fs";

import { storybookTest } from "@storybook/addon-vitest/vitest-plugin";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { playwright } from "@vitest/browser-playwright";
import browserslist from "browserslist";
import { browserslistToTargets } from "lightningcss";
import { configDefaults, defineConfig } from "vitest/config";

import { Browsers, type TagName } from "./test/tags";

// Lower CSS for the minimum browsers, as both hosts do in production.
const cssTargets = browserslistToTargets(browserslist(undefined, { path: import.meta.dirname }));

// The features that a test declares with `Features` of ./test/tags.ts. Vitest rejects a tag name that is not configured.
const features = JSON.parse(readFileSync(`${import.meta.dirname}/../testing/features.json`, "utf8")) as Record<
  string,
  string
>;

const colorRoundTrips = "test/appearance-color-roundtrip-*.unit.test.ts";

// A profile runs only the tests tagged for it. Vitest applies a tag filter to one instance, but leaves it out of the types.
const onlyFineTests = { tagsFilter: [Browsers.Fine] } as object;
const onlyTouchTests = { tagsFilter: [Browsers.Touch] } as object;
const touch = { hasTouch: true, isMobile: true };

// CI sets the directory to collect execution evidence. See docs/engineering/standards/test-reporting.md.
const allureResults = process.env["ALLURE_RESULTS_DIR"];
const allureSetup = allureResults ? [`${import.meta.dirname}/test/allure-setup.ts`] : [];

export default defineConfig({
  test: {
    reporters: [
      ...(process.env["GITHUB_ACTIONS"] === "true"
        ? ["agent", "github-actions", "./test/stalled-files-reporter.ts"]
        : ["agent"]),
      // Assertion steps would record the compared values, which can be credentials or personal data.
      ...(allureResults
        ? [
            ["allure-vitest/reporter", { resultsDir: allureResults, reportMatchers: false }] satisfies [
              string,
              Record<string, unknown>,
            ],
          ]
        : []),
    ],
    environment: "node",
    tags: [
      ...Object.entries(features).map(([name, description]) => ({ name: `feature/${name}` as TagName, description })),
      // See docs/engineering/standards/test-layers.md#browser-profiles.
      { name: Browsers.Fine, description: "Runs in a browser with a mouse" },
      { name: Browsers.Touch, description: "Runs in a browser with touch: taps, coarse pointers and small screens" },
    ],
    projects: [
      {
        test: {
          name: "unit",
          setupFiles: ["./test/setup.ts", ...allureSetup],
          include: ["**/*.unit.test.{ts,tsx}"],
          exclude: [...configDefaults.exclude, colorRoundTrips],
        },
      },
      {
        // Exhaustive and outside the coverage scope.
        test: { name: "color", setupFiles: allureSetup, include: [colorRoundTrips] },
      },
      {
        // These tests need Docker. Without it, run `pnpm test --project '!integration'`.
        test: {
          name: "integration",
          setupFiles: ["./test/setup.ts", ...allureSetup],
          include: ["**/*.integration.test.ts"],
          // Discovery only lists these tests, so it needs no server.
          globalSetup: process.env["TEST_CASE_DISCOVERY"] ? [] : ["./packages/redis/test/redis-server.ts"],
          // One server is shared, and some tests pause it.
          fileParallelism: false,
          sequence: { groupOrder: 1 },
        },
      },
      {
        plugins: [react(), tailwindcss()],
        css: { transformer: "lightningcss", lightningcss: { targets: cssTargets } },
        // Vite does not find these before the suites start, and finding one during a run reloads the tests.
        optimizeDeps: {
          entries: ["packages/ui/src/**/index.ts"],
          // The Allure setup file imports the last one. Found late, Vite would reload the page and fail the run.
          include: [
            "@taskmigo/language > antlr4",
            "ky",
            "vscode-languageserver/browser",
            ...(allureResults ? ["allure-js-commons"] : []),
          ],
        },
        test: {
          name: "browser",
          include: ["{packages,hosts}/*/src/**/*.browser.test.tsx", "packages/kernel/src/communication.unit.test.ts"],
          setupFiles: ["./test/browser-setup.ts", ...allureSetup],
          sequence: { groupOrder: 2 },
          browser: {
            enabled: true,
            headless: true,
            provider: playwright(),
            viewport: { width: 1024, height: 768 },
            // Vitest 5 resizes the whole page for `page.viewport`. An emulated mobile page then zooms in on a small
            // size and stays zoomed for later files, which puts their controls outside of the screen.
            orchestratorScripts: [
              {
                content: `document.querySelector('meta[name="viewport"]').content += ", minimum-scale=1, maximum-scale=1";`,
              },
            ],
            instances: [
              { browser: "chromium", name: "chromium-fine", ...onlyFineTests },
              { browser: "firefox", name: "firefox-fine", ...onlyFineTests },
              { browser: "webkit", name: "webkit-fine", ...onlyFineTests },
              {
                browser: "chromium",
                name: "chromium-touch",
                provider: playwright({ contextOptions: touch }),
                ...onlyTouchTests,
              },
              {
                browser: "firefox",
                name: "firefox-touch",
                // Playwright cannot emulate a mobile page in Firefox.
                provider: playwright({ contextOptions: { hasTouch: true } }),
                ...onlyTouchTests,
              },
              {
                browser: "webkit",
                name: "webkit-touch",
                provider: playwright({ contextOptions: touch }),
                ...onlyTouchTests,
              },
            ],
          },
        },
      },
      {
        // Every story renders without an error and passes axe-core.
        plugins: [storybookTest({ configDir: `${import.meta.dirname}/packages/ui/.storybook` })],
        optimizeDeps: { include: allureResults ? ["allure-js-commons"] : [] },
        test: {
          name: "storybook",
          setupFiles: allureSetup,
          sequence: { groupOrder: 3 },
          browser: {
            enabled: true,
            headless: true,
            provider: playwright(),
            instances: [{ browser: "chromium", name: "storybook-chromium" }],
          },
        },
      },
    ],
    coverage: {
      // Works only in Node.js and Chromium, so enable it for the `unit` and `integration` projects.
      provider: "v8",
      include: [
        "packages/auth/src/**/*.ts",
        "packages/config/src/**/*.ts",
        "packages/foundation/src/**/*.ts",
        "hosts/web/src/internal/server/auth/runtime.ts",
        "hosts/web/src/app/api/auth/**/route.ts",
      ],
      exclude: ["**/*.test.ts", "**/*.test.tsx"],
      reporter: ["text"],
      thresholds: {
        perFile: true,
        statements: 100,
        branches: 100,
        functions: 100,
        lines: 100,
      },
    },
  },
});
