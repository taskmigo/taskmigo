import type { Locator, Page } from "@playwright/test";

import { expect } from "#/capture/test.ts";

// Read related computed styles in a single browser round-trip and retry the full observation.
export async function expectComputedStyles(locator: Locator, styles: Record<string, string>) {
  const properties = Object.keys(styles);
  await expect
    .poll(() =>
      locator.evaluateAll((elements, names) => {
        return elements.map((element) => {
          const computed = getComputedStyle(element);
          return Object.fromEntries(names.map((name) => [name, computed.getPropertyValue(name)]));
        });
      }, properties),
    )
    .toEqual([styles]);
}

export async function expectControl(control: Locator) {
  await expect(control).toBeVisible();
  const coarsePointer = await control.evaluate(() => matchMedia("(pointer: coarse)").matches);
  await expectComputedStyles(control, {
    height: coarsePointer ? "44px" : "36px",
    "border-top-left-radius": "6px",
    "font-size": "14px",
    "padding-left": "12px",
    "padding-right": "12px",
  });
}

/** An invalid expression must underline its error; a diagnostic without a position shows as loose text instead. */
export async function expectDiagnosticsLocated(page: Page) {
  await expect(page.getByLabel("Expression diagnostics")).toHaveCount(0);
}

export async function controlBounds(control: Locator) {
  return control.evaluate((element) => {
    const { x, y, width, height } = element.getBoundingClientRect();
    return { x, y, width, height };
  });
}

export async function expectListControls(page: Page) {
  const controls = ["Filter", "Sort", "Columns"].map((name) => page.getByRole("button", { name, exact: true }));
  for (const control of controls) {
    await expectControl(control);
  }
  const bounds = await Promise.all(controls.map((control) => controlBounds(control)));
  expect(Math.max(...bounds.map((item) => item.y)) - Math.min(...bounds.map((item) => item.y))).toBeLessThanOrEqual(1);
  if (await page.evaluate(() => matchMedia("(width < 40rem)").matches)) {
    expect(
      Math.max(...bounds.map((item) => item.width)) - Math.min(...bounds.map((item) => item.width)),
    ).toBeLessThanOrEqual(1);
  }
}

/** The page must not scroll sideways. */
export async function expectFitsViewport(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
}
