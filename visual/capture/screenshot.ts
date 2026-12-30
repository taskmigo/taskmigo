import { mkdir, writeFile } from "node:fs/promises";
import { dirname } from "node:path";

import type { Locator, Page, TestInfo } from "@playwright/test";

import { expect, test } from "#/capture/test.ts";

// Record the exact snapshot key alongside its owning native Playwright test.
export async function captureScreenshot(target: Page | Locator, name: string[], soft = false) {
  test.info().annotations.push({ type: "visual-snapshot", description: name.join("/") });
  // The menu loads on its own, so the page can be ready before it. Behind the connecting screen it stays a skeleton.
  await expect(target.locator("aside [data-slot=skeleton]:not([inert] *)")).toHaveCount(0);
  if (test.info().config.updateSnapshots === "all") {
    await test.step("Capture screenshot", () => saveScreenshot(target, test.info().snapshotPath(...name)));
  } else if (soft) {
    await expect.soft(target).toHaveScreenshot(name);
  } else {
    await expect(target).toHaveScreenshot(name);
  }
}

/**
 * Saves the page once two pictures in a row are equal, as `toHaveScreenshot` does. It compares PNG pictures and then
 * takes one more as lossless WebP, which takes three times as long.
 */
async function saveScreenshot(target: Page | Locator, path: string) {
  const options = { animations: "disabled", caret: "hide", scale: "css" } as const;
  let previous = await target.screenshot({ ...options, type: "png" });
  for (const delay of [0, 100, 250, 500, 1000, 1000, 1000]) {
    await new Promise((resolve) => setTimeout(resolve, delay));
    const current = await target.screenshot({ ...options, type: "png" });
    if (current.equals(previous)) {
      await mkdir(dirname(path), { recursive: true });
      await writeFile(path, await target.screenshot({ ...options, type: "webp", quality: 100 }));
      return;
    }
    previous = current;
  }
  throw new Error("The page does not come to rest: " + path);
}

/** Opening a popover near the fold can scroll the page by a few pixels on small viewports; capture from the top. */
export async function scrollToTop(page: Page) {
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
}

export async function scrollToBottom(page: Page) {
  await expect
    .poll(() =>
      page.evaluate(() => {
        const bottom = document.documentElement.scrollHeight - window.innerHeight;
        window.scrollTo(0, bottom);
        return Math.abs(window.scrollY - bottom);
      }),
    )
    .toBeLessThan(1);
}

/** Goes back to the light theme after a capture of both. */
export function useLightTheme(page: Page) {
  return test.step("Switch theme", () => page.emulateMedia({ colorScheme: "light" }));
}

/**
 * Chromium keeps the tiles that it has painted. What it painted while the page was still changing can stay a colour
 * level off at a tile edge, for instance below the blur of a dialog, and only in some runs. A switch to the dark theme
 * and back changes every colour, so the light picture is painted as a whole, as the dark one already is.
 */
async function repaint(page: Page) {
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(page.locator("html")).toHaveCSS("color-scheme", "dark");
  await page.screenshot();
  await useLightTheme(page);
  await expect(page.locator("html")).toHaveCSS("color-scheme", "light");
}

/** Captures the page in both themes. The caller prepares the light one: a wrong theme fails instead of being corrected. */
export async function captureThemes(page: Page, testInfo: TestInfo, screen: string) {
  await expect(page.locator("html")).toHaveCSS("color-scheme", "light");
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
  await test.step("Paint the whole page again", () => repaint(page));
  await captureScreenshot(page, ["screens", screen, testInfo.project.name + ".webp"], true);
  await test.step("Switch theme", () => page.emulateMedia({ colorScheme: "dark" }));
  await expect(page.locator("html")).toHaveCSS("color-scheme", "dark");
  await captureScreenshot(page, ["screens", screen, testInfo.project.name.replace(/-light$/, "-dark") + ".webp"], true);
}
