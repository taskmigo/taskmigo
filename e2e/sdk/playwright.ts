import { expect, test as base } from "@playwright/test";

import { taskmigoConfigFromEnvironment } from "./config.js";
import { renderProfileEnabled, startRenderProfile } from "./render-profile.js";
import { Taskmigo } from "./taskmigo.js";

interface TaskmigoFixtures {
  taskmigo: Taskmigo;
  renderProfile: undefined;
}

export const test = base.extend<TaskmigoFixtures>({
  taskmigo: async ({ context, page }, use) => {
    await use(new Taskmigo(page, context, taskmigoConfigFromEnvironment()));
  },
  // Automatic and inert unless a render profile environment variable opts in.
  renderProfile: [
    async ({ context }, use, testInfo) => {
      if (!renderProfileEnabled()) {
        await use(undefined);
        return;
      }
      const profile = await startRenderProfile(context);
      await use(undefined);
      await profile.finish(context.pages(), testInfo);
    },
    { auto: true },
  ],
});

export { expect };
