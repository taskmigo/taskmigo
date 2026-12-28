const isolated = ["**/tests/performance/**", "**/tests/resilience/**"];

/**
 * CI runs the suite in parts, each against its own deployment, so that they do not wait for each other.
 * `isolated` holds the scenarios that measure time or stop pods and Redis, and `scenarios` every other one.
 * `testMatch` repeats Playwright's default file names, so that no name is a test in one part only.
 */
export const scenarioParts = {
  scenarios: { testIgnore: isolated },
  isolated: { testMatch: isolated.map((directory) => directory + "/*.@(spec|test).?(c|m)[jt]s?(x)") },
};

/** Selects the scenarios of one part. Without a name the whole suite runs. */
export function scenarioPart(name: string | undefined): { testIgnore?: string[]; testMatch?: string[] } {
  if (!name) return {};
  if (name === "scenarios" || name === "isolated") return scenarioParts[name];
  throw new Error("Unknown E2E part: " + name);
}
