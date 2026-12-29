import { expect, test as base } from "@playwright/test";

import { traceExecution } from "#/diagnostics/fixture.mjs";
import { BrowserApi } from "./browser-api.ts";
import { Cluster, clusterConfigFromEnvironment } from "./cluster.ts";
import { taskmigoConfigFromEnvironment } from "./config.ts";
import { DataFixtures } from "./data-fixture.ts";
import { Taskmigo } from "./taskmigo.ts";

interface TaskmigoFixtures {
  cluster: Cluster;
  taskmigo: Taskmigo;
}

export const test = base.extend<TaskmigoFixtures>({
  context: async ({ context }, use, testInfo) => {
    // CI diagnostics: correlate this execution with backend telemetry. Inert unless E2E_DIAGNOSTICS is set.
    if (process.env["E2E_DIAGNOSTICS"] !== "1") {
      await use(context);
      return;
    }
    const trace = await traceExecution(context, testInfo);
    await use(context);
    trace.flush();
  },
  // Playwright requires the empty pattern: https://playwright.dev/docs/test-fixtures
  cluster: async ({}, use, testInfo) => {
    const config = clusterConfigFromEnvironment();
    if (!config) {
      if (process.env["CI"]) throw new Error("Set E2E_KUBE_CONTEXT and E2E_KUBE_NAMESPACE to test the cluster.");
      testInfo.skip(true, "Needs a cluster: set E2E_KUBE_CONTEXT and E2E_KUBE_NAMESPACE.");
    }
    await use(new Cluster(config!));
  },
  taskmigo: async ({ context, page }, use, testInfo) => {
    const config = taskmigoConfigFromEnvironment();
    const data = new DataFixtures(new BrowserApi(context.request, config.appUrl), testInfo.parallelIndex);
    await use(new Taskmigo(page, context, config, data));
  },
});

export { expect };
