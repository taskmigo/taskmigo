import type { Locator, Page } from "@playwright/test";

import { expect } from "#/capture/test.ts";

export const bugColor = "oklch(0.637 0.237 25.331)";

export function typeBadge(page: Page, name: string) {
  return page.locator("[data-ticket-type-badge]").filter({ hasText: name, visible: true }).first();
}

export async function expectAppearance(badge: Locator, name: string, color: string, icon: string) {
  await expect(badge).toBeVisible();
  await Promise.all([
    expect(badge).toHaveText(name),
    expect(badge).toHaveAttribute("data-ticket-type-icon", icon),
    expect(badge.locator("svg")).toBeVisible(),
    expect
      .poll(() => badge.evaluate((element) => (element as HTMLElement).style.getPropertyValue("--x-appearance-color")))
      .toBe(color),
  ]);
}
