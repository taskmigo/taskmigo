import type { Page } from "@playwright/test";

import { controlBounds, expectControl, expectFitsViewport, expectListControls } from "#/capture/layout.ts";
import { captureScreenshot, captureThemes, scrollToTop, useLightTheme } from "#/capture/screenshot.ts";
import { signIn } from "#/capture/sign-in.ts";
import { expect, test } from "#/capture/test.ts";

import { bugColor, expectAppearance, typeBadge } from "./ticket-type-badge.ts";

async function expectFilterLayout(page: Page) {
  await expectListControls(page);
  await expectControl(page.getByRole("link", { name: "Create ticket" }));
  await expect(page.getByLabel("Search by title")).toBeHidden();
  await expectFitsViewport(page);
}

test(
  "Ticket list, empty and error states",
  {
    tag: ["@feature/search", "@feature/tickets"],
    annotation: [{ type: "testcase", description: "TICKET-SCREENS-TC-0001:JP8FLyLV" }],
  },
  async ({ page }, testInfo) => {
    await signIn(page, "/org/default/tickets");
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
    await page.getByRole("button", { name: "Sort", exact: true }).click();
    await page.getByLabel("Sort field 1").click();
    await page.getByRole("option", { name: "title · STRING", exact: true }).click();
    await page.getByRole("button", { name: "Sort direction 1: Descending", exact: true }).click();
    await expect(page.getByRole("button", { name: "Sort direction 1: Ascending", exact: true })).toBeVisible();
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
    const columnsPopup = page.getByRole("dialog", { name: "Visible columns" });
    await expect(columnsPopup.getByRole("heading", { name: "Columns", exact: true })).toBeVisible();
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
    await columnsPopup.getByRole("checkbox", { name: "Status", exact: true }).press("Space");
    await expect(page.getByText("3 of 4 visible")).toBeVisible();
    await useLightTheme(page);
    await captureThemes(page, testInfo, "ticket-columns");
  },
);

test(
  "Ticket advanced expression diagnostics and logical tree",
  { tag: ["@feature/search", "@feature/tickets"] },
  async ({ page }, testInfo) => {
    await signIn(page, "/org/default/tickets");
    await expect(page.getByText("Showing 1–8 of 8 tickets")).toBeVisible();
    await page.getByRole("button", { name: "Filter", exact: true }).click();
    await page.getByRole("tab", { name: "Expression", exact: true }).click();
    const editor = page.getByLabel("Filter expression", { exact: true });
    await editor.fill('object.status == "Open" &&\nobject.est');
    await expect(page.getByRole("option", { name: /object\.estimate\s*NUMBER/ })).toBeVisible();
    await editor.press("ArrowDown");
    await editor.press("Enter");
    await expect(page.getByRole("option", { name: />=\s*NUMBER/ })).toBeVisible();
    await expect(page.getByRole("status", { name: "Invalid expression" })).toBeVisible();
    await captureThemes(page, testInfo, "ticket-query-completion");
    const popup = page.getByRole("listbox");
    await editor.press("Escape");
    await expect(popup).toBeHidden();

    await editor.fill('object.status == "Open" && (object.estimate >= 5 || object.estimate == null)');
    await expect(page.getByRole("status", { name: "Valid expression" })).toBeVisible();
    await editor.blur();
    await expect(popup).toBeHidden();
    await page.mouse.move(0, 0);
    const tree = page.getByRole("region", { name: "Logical tree" });
    await expect(tree.getByText("AND", { exact: true })).toBeVisible();
    await expect(tree.getByText("OR", { exact: true })).toBeVisible();
    await expectFitsViewport(page);
    await useLightTheme(page);
    await captureThemes(page, testInfo, "ticket-query-analysis");

    await editor.fill('object.estimate >= "five"');
    await expect(page.getByRole("status", { name: "Invalid expression" })).toBeVisible();
    await expect(editor.locator(".cm-lintRange-error")).toHaveText('"five"');
    await editor.blur();
    await expect(popup).toBeHidden();
    await page.mouse.move(0, 0);
    await useLightTheme(page);
    await expect(popup).toBeHidden();
    await captureThemes(page, testInfo, "ticket-query-invalid");
  },
);
