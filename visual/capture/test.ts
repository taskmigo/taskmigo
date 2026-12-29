import { test as base, type Page, type TestInfo } from "@playwright/test";

export { expect } from "@playwright/test";

// The mock backend keeps the changes of each scope apart, and the test ID makes the scope unique.
const scopeHeader = "x-taskmigo-visual-scenario";

export const test = base.extend<{ preparedContext: void }>({
  preparedContext: [
    async ({ context }, use, testInfo) => {
      await context.setExtraHTTPHeaders({ [scopeHeader]: testInfo.testId });
      // The "Connecting" screen stays for at least a second, so that a person does not see it flash. Its component tests
      // own that, and here every page load would wait for it.
      await context.addInitScript(() => {
        const sheet = new CSSStyleSheet();
        sheet.replaceSync("[data-slot=status-screen] { animation-duration: 1ms !important }");
        document.adoptedStyleSheets.push(sheet);
      });
      await use();
    },
    { auto: true },
  ],
});

/** Chooses the data that the mock backend answers with, instead of its default data. */
export async function selectScenario(page: Page, name: string) {
  await page.context().setExtraHTTPHeaders({ [scopeHeader]: name + ":" + test.info().testId });
}

// Protocol checks are independent of viewport; UI-only continuations cover both interaction layouts.
export function isProtocolReference(testInfo: TestInfo) {
  return testInfo.project.name === "desktop-light";
}

export function isInteractionReference(testInfo: TestInfo) {
  return isProtocolReference(testInfo) || testInfo.project.name === "mobile-light";
}
