import { expect, test as base } from "@playwright/test";

import { propagateTraceContext } from "../diagnostics/fixture.mjs";
import { taskmigoConfigFromEnvironment } from "./config.js";
import { Taskmigo } from "./taskmigo.js";

interface TaskmigoFixtures {
  taskmigo: Taskmigo;
}

export const test = base.extend<TaskmigoFixtures>({
  context: async ({ context }, use, testInfo) => {
    // CI diagnostics: correlate this execution with backend telemetry. Inert unless E2E_DIAGNOSTICS is set.
    if (process.env["E2E_DIAGNOSTICS"] === "1") {
      await propagateTraceContext(context, testInfo, process.env["E2E_BASE_URL"]);
    }
    await use(context);
  },
  taskmigo: async ({ context, page }, use) => {
    await use(new Taskmigo(page, context, taskmigoConfigFromEnvironment()));
  },
});

export { expect };
