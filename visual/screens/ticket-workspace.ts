import type { Locator, Page } from "@playwright/test";

import { controlBounds, expectComputedStyles, expectFitsViewport } from "#/capture/layout.ts";
import { expect } from "#/capture/test.ts";

async function expectEditorModeLayout(panel: Locator) {
  const modes = panel.getByRole("group", { name: "Editor mode" });
  const visual = modes.getByRole("button", { name: "Visual", exact: true });
  const markdown = modes.getByRole("button", { name: "Markdown", exact: true });
  const header = modes.locator("..");
  await expect(visual).toBeVisible();
  await expect(markdown).toBeVisible();
  const pressed = modes.locator('button[aria-pressed="true"]');
  await expect(pressed).toHaveCount(1);
  const compact = await panel.evaluate(() => !matchMedia("(min-width: 40rem)").matches);
  if (compact) {
    await expect(visual.getByText("Visual", { exact: true })).toBeHidden();
    await expect(markdown.getByText("Markdown", { exact: true })).toBeHidden();
    const [a, b, row, count] = await Promise.all([
      controlBounds(visual),
      controlBounds(markdown),
      controlBounds(header),
      controlBounds(panel.locator("[data-markdown-character-count]")),
    ]);
    for (const button of [a, b]) {
      expect(button.width).toBeGreaterThanOrEqual(44);
      expect(button.height).toBeGreaterThanOrEqual(44);
      expect(Math.abs(button.width - button.height)).toBeLessThanOrEqual(1);
    }
    expect(Math.abs(a.y - b.y)).toBeLessThanOrEqual(1);
    expect(b.x + b.width).toBeLessThanOrEqual(row.x + row.width);
    expect(count.x + count.width).toBeLessThanOrEqual(a.x);
    expect(row.height).toBeLessThanOrEqual(70);
    await expect(modes).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  } else {
    await expect(visual.getByText("Visual", { exact: true })).toBeVisible();
    await expect(markdown.getByText("Markdown", { exact: true })).toBeVisible();
  }
}

export async function expectMarkdownEditorFocus(page: Page, input: Locator) {
  const panel = page.locator("[data-markdown-editor]");
  await expect(input).toBeFocused();
  await expectComputedStyles(panel, {
    "border-top-width": "1px",
    "border-right-width": "1px",
    "border-bottom-width": "1px",
    "border-left-width": "1px",
    "border-top-left-radius": "8px",
    "border-bottom-left-radius": "8px",
  });
  await expect(panel.getByRole("group", { name: "Editor mode" }).locator("..")).toHaveCSS("border-bottom-width", "1px");
  await expect(panel).toHaveCSS("box-shadow", /0px 0px 0px 2px/);
  await expect(input).not.toHaveCSS("box-shadow", /0px 0px 0px [1-9]\d*px/);
}

export async function expectTicketWorkspaceLayout(page: Page, shortDescription = false) {
  const workspace = page.getByRole("region", { name: "Ticket workspace" });
  const properties = workspace.getByRole("region", { name: "Ticket properties" });
  const description = workspace.getByRole("region", { name: "Ticket description" });
  await expect(properties).toBeVisible();
  await expect(description).toBeVisible();
  const background = (surface: Locator) => surface.evaluate((element) => getComputedStyle(element).backgroundColor);
  const [cardColor, pageColor] = await Promise.all([background(properties), background(page.locator("body"))]);
  expect(cardColor).not.toBe(pageColor);
  expect(cardColor).not.toBe("rgba(0, 0, 0, 0)");
  const editorCard = description.locator("[data-markdown-editor]");
  const descriptionCard = (await editorCard.count()) ? editorCard : description;
  await expectComputedStyles(descriptionCard, { "background-color": cardColor, "border-top-width": "1px" });
  if (await editorCard.count()) {
    await expectEditorModeLayout(editorCard);
    await expectComputedStyles(description, { "background-color": "rgba(0, 0, 0, 0)", "border-top-width": "0px" });
    const [outer, inner] = await Promise.all([controlBounds(description), controlBounds(editorCard)]);
    expect(Math.abs(outer.x - inner.x)).toBeLessThanOrEqual(1);
    expect(Math.abs(outer.y - inner.y)).toBeLessThanOrEqual(1);
    expect(Math.abs(outer.width - inner.width)).toBeLessThanOrEqual(1);
    expect(Math.abs(outer.height - inner.height)).toBeLessThanOrEqual(1);
  }
  await expect(properties).toHaveCSS("border-top-width", "1px");
  const [layout, left, right, available] = await Promise.all([
    controlBounds(workspace),
    controlBounds(description),
    controlBounds(properties),
    page.locator('[data-slot="content-card"]').evaluate((element) => {
      const style = getComputedStyle(element);
      return element.clientWidth - Number.parseFloat(style.paddingLeft) - Number.parseFloat(style.paddingRight);
    }),
  ]);
  expect(Math.abs(layout.width - available)).toBeLessThanOrEqual(1);
  if (await page.evaluate(() => matchMedia("(min-width: 80rem)").matches)) {
    expect(Math.abs(left.y - right.y)).toBeLessThanOrEqual(1);
    expect(left.height).toBeGreaterThanOrEqual(right.height - 1);
    if (shortDescription) {
      expect(Math.abs(left.height - right.height)).toBeLessThanOrEqual(1);
    }
    await expect(properties).toHaveCSS("position", "sticky");
    expect(Math.abs(left.x - layout.x)).toBeLessThanOrEqual(1);
    expect(Math.abs(right.x + right.width - layout.x - layout.width)).toBeLessThanOrEqual(1);
    expect(right.x).toBeGreaterThanOrEqual(left.x + left.width);
    expect(left.width).toBeGreaterThan(right.width);
  } else {
    expect(Math.abs(right.width - layout.width)).toBeLessThanOrEqual(1);
    expect(Math.abs(left.width - layout.width)).toBeLessThanOrEqual(1);
    expect(left.y).toBeGreaterThanOrEqual(right.y + right.height);
    await expect(properties).toHaveCSS("position", "static");
  }
  await expectFitsViewport(page);
}
