import type { Page } from "@playwright/test";

import {
  controlBounds,
  expectControl,
  expectDiagnosticsLocated,
  expectFitsViewport,
  expectListControls,
} from "#/capture/layout.ts";
import { captureScreenshot, captureThemes, scrollToTop, useLightTheme } from "#/capture/screenshot.ts";
import { signIn } from "#/capture/sign-in.ts";
import { expect, isInteractionReference, test } from "#/capture/test.ts";

import { bugColor, expectAppearance, typeBadge } from "./ticket-type-badge.ts";

async function expectFilterLayout(page: Page) {
  await expectListControls(page);
  await expectControl(page.getByRole("link", { name: "Create ticket" }));
  await expect(page.getByLabel("Search by title")).toBeHidden();
  await expectFitsViewport(page);
}

test(
  "Ticket list, empty and error states",
  { annotation: [{ type: "testcase", description: "TICKET-SCREENS-TC-0001:JP8FLyLV" }] },
  async ({ page }, testInfo) => {
    await signIn(page, "/work/tickets");
    await expect(page.getByRole("heading", { name: "Tickets", exact: true })).toBeVisible();
    await expect(
      page.getByRole("link", { name: /^Login error message is difficult to understand/ }).filter({ visible: true }),
    ).toBeVisible();
    await expect(page.getByText("Showing 1–8 of 8 tickets")).toBeVisible();
    await expectFitsViewport(page);
    await expectFilterLayout(page);
    const bug = typeBadge(page, "Bug");
    await expectAppearance(bug, "Bug", bugColor, "BUG");
    await expectAppearance(typeBadge(page, "Requirement"), "Requirement", "oklch(0.623 0.214 259.815)", "FILE_TEXT");
    await expectAppearance(typeBadge(page, "Task"), "Task", "oklch(0.55 0 0)", "TICKET");
    const lightColor = await bug.evaluate((element) => getComputedStyle(element).color);
    await captureThemes(page, testInfo, "work-items");
    await expect.poll(() => bug.evaluate((element) => getComputedStyle(element).color)).not.toBe(lightColor);
    await expectFilterLayout(page);
    await useLightTheme(page);
    const filter = page.getByRole("button", { name: /^Filter(?: \(\d+\))?$/ });
    const search = page.getByLabel("Search by title");
    const apply = page.getByRole("button", { name: "Apply filters" });
    await filter.click();
    await captureThemes(page, testInfo, "ticket-filter-basic");
    await useLightTheme(page);
    await search.fill("not-found-fixture");
    await apply.click();
    await expect(page.getByRole("heading", { name: "No tickets found" })).toBeVisible();
    await captureScreenshot(page, ["screens", "work-items", testInfo.project.name + "-empty.webp"], true);
    await filter.click();
    await search.fill("fixture-service-unavailable");
    await apply.click();
    await expect(page.getByRole("alert").filter({ hasText: "Unable to apply filter" })).toBeVisible();
    await captureScreenshot(page, ["screens", "work-items", testInfo.project.name + "-error.webp"], true);
    await search.fill("");
    await apply.click();
    await expect(page.getByText("Showing 1–8 of 8 tickets")).toBeVisible();
    await filter.click();
    const type = page.getByRole("combobox", { name: "Ticket type" });
    await expect(type.locator('[data-slot="select-value"]')).toHaveText("All types");
    await type.click();
    await page.getByRole("option", { name: "Bug", exact: true }).click();
    await expect(type.locator('[data-slot="select-value"]')).toHaveText("Bug");
    await page.getByRole("button", { name: "Cancel", exact: true }).click();
    await page.getByRole("button", { name: "Sort", exact: true }).click();
    await page.getByLabel("Sort field 1").click();
    await page.getByRole("option", { name: "title · STRING", exact: true }).click();
    const direction = page.getByRole("button", { name: "Sort direction 1: Descending", exact: true });
    await direction.click();
    await expect(page.getByRole("button", { name: "Sort direction 1: Ascending", exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Apply sorting" })).toBeEnabled();
    // Opening the popover on a narrow viewport may scroll the page; capture from the top for a stable frame.
    await scrollToTop(page);
    const sortField = page.getByLabel("Sort field 1");
    const sortDirection = page.getByRole("button", { name: "Sort direction 1: Ascending", exact: true });
    const [fieldBounds, directionBounds] = await Promise.all([controlBounds(sortField), controlBounds(sortDirection)]);
    expect(
      Math.abs(fieldBounds.y + fieldBounds.height / 2 - directionBounds.y - directionBounds.height / 2),
    ).toBeLessThanOrEqual(2);
    await captureThemes(page, testInfo, "ticket-sort");
    await page.getByRole("button", { name: "Cancel", exact: true }).click();
    await page.getByRole("button", { name: "Columns", exact: true }).click();
    const titleColumn = page.getByRole("checkbox", { name: "Title (always visible)", exact: true });
    const statusColumn = page.getByRole("checkbox", { name: "Status", exact: true });
    await expect(titleColumn).toBeChecked();
    await expect(titleColumn).toBeDisabled();
    const columnsPopup = page.getByRole("dialog", { name: "Visible columns" });
    await expect(columnsPopup.getByRole("heading", { name: "Columns", exact: true })).toBeVisible();
    await expect(columnsPopup.getByText("4 of 4 visible", { exact: true })).toBeVisible();
    await expect(columnsPopup.getByRole("checkbox")).toHaveCount(4);
    await expect
      .poll(() =>
        columnsPopup.evaluate((popup) => {
          // Read every coordinate in one layout snapshot; sequential reads can sample different animation frames.
          const elements = [...popup.querySelectorAll('h2 svg, [data-slot="checkbox"], p')];
          const positions = elements.map((element) => element.getBoundingClientRect().x);
          if (positions.length !== 6) {
            throw new Error("Expected the heading icon, four checkboxes and footer");
          }

          return Math.max(...positions) - Math.min(...positions);
        }),
      )
      .toBeLessThanOrEqual(1);
    await statusColumn.focus();
    await statusColumn.press("Space");
    await expect(statusColumn).not.toBeChecked();
    await expect(page.getByText("3 of 4 visible")).toBeVisible();
    await expect(page.getByRole("columnheader", { name: "Status", exact: true })).toHaveCount(0);
    await expect(page.getByText("Showing 1–8 of 8 tickets")).toBeVisible();
    await useLightTheme(page);
    await captureThemes(page, testInfo, "ticket-columns");
    if (!isInteractionReference(testInfo)) return;
    await page.reload();
    await expect(page.getByText("Showing 1–8 of 8 tickets")).toBeVisible();
    await page.getByRole("button", { name: "Columns", exact: true }).click();
    await expect(statusColumn).not.toBeChecked();
    await page.getByRole("button", { name: "Reset", exact: true }).click();
    await expect(statusColumn).toBeChecked();
    await expect(titleColumn).toBeChecked();
    await expect(page.getByText("4 of 4 visible")).toBeVisible();
    await page.getByRole("button", { name: "Columns", exact: true }).click();
  },
);

test("Ticket advanced expression diagnostics and logical tree", async ({ page }, testInfo) => {
  await signIn(page, "/work/tickets");
  await expect(page.getByText("Showing 1–8 of 8 tickets")).toBeVisible();
  await page.getByRole("button", { name: "Filter", exact: true }).click();
  await page.getByRole("tab", { name: "Expression", exact: true }).click();
  const editor = page.getByLabel("Filter expression", { exact: true });
  const apply = page.getByRole("button", { name: "Apply filters" });
  const prefix = 'object.status == "Open" &&\n';
  await editor.fill(prefix + "object.est");
  await expect(editor.locator(".x-syntax-property").first()).toHaveText("object.status");
  await expect(editor.locator(".x-syntax-string")).toHaveText('"Open"');
  await expect(editor).toHaveJSProperty("innerText", prefix + "object.est");
  const candidate = page.getByRole("option", { name: /object\.estimate\s*NUMBER/ });
  await expect(candidate).toBeVisible();
  const popup = page.getByRole("listbox");
  await expect(popup).toBeVisible();
  await expect(page.getByRole("status", { name: "Invalid expression" })).toBeVisible();
  const before = await editor.boundingBox();
  const applyBefore = await apply.boundingBox();
  await editor.press("Escape");
  await expect(popup).toBeHidden();
  expect(await editor.boundingBox()).toEqual(before);
  expect(await apply.boundingBox()).toEqual(applyBefore);
  await editor.press("End");
  await editor.press("Backspace");
  await editor.press("t");
  await expect(candidate).toBeVisible();
  await editor.press("ArrowDown");
  await expect(candidate).toHaveAttribute("aria-selected", "true");
  await editor.press("Enter");
  await expect(editor).toBeFocused();
  await expect(editor).toHaveJSProperty("innerText", prefix + "object.estimate");
  await expect(page.getByRole("option", { name: />=\s*NUMBER/ })).toBeVisible();
  await expect(apply).toBeDisabled();
  await expect(page.getByRole("status", { name: "Invalid expression" })).toBeVisible();
  await expectDiagnosticsLocated(page);
  await captureThemes(page, testInfo, "ticket-query-completion");
  await editor.press("Escape");
  await expect(page.getByRole("option", { name: />=\s*NUMBER/ })).toBeHidden();

  await editor.fill('object.status == "Open" && (object.estimate >= 5 || object.estimate == null)');
  await expect(page.getByRole("status", { name: "Valid expression" })).toBeVisible();
  await editor.blur();
  await expect(popup).toBeHidden();
  await page.mouse.move(0, 0);
  const tree = page.getByRole("region", { name: "Logical tree" });
  await expect(tree.getByText("AND", { exact: true })).toBeVisible();
  await expect(tree.getByText("OR", { exact: true })).toBeVisible();
  await expect(tree.getByText("Match all conditions")).toHaveCount(0);
  await expect(tree.getByText("Match any condition")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Logical preview" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Fields", exact: true })).toHaveCount(0);
  await expect(apply).toBeEnabled();
  await expectFitsViewport(page);
  await useLightTheme(page);
  await captureThemes(page, testInfo, "ticket-query-analysis");

  await editor.fill('object.estimate >= "five"');
  await expect(page.getByRole("status", { name: "Invalid expression" })).toBeVisible();
  await expect(editor.locator(".cm-lintRange-error")).toHaveText('"five"');
  await expect(apply).toBeDisabled();
  await editor.blur();
  await expect(popup).toBeHidden();
  await page.mouse.move(0, 0);
  await useLightTheme(page);
  await expect(popup).toBeHidden();
  await expectDiagnosticsLocated(page);
  await captureThemes(page, testInfo, "ticket-query-invalid");
  if (!isInteractionReference(testInfo)) return;
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(page.getByText("Showing 1–8 of 8 tickets")).toBeVisible();
});
