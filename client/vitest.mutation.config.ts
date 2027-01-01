import { readFileSync } from "node:fs";

import { defineConfig } from "vitest/config";

const features = JSON.parse(readFileSync(`${import.meta.dirname}/../testing/features.json`, "utf8")) as Record<
  string,
  string
>;

// Stryker runs only the unit tests of the mutated packages, without the browser projects of the main configuration.
export default defineConfig({
  test: {
    include: ["packages/{foundation,auth}/src/**/*.unit.test.ts"],
    setupFiles: ["./test/setup.ts"],
    tags: Object.entries(features).map(([name, description]) => ({ name: `feature/${name}`, description })),
  },
});
