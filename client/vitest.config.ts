import { storybookTest } from "@storybook/addon-vitest/vitest-plugin";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { playwright } from "@vitest/browser-playwright";
import browserslist from "browserslist";
import { browserslistToTargets } from "lightningcss";
import { configDefaults, defineConfig } from "vitest/config";

// Lower CSS for the minimum browsers, as both hosts do in production.
const cssTargets = browserslistToTargets(browserslist(undefined, { path: import.meta.dirname }));

// Undo every mock, spy and stub before each test. Projects inherit these only with `extends`.
const freshMocks = { mockReset: true, restoreMocks: true, unstubEnvs: true, unstubGlobals: true };

const colorRoundTrips = "test/appearance-color-roundtrip-*.test.ts";

export default defineConfig({
  test: {
    reporters: process.env["GITHUB_ACTIONS"] === "true" ? ["agent", "github-actions"] : ["agent"],
    environment: "node",
    ...freshMocks,
    setupFiles: ["./test/setup.ts"],
    projects: [
      {
        extends: true,
        test: {
          name: "unit",
          exclude: [...configDefaults.exclude, "**/*.browser.test.tsx", "**/*.redis.test.ts", colorRoundTrips],
        },
      },
      {
        // Exhaustive and outside the coverage scope.
        extends: true,
        test: { name: "color", include: [colorRoundTrips] },
      },
      {
        // These tests need Docker. Without it, run `pnpm test --project '!redis'`.
        extends: true,
        test: {
          name: "redis",
          include: ["**/*.redis.test.ts"],
          globalSetup: ["./packages/redis/test/redis-server.ts"],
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
          entries: ["packages/ui/src/entries/*.ts"],
          include: ["@taskmigo/language > antlr4", "ky", "vscode-languageserver/browser"],
        },
        test: {
          name: "browser",
          include: [
            "packages/ui/src/**/*.browser.test.tsx",
            "packages/kernel/src/communication.test.ts",
            "packages/sdk-react/src/**/*.browser.test.tsx",
            "hosts/web/src/internal/**/*.browser.test.tsx",
            "hosts/web/src/features/**/*.browser.test.tsx",
            "hosts/web/src/app/**/*.browser.test.tsx",
            "hosts/authorization/src/**/*.browser.test.tsx",
          ],
          ...freshMocks,
          setupFiles: ["./test/browser-setup.ts"],
          sequence: { groupOrder: 2 },
          browser: {
            enabled: true,
            headless: true,
            provider: playwright(),
            viewport: { width: 1024, height: 768 },
            instances: [
              { browser: "chromium", name: "chromium-fine" },
              { browser: "firefox", name: "firefox-fine" },
              { browser: "webkit", name: "webkit-fine" },
              {
                browser: "chromium",
                name: "chromium-touch",
                provider: playwright({ contextOptions: { hasTouch: true, isMobile: true } }),
              },
            ],
          },
        },
      },
      {
        // Every story renders without an error and passes axe-core.
        plugins: [storybookTest({ configDir: `${import.meta.dirname}/packages/ui/.storybook` })],
        test: {
          name: "storybook",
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
      // Works only in Node.js and Chromium, so enable it for the `unit` and `redis` projects.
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
