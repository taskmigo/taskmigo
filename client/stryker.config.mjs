// Mutation testing of security-relevant pure logic. See docs/engineering/standards/mutation-testing.md.
const config = {
  testRunner: "vitest",
  plugins: ["@stryker-mutator/vitest-runner"],
  vitest: { configFile: "vitest.mutation.config.ts", related: true },
  mutate: [
    "packages/foundation/src/url.ts",
    "packages/foundation/src/node/redaction.ts",
    "packages/auth/src/navigation.ts",
  ],
  reporters: ["clear-text", "html", "json"],
  htmlReporter: { fileName: "build/mutation/index.html" },
  jsonReporter: { fileName: "build/mutation/mutation.json" },
  // The redaction tests read the shared cases beside the client workspace; the sandbox sits one level deeper.
  buildCommand: "cp -r ../../../testing ../",
  coverageAnalysis: "perTest",
  incremental: false,
  concurrency: 2,
  // No `thresholds.break`: maintainers have not set one from the baseline.
};

export default config;
