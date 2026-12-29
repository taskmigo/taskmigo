import assert from "node:assert/strict";
import test from "node:test";

import { operationCategory, type Step, summarizeSteps } from "./operations-reporter.ts";

function step(category: string, title: string, duration: number, steps: Step[] = []): Step {
  return { category, title, duration, steps };
}

test("capture operation profiler groups native steps without exposing raw titles", () => {
  const steps = [
    step("test.step", "Authenticate workspace", 100, [
      step("pw:api", "page.goto", 20),
      step("expect", "expect.toHaveURL", 10),
    ]),
    step("expect", "expect.soft.toHaveScreenshot", 45, [step("pw:api", "page.screenshot", 30)]),
    step("test.step", "Capture screenshot", 15, [step("pw:api", "page.screenshot", 5)]),
    step("test.step", "Switch theme", 5, [step("pw:api", "media operation", 4)]),
    step("test.step", "Navigate page", 8, [step("pw:api", "navigation operation", 7)]),
    step("hook", "Before Hooks", 50, [step("fixture", "context", 25)]),
    step("expect", "expect.toBeVisible", 7),
    step("pw:api", "locator.fill", 4),
    step("unknown", "arbitrary", 2),
  ];
  assert.deepEqual(summarizeSteps(steps), {
    "workspace-auth": { count: 1, durationMs: 100 },
    screenshot: { count: 2, durationMs: 60 },
    theme: { count: 1, durationMs: 5 },
    navigation: { count: 1, durationMs: 8 },
    fixture: { count: 1, durationMs: 25 },
    assertion: { count: 1, durationMs: 7 },
    "browser-api": { count: 1, durationMs: 4 },
    other: { count: 1, durationMs: 2 },
  });
  assert.equal(operationCategory(step("test.step", "unrecognized", 0)), undefined);
});
