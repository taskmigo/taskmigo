import { defineConfig } from "vitest/config";

// A run with files that hang, for `stalled-files-reporter.unit.test.ts`. Threads end with the killed process.
const project = (name: string, environment: Record<string, string>) => ({
  extends: true as const,
  test: { name, env: environment, include: ["*.fixture.ts"] },
});

export default defineConfig({
  test: {
    root: import.meta.dirname,
    pool: "threads",
    // Two files hang for good, so the others need workers of their own.
    maxWorkers: 4,
    reporters: [["../stalled-files-reporter.ts", { intervalMs: 500 }]],
    projects: [project("healthy", {}), project("hanging", { HANG: "1" })],
  },
});
