import { expectFitsViewport } from "#/capture/layout.ts";
import { captureScreenshot, captureThemes, scrollToTop, useLightTheme } from "#/capture/screenshot.ts";
import { signIn } from "#/capture/sign-in.ts";
import { expect, test } from "#/capture/test.ts";

const everyone = "Everyone belongs to this group, which gives the Basic User role.";

test(
  "People list, filter, empty state and deletion confirmation",
  { tag: "@feature/people" },
  async ({ page }, testInfo) => {
    await signIn(page, "/instance/users");
    await expect(page.getByRole("heading", { name: "Users", exact: true })).toBeVisible();
    await expect(page.getByText("Showing 1–7 of 7 people")).toBeVisible();
    await expectFitsViewport(page);
    await captureThemes(page, testInfo, "people");
    await useLightTheme(page);

    await page.getByRole("button", { name: "Filter", exact: true }).click();
    await expect(page.getByLabel("Username")).toBeVisible();
    await captureThemes(page, testInfo, "people-filter");
    await useLightTheme(page);

    await page.getByLabel("Username").fill("no-such-person");
    await page.getByRole("button", { name: "Apply filters" }).click();
    await expect(page.getByText("No people match this filter.")).toBeVisible();
    await captureScreenshot(page, ["screens", "people", testInfo.project.name + "-empty.webp"], true);
    await page.getByRole("button", { name: "Clear filters" }).click();
    await expect(page.getByText("Showing 1–7 of 7 people")).toBeVisible();

    await page.getByRole("checkbox", { name: "Select Ada Lovelace" }).check();
    await page.getByRole("checkbox", { name: "Select Alan Turing" }).check();
    await expect(page.getByText("2 selected")).toBeVisible();
    await page.getByRole("button", { name: "Delete", exact: true }).click();
    await expect(page.getByRole("alertdialog")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Delete 2 people?" })).toBeVisible();
    await captureThemes(page, testInfo, "people-delete-confirmation");
  },
);

test(
  "People selection, sort, columns and expression filter",
  { tag: "@feature/people", annotation: [{ type: "testcase", description: "PEOPLE-TC-0056:qpRwA6fm" }] },
  async ({ page }, testInfo) => {
    await signIn(page, "/instance/users");
    await expect(page.getByText("Showing 1–7 of 7 people")).toBeVisible();

    await page.getByRole("checkbox", { name: "Select Ada Lovelace" }).check();
    await page.getByRole("checkbox", { name: "Select Alan Turing" }).check();
    await expect(page.getByText("2 selected")).toBeVisible();
    await captureThemes(page, testInfo, "people-selection");
    await useLightTheme(page);
    await page.getByRole("checkbox", { name: "Select Ada Lovelace" }).uncheck();
    await page.getByRole("checkbox", { name: "Select Alan Turing" }).uncheck();

    await page.getByRole("button", { name: "Sort", exact: true }).click();
    await page.getByRole("button", { name: "Add sort" }).click();
    await page.getByRole("combobox", { name: "Sort field 1" }).click();
    await page.getByRole("option", { name: "Username", exact: true }).click();
    await page.getByRole("button", { name: "Sort direction 1: Ascending" }).click();
    await expect(page.getByRole("button", { name: "Sort direction 1: Descending" })).toBeVisible();
    await scrollToTop(page);
    await captureThemes(page, testInfo, "people-sort");
    await useLightTheme(page);
    await page.getByRole("button", { name: "Cancel", exact: true }).click();

    await page.getByRole("button", { name: "Columns", exact: true }).click();
    await page.getByRole("checkbox", { name: "Email", exact: true }).check();
    await scrollToTop(page);
    await captureThemes(page, testInfo, "people-columns");
    await useLightTheme(page);
    await page.keyboard.press("Escape");

    await page.getByRole("button", { name: "Filter", exact: true }).click();
    await page.getByRole("tab", { name: "Expression", exact: true }).click();
    const editor = page.getByLabel("Filter expression", { exact: true });
    const popup = page.getByRole("listbox");
    await editor.fill('object.status == "ACTIVE" &&\nobject.user');
    await expect(page.getByRole("option", { name: /object\.username\s*STRING/ })).toBeVisible();
    await captureThemes(page, testInfo, "people-query-completion");
    await useLightTheme(page);
    await editor.press("Escape");
    await expect(popup).toBeHidden();

    await editor.fill('object.status == "ACTIVE" && contains(object.username, "a")');
    await expect(page.getByRole("status", { name: "Valid expression" })).toBeVisible();
    await editor.blur();
    await expect(popup).toBeHidden();
    await page.mouse.move(0, 0);
    const tree = page.getByRole("region", { name: "Logical tree" });
    await expect(tree.getByText("AND", { exact: true })).toBeVisible();
    await captureThemes(page, testInfo, "people-query-analysis");
    await useLightTheme(page);

    await editor.fill("object.status == 5");
    await expect(page.getByRole("status", { name: "Invalid expression" })).toBeVisible();
    await expect(editor.locator(".cm-lintRange-error")).toHaveText("5");
    await editor.blur();
    await expect(popup).toBeHidden();
    await page.mouse.move(0, 0);
    await captureThemes(page, testInfo, "people-query-invalid");
  },
);

test(
  "People details with Effective Statements and an unavailable person",
  { tag: "@feature/people" },
  async ({ page }, testInfo) => {
    await signIn(page, "/instance/users");
    await expect(page.getByText("Showing 1–7 of 7 people")).toBeVisible();
    await page.getByRole("link", { name: "Ada Lovelace" }).click();
    await expect(page.getByRole("heading", { name: "Ada Lovelace", level: 1 })).toBeVisible();
    await expectFitsViewport(page);
    await expect(page.getByRole("button", { name: "Set password" })).toBeVisible();
    await expect(page.getByText(everyone).locator("visible=true")).toBeVisible();
    await captureThemes(page, testInfo, "person-details");
    await useLightTheme(page);
    await page.getByRole("button", { name: "Set password" }).click();
    await expect(page.getByRole("dialog", { name: "Set password" })).toBeVisible();
    await captureThemes(page, testInfo, "person-set-password");
    await page.getByRole("button", { name: "Cancel", exact: true }).click();
    await useLightTheme(page);
    // Assigned entries come first, then inherited ones, each naming where it comes from.
    const access = page.getByRole("region", { name: "Access", exact: true });
    await expect(access.getByText("via group Engineering", { exact: true }).first()).toBeVisible();
    // A tall card scrolls under the sticky header on phones, so hide it just for these captures.
    const hideHeader = await page.addStyleTag({ content: "header { visibility: hidden !important; }" });
    await captureScreenshot(access, ["screens", "person-details-access", testInfo.project.name + ".webp"], true);
    await access.getByRole("tab", { name: /Roles/ }).click();
    await expect(access.getByText("via role Developer", { exact: true }).locator("visible=true")).toBeVisible();
    await captureScreenshot(access, ["screens", "person-details-access-roles", testInfo.project.name + ".webp"], true);
    await hideHeader.evaluate((element) => (element as Element).remove());
    await page.getByRole("button", { name: "Effective Statements" }).click();
    await expect(page.getByText("ticket_create_request", { exact: true }).locator("visible=true")).toBeVisible();
    await expect(page.getByText("legacy_export_request", { exact: true }).locator("visible=true")).toBeVisible();
    // Capture the opened card itself, so the sticky header never cuts it off.
    const statements = page.getByRole("region", { name: "Effective Statements" });
    await expect(statements.getByText("Showing 1–6 of 6 statements")).toBeVisible();
    const statementsName = ["screens", "person-details-statements"];
    await captureScreenshot(statements, [...statementsName, testInfo.project.name + ".webp"], true);
    await test.step("Switch theme", () => page.emulateMedia({ colorScheme: "dark" }));
    await captureScreenshot(
      statements,
      [...statementsName, testInfo.project.name.replace(/-light$/, "-dark") + ".webp"],
      true,
    );
    await useLightTheme(page);

    await page.goto("/instance/users/00000000-0000-4000-8000-000000000999");
    await expect(page.getByText("This person is not available")).toBeVisible();
    await captureScreenshot(page, ["screens", "person-details", testInfo.project.name + "-unavailable.webp"], true);
  },
);

test("Edit person", { tag: "@feature/people" }, async ({ page }, testInfo) => {
  await signIn(page, "/instance/users/00000000-0000-4000-8000-000000000601/edit");
  await expect(page.getByRole("heading", { name: "Edit Ada Lovelace", level: 1 })).toBeVisible();
  await expect(page.getByLabel("First name")).toHaveValue("Ada");
  await expectFitsViewport(page);
  await expect(page.getByText(everyone).locator("visible=true")).toBeVisible();
  await captureThemes(page, testInfo, "person-edit");
  await useLightTheme(page);

  await page.getByRole("button", { name: /Add groups/i }).click();
  const picker = page.getByRole("dialog");
  await expect(picker.getByText("Customer support", { exact: true })).toBeVisible();
  await picker.getByText("Customer support", { exact: true }).click();
  await captureScreenshot(page, ["screens", "person-edit-picker", testInfo.project.name + ".webp"], true);
  await picker.getByRole("button", { name: "Done", exact: true }).click();
  await expect(page.getByText("Customer support", { exact: true }).locator("visible=true").first()).toBeVisible();
  await captureScreenshot(page, ["screens", "person-edit-picked", testInfo.project.name + ".webp"], true);

  // Removing an existing assignment keeps it in place, struck through, until the change is saved or undone.
  // The card is taller than a phone, so hide the sticky header while capturing it.
  const hideHeaders = await page.addStyleTag({ content: "header { visibility: hidden !important; }" });
  const accessCard = page.getByRole("region", { name: "Access", exact: true });
  const visible = (selector: string) => page.locator(selector).locator("visible=true");
  await page.getByRole("button", { name: "Remove Product team" }).click();
  await expect(visible(`li[data-state="removed"]`)).toHaveCount(1);
  await captureScreenshot(accessCard, ["screens", "person-edit-removals", testInfo.project.name + ".webp"], true);
  await page.getByRole("button", { name: "Remove Engineering" }).click();
  await page.getByRole("button", { name: "Remove Developer" }).click();
  await expect(visible(`li[data-state="lost"]`)).toHaveCount(3);
  await captureScreenshot(accessCard, ["screens", "person-edit-inherited-lost", testInfo.project.name + ".webp"], true);

  // Saving lists every change in a dialog so the person confirms them before anything is written.
  await hideHeaders.evaluate((element) => (element as Element).remove());
  await scrollToTop(page);
  await page.getByLabel("Last name").fill("King");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByRole("dialog").getByText("Confirm changes")).toBeVisible();
  await captureScreenshot(page, ["screens", "person-edit-confirm", testInfo.project.name + ".webp"], true);
});

