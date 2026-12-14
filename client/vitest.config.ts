import { configDefaults, defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    reporters: process.env["GITHUB_ACTIONS"] === "true" ? ["agent", "github-actions"] : ["agent"],
    environment: "node",
    exclude: [...configDefaults.exclude, "**/*.browser.test.tsx"],
    fileParallelism: true,
    setupFiles: ["./test/setup.ts"],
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
