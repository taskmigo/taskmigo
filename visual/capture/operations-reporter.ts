import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";

import type { FullResult, Reporter, TestCase, TestResult, TestStep } from "@playwright/test/reporter";

export type Step = Pick<TestStep, "category" | "title" | "duration"> & { steps: Step[] };
type Totals = Record<string, { count: number; durationMs: number }>;

interface TestProfile {
  title: string;
  project: string | undefined;
  worker: number;
  parallelSlot: number;
  startEpochMs: number;
  durationMs: number;
  status: TestResult["status"];
  operations: Totals;
}

const output = fileURLToPath(new URL("../results/capture-operations.json", import.meta.url));

export function operationCategory(step: Pick<Step, "category" | "title">) {
  const { category, title } = step;
  if (category === "test.step") {
    if (title === "Authenticate workspace") return "workspace-auth";
    if (title === "Navigate page") return "navigation";
    if (title === "Switch theme") return "theme";
    if (title === "Capture screenshot") return "screenshot";
  }
  if (category === "expect") return /toHaveScreenshot/i.test(title) ? "screenshot" : "assertion";
  if (category === "pw:api") {
    if (/\bemulateMedia\b/i.test(title)) return "theme";
    if (/\bgoto\b/i.test(title)) return "navigation";
    return "browser-api";
  }
  if (category === "fixture") return "fixture";
  return undefined;
}

function add(totals: Totals, category: string, duration: number) {
  const entry = totals[category] ?? { count: 0, durationMs: 0 };
  entry.count++;
  entry.durationMs += Math.max(0, duration);
  totals[category] = entry;
}

export function summarizeSteps(steps: Step[]) {
  const totals: Totals = {};
  function visit(step: Step) {
    const category = operationCategory(step);
    if (category) {
      add(totals, category, step.duration);
    } else if (step.steps.length) {
      for (const child of step.steps) visit(child);
    } else {
      add(totals, "other", step.duration);
    }
  }
  for (const step of steps) visit(step);
  return totals;
}

export default class CaptureOperationReporter implements Reporter {
  tests: TestProfile[] = [];

  onTestEnd(test: TestCase, result: TestResult) {
    this.tests.push({
      title: test.title,
      project: test.parent.project()?.name,
      worker: result.workerIndex,
      parallelSlot: result.parallelIndex,
      startEpochMs: result.startTime.getTime(),
      durationMs: result.duration,
      status: result.status,
      operations: summarizeSteps(result.steps),
    });
  }

  onEnd(result: FullResult) {
    try {
      const categories: Totals = {};
      for (const test of this.tests) {
        for (const [category, entry] of Object.entries(test.operations)) {
          const total = categories[category] ?? { count: 0, durationMs: 0 };
          total.count += entry.count;
          total.durationMs += entry.durationMs;
          categories[category] = total;
        }
      }
      const firstStart = Math.min(...this.tests.map((test) => test.startEpochMs));
      const lastEnd = Math.max(...this.tests.map((test) => test.startEpochMs + test.durationMs));
      const launched = Number(process.env["VISUAL_PROFILE_STARTED_AT"]);
      const slowest = [...this.tests]
        .sort((a, b) => b.durationMs - a.durationMs)
        .slice(0, 10)
        .map(({ title, project, worker, durationMs, operations }) => ({
          title,
          project,
          worker,
          durationMs,
          operations,
        }));
      const slots: Record<number, { tests: number; durationMs: number }> = {};
      for (const test of this.tests) {
        const slot = slots[test.parallelSlot] ?? { tests: 0, durationMs: 0 };
        slot.tests++;
        slot.durationMs += test.durationMs;
        slots[test.parallelSlot] = slot;
      }
      const summary = {
        status: result.status,
        testCount: this.tests.length,
        firstTestAfterLaunchMs: this.tests.length && Number.isFinite(launched) ? firstStart - launched : undefined,
        testSpanMs: this.tests.length ? lastEnd - firstStart : undefined,
        totalTestDurationMs: this.tests.reduce((sum, test) => sum + test.durationMs, 0),
        categories,
        slots,
        slowest,
      };
      mkdirSync(dirname(output), { recursive: true });
      writeFileSync(output, JSON.stringify({ summary, tests: this.tests }, undefined, 2) + "\n");
      console.log("Visual capture operations:", JSON.stringify(summary));
    } catch (error) {
      console.warn("Unable to save capture operation evidence:", error);
    }
  }
}
