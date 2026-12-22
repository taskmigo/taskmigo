import { configDefaults, defineConfig } from "vitest/config";

const colorRoundTrips = "test/appearance-color-roundtrip-*.test.ts";

export default defineConfig({
  test: {
    reporters: process.env["GITHUB_ACTIONS"] === "true" ? ["agent", "github-actions"] : ["agent"],
    environment: "node",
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
        // Exhaustive and outside the coverage scope, so CI runs them without coverage.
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
    ],
    coverage: {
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
