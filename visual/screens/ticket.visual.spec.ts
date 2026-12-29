import type { Locator, Page, TestInfo } from "@playwright/test";

import { controlBounds, expectControl, expectFitsViewport } from "#/capture/layout.ts";
import { captureScreenshot, captureThemes, scrollToTop, useLightTheme } from "#/capture/screenshot.ts";
import { signIn } from "#/capture/sign-in.ts";
import { expect, isInteractionReference, selectScenario, test } from "#/capture/test.ts";

import {
  editableMarkdown,
  expectMarkdownStyling,
  expectVisualModeStyles,
  readMarkdownStyles,
  stylingMarkdown,
} from "./markdown-styling.ts";
import { bugColor, expectAppearance, typeBadge } from "./ticket-type-badge.ts";
import { expectMarkdownEditorFocus, expectTicketWorkspaceLayout } from "./ticket-workspace.ts";

test("Create ticket form controls", async ({ page }, testInfo) => {
  await signIn(page, "/work/tickets/new");
  await expect(page.getByRole("heading", { name: "Create ticket", exact: true })).toBeVisible();
  const type = page.getByLabel("Ticket type");
  const title = page.getByLabel("Title", { exact: true });
  const status = page.getByLabel("Status", { exact: true });
  const submit = page.getByRole("button", { name: "Create ticket" });
  const controls = [type, title, status, submit, page.getByRole("link", { name: "Cancel" })];
  for (const control of controls) await expectControl(control);
  const properties = page.getByRole("region", { name: "Ticket properties" });
  await expect(properties).toBeVisible();
  await expect(page.getByRole("region", { name: "Ticket description" })).toHaveCount(0);
  await expect(properties).toHaveCSS("position", "static");
  const [b, initialProperties] = await Promise.all([controlBounds(title), controlBounds(properties)]);
  expect(Math.abs(b.x - initialProperties.x)).toBeLessThanOrEqual(1);
  expect(Math.abs(b.width - initialProperties.width)).toBeLessThanOrEqual(1);
  expect(b.y + b.height).toBeLessThanOrEqual(initialProperties.y);
  const action = await controlBounds(submit);
  expect(action.y + action.height).toBeLessThanOrEqual(b.y);
  await expectFitsViewport(page);
  await expect(submit).toBeDisabled();
  await type.focus();
  await page.keyboard.press("Enter");
  const option = page.getByRole("option", { name: "Bug", exact: true });
  await expectAppearance(option.locator("[data-ticket-type-badge]"), "Bug", bugColor, "BUG");
  await captureThemes(page, testInfo, "ticket-type-selection");
  await useLightTheme(page);
  await option.click();
  await expect(submit).toBeEnabled();
  await expectAppearance(type.locator("[data-ticket-type-badge]"), "Bug", bugColor, "BUG");
  await expectTicketWorkspaceLayout(page);
  await page.emulateMedia({ colorScheme: "dark" });
  await expectTicketWorkspaceLayout(page);
  await useLightTheme(page);
  const visualInput = page.locator("[data-lexical-editor]");
  await expect(visualInput).toHaveCSS("min-height", "160px");
  await expect(visualInput.locator("..")).not.toHaveCSS("display", /^(inline-)?flex$/);
  await visualInput.click();
  await expect(visualInput).toBeFocused();
  await title.click();
  await expect(title).toBeFocused();
  await expect(visualInput).not.toBeFocused();
  const shortVisualHeight = (await controlBounds(visualInput)).height;
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  const markdownInput = page.getByLabel("Description", { exact: true });
  await expect(markdownInput).toHaveCSS("min-height", "160px");
  const shortSourceHeight = (await controlBounds(markdownInput)).height;
  const longDocument = Array.from({ length: 30 }, (_, index) => "Paragraph " + (index + 1)).join("\n\n");
  await markdownInput.fill(longDocument);
  expect((await controlBounds(markdownInput)).height).toBeGreaterThan(shortSourceHeight + 100);
  expect(await markdownInput.evaluate((element) => element.scrollHeight - element.clientHeight)).toBeLessThanOrEqual(1);
  await page.getByRole("button", { name: "Visual", exact: true }).click();
  await expect(visualInput.locator("p")).toHaveCount(30);
  expect((await controlBounds(visualInput)).height).toBeGreaterThan(shortVisualHeight + 100);
  expect(await visualInput.evaluate((element) => element.scrollHeight - element.clientHeight)).toBeLessThanOrEqual(1);
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  await expect(markdownInput).toHaveValue(longDocument);
  await markdownInput.fill("## Issue");
  expect(Math.abs((await controlBounds(markdownInput)).height - shortSourceHeight)).toBeLessThanOrEqual(1);
  await expectMarkdownEditorFocus(page, markdownInput);
  await page.emulateMedia({ colorScheme: "dark" });
  await expectMarkdownEditorFocus(page, markdownInput);
  await useLightTheme(page);
  await expect(markdownInput).toHaveValue("## Issue");
  await page.getByRole("button", { name: "Visual", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Issue", exact: true })).toBeVisible();
  expect(Math.abs((await controlBounds(visualInput)).height - shortVisualHeight)).toBeLessThanOrEqual(1);
  await scrollToTop(page);
  await expectTicketWorkspaceLayout(page);
  await captureThemes(page, testInfo, "create-work-item");
  for (const control of controls) await expectControl(control);
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  await expect(page.getByLabel("Description", { exact: true })).toHaveValue("## Issue");

  // Contextual commands are shared by the slash picker and selection menu.
  await page.getByLabel("Description", { exact: true }).fill("");
  await page.getByRole("button", { name: "Visual", exact: true }).click();
  const editor = page.locator("[data-lexical-editor]");
  await expect(editor).toBeVisible();
  await expect(page.getByRole("group", { name: "Markdown formatting" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Block commands" })).toHaveCount(0);
  await expect(page.locator("[data-markdown-character-count]")).toHaveText("0 characters");
  await expect(page.getByText("Write something, or type / for commands...", { exact: true })).toBeVisible();
  await editor.locator("p").click();
  await expect(editor).toBeFocused();
  await page.keyboard.type("/");
  const slash = page.getByRole("listbox", { name: "Typeahead menu" });
  await expect(slash.getByRole("option", { name: "Heading 2", exact: true })).toBeVisible();
  await page.keyboard.type("heading 2");
  await expect(editor).toHaveText("/heading 2");
  await expect(slash.getByRole("option", { name: "Heading 2", exact: true })).toBeVisible();
  await expect(slash.getByRole("option", { name: "Heading 1", exact: true })).toHaveCount(0);
  await useLightTheme(page);
  await expectMarkdownEditorFocus(page, editor);
  await captureThemes(page, testInfo, "markdown-slash-menu");
  await expectMarkdownEditorFocus(page, editor);
  await useLightTheme(page);
  await page.keyboard.press("Enter");
  await page.keyboard.type("New heading");
  await expect(editor.locator("h2")).toHaveText("New heading");
  await page.keyboard.press("Home");
  await page.keyboard.press("Shift+End");
  const formatting = page.getByRole("group", { name: "Selection formatting" });
  await expect(formatting.getByRole("button", { name: "Bold", exact: true })).toBeVisible();
  await expect
    .poll(() =>
      formatting.evaluate((element) => {
        const selection = window.getSelection();
        if (!selection || selection.isCollapsed || selection.rangeCount === 0) {
          return false;
        }
        const text = selection.getRangeAt(0).getBoundingClientRect();
        const menu = element.getBoundingClientRect();

        return (
          (menu.bottom <= text.top + 1 || menu.top >= text.bottom - 1) &&
          menu.left >= 0 &&
          menu.right <= window.innerWidth + 1
        );
      }),
    )
    .toBe(true);
  if (!isInteractionReference(testInfo)) return;
  await formatting.getByRole("button", { name: "Bold", exact: true }).click();
  await expect(editor.locator("h2 strong, h2 .font-semibold").first()).toHaveText("New heading");
  await editor.locator("h2").click();
  await page.keyboard.press("Home");
  await page.keyboard.press("Shift+End");
  await page.getByRole("button", { name: "Block commands" }).click();
  await page.getByRole("textbox", { name: "Search Markdown commands" }).fill("duplicate");
  await page.getByRole("button", { name: "Duplicate block" }).click();
  await expect(editor.locator("h2")).toHaveCount(2);
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  await expect(page.getByLabel("Description", { exact: true })).toHaveValue("## **New heading**\n\n## **New heading**");
  await expect(page.locator("[data-markdown-character-count]")).toHaveText("38 characters");
});

/** Captures one region of the page in both themes and leaves the light one active. */
async function captureRegion(page: Page, region: Locator, testInfo: TestInfo, screen: string) {
  // The pointer would keep the control it pressed in its hover state.
  await page.mouse.move(0, 0);
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
  for (const colorScheme of ["light", "dark"] as const) {
    await test.step("Switch theme", () => page.emulateMedia({ colorScheme }));
    const variant = testInfo.project.name.replace(/-light$/, "-" + colorScheme);
    await captureScreenshot(region, ["screens", screen, variant + ".webp"], true);
  }
  await useLightTheme(page);
}

async function captureHistory(page: Page, testInfo: TestInfo, screen: string, eventIndex: number, diffs: number) {
  const history = page.getByRole("region", { name: "Ticket history" });
  await history.getByRole("button", { expanded: false }).nth(eventIndex).click();
  await expect(history.getByRole("button", { expanded: true })).toHaveCount(1);
  // The diff editor loads on demand.
  await expect(history.locator(".cm-editor")).toHaveCount(diffs);
  await captureRegion(page, history, testInfo, screen);
}

test("Ticket history shows multi-field, long text and edge value changes", async ({ page }, testInfo) => {
  await selectScenario(page, "ticket-edit");
  await signIn(page, "/work/tickets/00000000-0000-4000-8000-000000000300");
  await page.getByRole("tab", { name: "History" }).click();
  const history = page.getByRole("region", { name: "Ticket history" });
  await expect(history.getByRole("navigation", { name: "History pages" })).toBeVisible();
  await history.scrollIntoViewIfNeeded();
  // The sticky workspace bar would cover the top of a region taller than the viewport.
  await page.addStyleTag({ content: "header.sticky { position: static !important; }" });
  await captureHistory(page, testInfo, "ticket-history", 0, 0);
  await history.getByRole("button", { expanded: true }).click();
  await captureHistory(page, testInfo, "ticket-history-long-text", 1, 1);
  await history.getByRole("button", { expanded: true }).click();
  await captureHistory(page, testInfo, "ticket-history-edge-values", 2, 1);
});

test("Ticket discussions show the list, a new discussion and its comments", async ({ page }, testInfo) => {
  await selectScenario(page, "ticket-edit");
  await signIn(page, "/work/tickets/00000000-0000-4000-8000-000000000300");
  const activity = page.getByRole("region", { name: "Ticket activity" });
  // The sticky workspace bar and editor header would cover the top of a region taller than the viewport.
  await page.addStyleTag({
    content: "header.sticky, [data-markdown-editor] > .sticky { position: static !important; }",
  });

  await expect(activity.getByText("3 comments")).toBeVisible();
  await captureRegion(page, activity, testInfo, "ticket-discussions");

  await activity.getByRole("button", { name: "New discussion" }).click();
  await activity.getByLabel("Title").fill("Do we log failed sign-ins?");
  await activity.getByRole("button", { name: "Markdown", exact: true }).click();
  await activity.getByRole("textbox", { name: "Description" }).fill("Support asks for the **time** and the *reason*.");
  await activity.getByRole("button", { name: "Visual", exact: true }).click();
  await expect(activity.locator("[data-lexical-editor] strong, [data-lexical-editor] .font-semibold")).toHaveText(
    "time",
  );
  await captureRegion(page, activity, testInfo, "ticket-discussion-create");
  await activity.getByRole("button", { name: "Cancel" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Discard" }).click();

  await activity.getByRole("button", { name: /Which wording should the sign-in error use/ }).click();
  await expect(activity.getByText("It must not reveal whether the username exists.")).toBeVisible();
  await captureRegion(page, activity, testInfo, "ticket-discussion-detail");
});

test("Ticket detail shows the current Ticket Type appearance", async ({ page }, testInfo) => {
  await selectScenario(page, "ticket-edit");
  await signIn(page, "/work/tickets/00000000-0000-4000-8000-000000000300");
  await expect(page.getByRole("heading", { name: "Login error message is difficult to understand" })).toBeVisible();
  await expectAppearance(typeBadge(page, "Bug"), "Bug", bugColor, "BUG");
  const readOnlyDescription = page.getByRole("region", { name: "Ticket description" });
  await expect(readOnlyDescription.locator('[contenteditable="true"], [role="textbox"]')).toHaveCount(0);
  await expectTicketWorkspaceLayout(page, true);
  await captureThemes(page, testInfo, "ticket-detail");
  await expectTicketWorkspaceLayout(page, true);
  await useLightTheme(page);
  await page.getByRole("button", { name: "Edit ticket" }).click();
  const title = page.getByLabel("Title", { exact: true });
  const estimate = page.getByLabel("Legacy estimate");
  const flag = page.getByLabel("Legacy flag");
  const severity = page.getByLabel("Legacy severity");
  const save = page.getByRole("button", { name: "Save changes" });
  await expectControl(save);
  await expectControl(page.getByRole("button", { name: "Cancel" }));
  await expect(title).toHaveValue("Login error message is difficult to understand");
  await expect(estimate).toHaveValue("0");
  await expect(flag.locator('[data-slot="select-value"]')).toHaveText("No");
  await expect(severity.locator('[data-slot="select-value"]')).toHaveText("Low");
  for (const select of [flag, severity]) {
    await expectControl(select);
    await expect(select.locator("svg")).toHaveCSS("width", "16px");
  }
  await expectTicketWorkspaceLayout(page);
  await captureThemes(page, testInfo, "ticket-edit");
  await expectTicketWorkspaceLayout(page);

  await useLightTheme(page);
  await title.fill("Unsaved title");
  await page.getByRole("navigation", { name: "breadcrumb" }).getByRole("link", { name: "Tickets" }).click();
  const leaving = page.getByRole("alertdialog", { name: "Leave without saving?" });
  await expect(leaving).toBeVisible();
  await captureThemes(page, testInfo, "unsaved-changes");
  await leaving.getByRole("button", { name: "Keep editing" }).click();
  await expect(leaving).toHaveCount(0);
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByRole("heading", { name: "Login error message is difficult to understand" })).toBeVisible();
  await page.getByRole("button", { name: "Edit ticket" }).click();
  await title.fill("fixture-access-denied");
  await estimate.fill("");
  await save.click();
  await expect(page.getByRole("alert").filter({ hasText: "Unable to update ticket" })).toContainText(
    "You do not have access to this resource.",
  );
  await expect(title).toHaveValue("fixture-access-denied");
  await expect(estimate).toHaveValue("");

  await title.fill("Updated historical ticket");
  const [response] = await Promise.all([
    page.waitForResponse(
      (value) => value.request().method() === "PATCH" && value.url().includes("/api/bff/v0/tickets/"),
    ),
    save.click(),
  ]);
  expect(response.status()).toBe(200);
  expect(response.request().postDataJSON()).toEqual({
    title: "Updated historical ticket",
    customFields: { legacyEstimate: null },
  });
  await expect(page.getByRole("heading", { name: "Updated historical ticket" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Updated historical ticket" })).toBeVisible();
  await page.getByRole("button", { name: "Edit ticket" }).click();
  await expect(estimate).toHaveValue("");
  await expect(flag.locator('[data-slot="select-value"]')).toHaveText("No");
  await expect(severity.locator('[data-slot="select-value"]')).toHaveText("Low");
  await save.click();
  await expect(page.getByRole("heading", { name: "Updated historical ticket" })).toBeVisible();

  // Verify the same block command registry on the real edit route without
  // changing the fixture used by the subsequent layout and styling scenarios.
  await page.getByRole("button", { name: "Edit ticket" }).click();
  const commandEditor = page.locator("[data-lexical-editor]");
  await commandEditor.locator("p").click();
  await expect(commandEditor).toBeFocused();
  await page.keyboard.press("Home");
  await page.keyboard.press("Shift+End");
  await page.getByRole("button", { name: "Block commands" }).click();
  await page.getByRole("textbox", { name: "Search Markdown commands" }).fill("heading 2");
  await page.getByRole("button", { name: "Heading 2", exact: true }).click();
  await expect(commandEditor.locator("h2")).toHaveText("Historical description");
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByRole("region", { name: "Ticket description" })).toHaveText(/Historical description/);

  const properties = page.getByRole("region", { name: "Ticket properties" });
  const description = page.getByRole("region", { name: "Ticket description" });
  const shortProperties = await controlBounds(properties);
  await page.getByRole("button", { name: "Edit ticket" }).click();
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  const editableSource = editableMarkdown();
  await page.getByLabel("Description", { exact: true }).fill(editableSource);
  await page.getByRole("button", { name: "Visual", exact: true }).click();
  // The page can scroll the button back under the pointer, which would capture its hover state.
  await page.mouse.move(0, 0);
  const visualDocument = description.locator("[data-lexical-editor]");
  await expect(visualDocument).toBeVisible();
  await expect(visualDocument.locator("h1")).toHaveText("Markdown typography");
  const editorStyles = new Map<"light" | "dark", Awaited<ReturnType<typeof readMarkdownStyles>>>();
  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme });
    await expectTicketWorkspaceLayout(page);
    editorStyles.set(colorScheme, await readMarkdownStyles(visualDocument));
    const variant = testInfo.project.name.replace(/-light$/, "-" + colorScheme);
    await captureScreenshot(description, ["components", "markdown-editor", variant + ".webp"], true);
    await scrollToTop(page);
  }
  await useLightTheme(page);
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  await expect(page.getByLabel("Description", { exact: true })).toHaveValue(editableSource);
  await save.click();
  await expect(description.locator("[data-markdown-document] h1")).toHaveText("Markdown typography");
  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme });
    const styles = editorStyles.get(colorScheme);
    if (!styles) throw new Error("Missing editor style measurements");
    await expectVisualModeStyles(description, styles);
  }
  await useLightTheme(page);
  await page.getByRole("button", { name: "Edit ticket" }).click();
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  const longDescription = stylingMarkdown();
  await page.getByLabel("Description", { exact: true }).fill(longDescription);
  await save.click();
  await expect(page.getByRole("heading", { name: "Updated historical ticket" })).toBeVisible();
  await expect(description.getByText("Description review complete.", { exact: true })).toBeVisible();
  await expect(description.locator('[contenteditable="true"], [role="textbox"]')).toHaveCount(0);
  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme });
    await expectMarkdownStyling(description);
    await expectTicketWorkspaceLayout(page);
    const variant = testInfo.project.name.replace(/-light$/, "-" + colorScheme);
    // A sticky header would overlay a tall element capture at a scroll-dependent offset.
    const header = page.getByRole("banner");
    await header.evaluate((element) => element.style.setProperty("position", "static"));
    await captureScreenshot(description, ["components", "markdown-content", variant + ".webp"], true);
    await header.evaluate((element) => element.style.removeProperty("position"));
    await scrollToTop(page);
  }
  await useLightTheme(page);
  await expectTicketWorkspaceLayout(page);
  const [longProperties, longContent] = await Promise.all([controlBounds(properties), controlBounds(description)]);
  expect(Math.abs(longProperties.height - shortProperties.height)).toBeLessThanOrEqual(1);
  expect(longContent.height).toBeGreaterThan(longProperties.height);
  if (await page.evaluate(() => matchMedia("(min-width: 80rem)").matches)) {
    await page.evaluate((top) => window.scrollTo(0, top), Math.max(0, longProperties.y + 200));
    await expect.poll(async () => (await controlBounds(properties)).y).toBeCloseTo(80, 0);
    const scrolled = await controlBounds(description);
    expect(scrolled.y).toBeLessThan(0);
  }
});