test("Crowded person details and edit", { tag: "@feature/people" }, async ({ page }, testInfo) => {
  await signIn(page, "/instance/users/00000000-0000-4000-8000-000000000605");
  await expect(page.getByRole("heading", { name: "Grace Hopper", level: 1 })).toBeVisible();
  await expectFitsViewport(page);
  const access = page.getByRole("region", { name: "Access", exact: true });
  await page.addStyleTag({ content: "header { visibility: hidden !important; }" });
  await captureScreenshot(access, ["screens", "person-details-crowded", testInfo.project.name + ".webp"], true);

  await page.goto("/instance/users/00000000-0000-4000-8000-000000000605/edit");
  await expect(page.getByRole("heading", { name: "Edit Grace Hopper", level: 1 })).toBeVisible();
  await expectFitsViewport(page);
  await page.getByRole("button", { name: "Remove Security champions" }).click();
  await page.getByRole("button", { name: "Remove Data science" }).click();
  await page.getByPlaceholder("Search groups and roles").fill("support");
  await scrollToTop(page);
  await captureScreenshot(page, ["screens", "person-edit-crowded", testInfo.project.name + ".webp"], true);
});

test(
  "Add person form, assignment picker and duplicate username",
  { tag: "@feature/people" },
  async ({ page }, testInfo) => {
    await signIn(page, "/instance/users/new");
    await expect(page.getByRole("heading", { name: "Add user", exact: true })).toBeVisible();
    await expectFitsViewport(page);
    await expect(page.getByText(everyone).locator("visible=true")).toBeVisible();
    await captureThemes(page, testInfo, "person-create");
    await useLightTheme(page);

    await page.getByRole("button", { name: /Add groups/i }).click();
    const picker = page.getByRole("dialog");
    await expect(picker.getByText("Engineering", { exact: true })).toBeVisible();
    await picker.getByText("Engineering", { exact: true }).click();
    await captureThemes(page, testInfo, "person-assignment-picker");
    await useLightTheme(page);
    await picker.getByRole("button", { name: "Done", exact: true }).click();
    await expect(page.locator('li[data-kind="group"]').getByText("Engineering", { exact: true })).toBeVisible();

    await page.getByLabel("First name").fill("Ada");
    await page.getByLabel("Last name").fill("Lovelace");
    await page.getByLabel("Username").fill("ada.lovelace");
    await page.getByRole("button", { name: "Add user", exact: true }).click();
    await expect(page.getByText("That username or email is already in use.")).toBeVisible();
    // Clicking the below-the-fold submit button on small viewports leaves a timing-dependent scroll offset.
    await scrollToTop(page);
    await captureScreenshot(page, ["screens", "person-create", testInfo.project.name + "-error.webp"], true);
  },
);
