import { writeFile } from "node:fs/promises";

import type { Page } from "@playwright/test";

import { test } from "#/capture/test.ts";

export { signIn } from "#/capture/sign-in.ts";
export { expect, selectScenario, test } from "#/capture/test.ts";

const printedLines = 40;

/** Prints what a reviewer needs to judge the current state, and saves a picture and the whole accessibility tree. */
export async function look(page: Page, label: string) {
  const picture = test.info().outputPath(label + ".png");
  await page.screenshot({ path: picture, animations: "disabled", caret: "hide" });
  const state = await page.evaluate(() => ({
    focus:
      document.activeElement === document.body
        ? "body"
        : [document.activeElement?.tagName, document.activeElement?.textContent?.trim().slice(0, 40)].join(" "),
    overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
  }));
  const overlay = page
    .locator("[role=dialog], [role=alertdialog], [role=menu], [role=listbox]")
    .filter({ visible: true });
  const region = (await overlay.count()) > 0 ? overlay.last() : page.locator("main");
  const tree = await region.ariaSnapshot();
  const treeFile = test.info().outputPath(label + ".aria.yml");
  await writeFile(treeFile, tree);
  const lines = tree.split("\n");
  const announced = await page.locator("[role=status], [role=alert]").allInnerTexts();
  console.log(
    [
      `## ${test.info().project.name} ${label}`,
      `url: ${page.url()}`,
      `focus: ${state.focus}`,
      `horizontal overflow: ${state.overflow}px`,
      `picture: ${picture}`,
      `announced: ${announced.filter(Boolean).join(" | ") || "nothing"}`,
      ...lines.slice(0, printedLines),
      ...(lines.length > printedLines ? [`… ${lines.length - printedLines} more lines in ${treeFile}`] : []),
    ].join("\n"),
  );
}

/**
 * Answers the matching requests of the browser with a success or a failure. The mock backend makes up an answer for a
 * write that it has no scenario for, sometimes a success and sometimes not, so every write needs this.
 */
export async function answer(page: Page, method: string, path: RegExp, status: number) {
  const json = { success: status < 400, data: null, errors: status < 400 ? null : [{ message: "HTTP " + status }] };
  await page.route(path, (route) =>
    route.request().method() === method ? route.fulfill({ status, json }) : route.fallback(),
  );
}