test("Single and Multiple ENUM values on a Ticket", async ({ page }, testInfo) => {
  await selectScenario(page, "ticket-enum");
  await signIn(page, "/work/tickets/00000000-0000-4000-8000-000000000300");
  await expect(page.getByText("Web application", { exact: true })).toBeVisible();
  await captureThemes(page, testInfo, "ticket-enum-detail");
  await useLightTheme(page);
  await page.getByRole("button", { name: "Edit ticket" }).click();
  await expect(page.getByLabel("Priority")).toContainText("High");
  await page.getByLabel("Components").fill("mob");
  await page.getByRole("option", { name: "Mobile application" }).click();
  await page.getByRole("button", { name: "Remove Public API" }).click();
  await page.getByLabel("Components").click();
  await expect(page.getByRole("option")).toHaveCount(4);
  await scrollToTop(page);
  await captureThemes(page, testInfo, "ticket-enum-edit");
});

test("Date-times of a Ticket in the account's time zone", async ({ page }, testInfo) => {
  await selectScenario(page, "ticket-date-time");
  await signIn(page, "/work/tickets/00000000-0000-4000-8000-000000000300");
  await expect(page.getByText("Nov 1, 2026, 01:30 (UTC-05:00)")).toBeVisible();
  await page.getByRole("button", { name: "Edit ticket" }).click();

  // The first of these times comes twice and the second never comes, because New York changes its clocks.
  const cutover = page.getByRole("group", { name: "Cutover", exact: true });
  await expect(cutover.getByRole("button", { name: "UTC-05:00" })).toHaveAttribute("aria-pressed", "true");
  await page.getByLabel("Maintenance starts, date").fill("2026-03-08");
  await expect(page.getByRole("alert").filter({ hasText: "02:00" })).toBeVisible();
  for (const control of await cutover.locator("input").all()) await expectControl(control);
  await expectFitsViewport(page);
  await scrollToTop(page);
  await captureThemes(page, testInfo, "ticket-date-time-edit");
});

test("Date-times of a Ticket without the account's time zone", async ({ page }, testInfo) => {
  await selectScenario(page, "ticket-date-time-locked");
  await signIn(page, "/work/tickets/00000000-0000-4000-8000-000000000300");
  // The notice moves the page down, so it has to be there before the click leaves the pointer somewhere.
  await expect(page.getByText("Your time zone could not be loaded")).toBeVisible();
  await page.getByRole("button", { name: "Edit ticket" }).click();
  await expect(page.getByLabel("Title", { exact: true })).toBeEnabled();
  await expect(page.getByLabel("Cutover, date")).toHaveCount(0);
  await scrollToTop(page);
  await captureThemes(page, testInfo, "ticket-date-time-locked");
});
