import { expectFitsViewport } from "#/capture/layout.ts";
import { captureScreenshot, captureThemes, scrollToTop, useLightTheme } from "#/capture/screenshot.ts";
import { signIn } from "#/capture/sign-in.ts";
import { expect, isInteractionReference, selectScenario, test } from "#/capture/test.ts";

test("Statement playground", async ({ page }, testInfo) => {
  // This scope has custom Fields and two versions of the Bug Template.
  await selectScenario(page, "ticket-type-management");
  await signIn(page, "/access/rules");
  await page.getByRole("link", { name: "Statement playground" }).click();
  await expect(page.getByRole("heading", { name: "Statement playground", level: 1 })).toBeVisible();

  await expect(page.getByRole("combobox", { name: "Applies to" })).toContainText("Only Default Organization");
  await page.getByRole("combobox", { name: "Method" }).click();
  await page.getByRole("option", { name: "PATCH", exact: true }).click();
  await page.getByRole("textbox", { name: "API path" }).fill("/api/v0/tickets/.*");
  await page
    .getByRole("textbox", { name: "Condition" })
    .fill('object.priority == "high"\n  && object.createdBy != principal.id');
  await page.getByRole("button", { name: "Add Role" }).click();
  await page.getByRole("dialog").getByText("Developer", { exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Done", exact: true }).click();

  const json = page.getByRole("textbox", { name: /^JSON of/ });
  const cases = [
    {
      name: "High priority",
      user: { username: "new.developer", roles: ["developer"], groups: ["engineering"] },
      priority: "high",
      expected: "Not allowed",
    },
    { name: "Low priority", user: "ada.lovelace", priority: "low", expected: "Not allowed" },
  ];
  for (const [index, { name, user, priority, expected }] of cases.entries()) {
    if (index > 0) await page.getByRole("button", { name: "Add input" }).click();
    await page.getByRole("textbox", { name: "Name", exact: true }).fill(name);
    await page.getByRole("combobox", { name: "Expected" }).click();
    await page.getByRole("option", { name: expected, exact: true }).click();
    const input = {
      user,
      request: "PATCH /api/v0/tickets/t-42",
      template: "bug@2",
      object: { title: "Sign-in fails", createdBy: "00000000-0000-4000-8000-000000000602", priority },
    };
    await json.fill(JSON.stringify(input, undefined, 2));
  }
  await expect(json.getByText("alan.turing", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Run all" }).click();
  await expect(page.getByText("2 inputs, 1 not as expected", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "High priority", exact: true }).click();
  const result = page.getByRole("region", { name: "Result: High priority" });
  await expect(result.getByText("Decides the result", { exact: true }).locator("visible=true")).toBeVisible();
  await expectFitsViewport(page);
  await page.mouse.move(0, 0);
  await scrollToTop(page);
  await captureThemes(page, testInfo, "statement-playground");
  await useLightTheme(page);

  // The lower sections are taller than some screens, so hide the sticky header while capturing them.
  const hideHeader = await page.addStyleTag({ content: "header { visibility: hidden !important; }" });
  const inputs = page.getByRole("region", { name: "Input", exact: true });
  await captureScreenshot(inputs, ["screens", "statement-playground-inputs", testInfo.project.name + ".webp"], true);
  await captureScreenshot(result, ["screens", "statement-playground-result", testInfo.project.name + ".webp"], true);
  await hideHeader.evaluate((element) => (element as Element).remove());

  await result.getByRole("button", { name: "Draft Statement", exact: true }).locator("visible=true").click();
  const dialog = page.getByRole("dialog", { name: "Draft Statement" });
  await expect(dialog.getByText("Group Engineering", { exact: true })).toBeVisible();
  await captureScreenshot(dialog, ["screens", "statement-playground-dialog", testInfo.project.name + ".webp"], true);
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();

  // Suggestions name the Fields and Options of the chosen Template.
  await json.fill(
    '{"user": "ada.lovelace", "request": "PATCH /api/v0/tickets/t-42", "template": "bug@2", "object": {}}',
  );
  await json.press("ArrowLeft");
  await json.press("ArrowLeft");
  await json.pressSequentially('"');
  const suggestions = page.getByRole("listbox");
  await expect(suggestions.getByRole("option", { name: /priority/ })).toBeVisible();
  await captureScreenshot(
    suggestions,
    ["screens", "statement-playground-suggestions", testInfo.project.name + ".webp"],
    true,
  );
});

test("ACL log", async ({ page }, testInfo) => {
  await signIn(page, "/access/logs");
  await expect(page.getByRole("heading", { name: "ACL log", level: 1 })).toBeVisible();
  await expect(page.getByText("Showing 1–8 of 8 requests")).toBeVisible();
  await expectFitsViewport(page);
  await captureThemes(page, testInfo, "acl-log");
  await useLightTheme(page);

  const id = "019b4f0a-7c31-7a52-8e1d-000000000001";
  await page.getByRole("link", { name: id }).locator("visible=true").click();
  await expect(page.getByRole("heading", { name: id, level: 1 })).toBeVisible();
  await expect(page.getByText("Decides the result", { exact: true }).locator("visible=true")).toHaveCount(2);
  await expectFitsViewport(page);
  await page.mouse.move(0, 0);
  await scrollToTop(page);
  await captureThemes(page, testInfo, "acl-log-detail");
  await useLightTheme(page);

  // The lower sections are taller than some screens, so hide the sticky header while capturing them.
  const hideHeader = await page.addStyleTag({ content: "header { visibility: hidden !important; }" });
  const statements = page.getByRole("region", { name: "Statement", exact: true });
  const statementsName = ["screens", "acl-log-statements"];
  await captureScreenshot(statements, [...statementsName, testInfo.project.name + ".webp"], true);
  await page.getByRole("tab", { name: /Did not take part/ }).click();
  await expect(page.getByText("role_read", { exact: true }).locator("visible=true")).toBeVisible();
  await page.mouse.move(0, 0);
  await captureScreenshot(statements, [...statementsName, testInfo.project.name + "-not-part.webp"], true);

  const input = page.getByRole("region", { name: "Input", exact: true });
  await page.getByRole("tab", { name: "Request Header" }).click();
  await expect(input.getByText("authorization", { exact: true })).toBeVisible();
  await page.mouse.move(0, 0);
  await captureScreenshot(input, ["screens", "acl-log-input", testInfo.project.name + ".webp"], true);
  await hideHeader.evaluate((element) => (element as Element).remove());

  await page.getByRole("tab", { name: /^Took part/ }).click();
  await page.getByRole("button", { name: "ticket_high_priority_locked" }).locator("visible=true").click();
  const dialog = page.getByRole("dialog", { name: "ticket_high_priority_locked" });
  await expect(dialog.getByText("Group Engineering", { exact: true })).toBeVisible();
  await captureScreenshot(dialog, ["screens", "acl-log-statement", testInfo.project.name + ".webp"], true);

  await page.goto("/access/logs/019b4f0a-7c31-7a52-8e1d-000000000004");
  await expect(page.getByText("ticket_hide_security", { exact: true }).locator("visible=true")).toBeVisible();
  await expect(page.getByText("ticket_read_request", { exact: true }).locator("visible=true")).toBeVisible();
  await page.addStyleTag({ content: "header { visibility: hidden !important; }" });
  await captureScreenshot(statements, [...statementsName, testInfo.project.name + "-list.webp"], true);
});

// Groups and Roles share their screens; each runs once with what only it has.
const accessScreens = [
  {
    screen: "group",
    path: "/team/groups",
    plural: "groups",
    total: 4,
    installed: "Global",
    deleted: ["Customer support", "Product team"],
    name: "Engineering",
    id: "00000000-0000-4000-8000-000000000403",
    secondTab: /Roles/,
    inherited: "via group Customer support",
    add: "Add child groups",
    pick: "Product team",
    remove: "Remove Customer support",
    confirmed: "Platform engineering",
    addTitle: "Add group",
    takenCode: "PRODUCT",
  },
  {
    screen: "role",
    path: "/access/roles",
    plural: "roles",
    total: 4,
    installed: "Basic User",
    deleted: ["Member", "Reviewer"],
    name: "Developer",
    id: "00000000-0000-4000-8000-000000000405",
    secondTab: /Statements/,
    inherited: "via role Member",
    add: "Add statements",
    pick: "user_list_hide_self",
    remove: "Remove Member",
    confirmed: "Ticket developer",
    addTitle: "Add role",
    takenCode: "MEMBER",
  },
] as const;

for (const access of accessScreens) {
  const origin = "http://127.0.0.1:4173";

  test(`Manage ${access.plural}: list and deletion`, async ({ page }, testInfo) => {
    await selectScenario(page, "access-management");
    await signIn(page, access.path);
    await expect(page.getByText(`Showing 1–${access.total} of ${access.total} ${access.plural}`)).toBeVisible();
    // What the product installs can be opened, but not selected for deletion.
    await expect(page.getByRole("checkbox", { name: "Select " + access.installed })).toBeDisabled();
    await expectFitsViewport(page);
    await captureThemes(page, testInfo, access.plural);
    await useLightTheme(page);

    const all = page.getByRole("checkbox", { name: "Select all on this page" });
    if (await all.isVisible()) {
      // Selecting everything on the page leaves out what the product installs.
      await all.check();
      await expect(page.getByText(`${access.total - 1} selected`)).toBeVisible();
      await expect(page.getByRole("checkbox", { name: "Select " + access.installed })).not.toBeChecked();
      await all.uncheck();
    }
    for (const name of access.deleted) {
      await page.getByRole("checkbox", { name: "Select " + name }).check();
    }
    await page.getByRole("button", { name: "Delete", exact: true }).click();
    const dialog = page.getByRole("alertdialog");
    await expect(dialog.getByRole("heading", { name: `Delete 2 ${access.plural}?` })).toBeVisible();
    await captureThemes(page, testInfo, access.plural + "-delete-confirmation");
    if (!isInteractionReference(testInfo)) return;
    await dialog.getByRole("button", { name: "Delete", exact: true }).click();
    await expect(page.getByText("2 deleted, 0 failed.")).toBeVisible();
    await page.getByRole("button", { name: "Close" }).click();
    await expect(page.getByText(`Showing 1–2 of 2 ${access.plural}`)).toBeVisible();
  });

  test(`Manage ${access.plural}: details, edit and confirmation`, async ({ page }, testInfo) => {
    await selectScenario(page, "access-management");
    await signIn(page, access.path);
    await page.getByRole("link", { name: access.installed, exact: true }).click();
    await expect(page.getByRole("heading", { name: access.installed, level: 1 })).toBeVisible();
    await expect(page.getByRole("link", { name: "Edit" })).toHaveCount(0);
    await captureScreenshot(page, ["screens", access.screen + "-installed", testInfo.project.name + ".webp"], true);

    await page.goto(access.path + "/" + access.id);
    await expect(page.getByRole("heading", { name: access.name, level: 1 })).toBeVisible();
    await expectFitsViewport(page);
    await captureThemes(page, testInfo, access.screen + "-details");
    await useLightTheme(page);
    const card = page.getByRole("region", { name: "Access", exact: true });
    // The card is taller than a phone, so hide the sticky header while capturing it.
    const hideHeaders = await page.addStyleTag({ content: "header { visibility: hidden !important; }" });
    const compact = !(await page.evaluate(() => matchMedia("(min-width: 64rem)").matches));
    if (compact) await card.getByRole("tab", { name: access.secondTab }).click();
    await expect(card.getByText(access.inherited, { exact: true }).locator("visible=true").first()).toBeVisible();
    await captureScreenshot(
      card,
      ["screens", access.screen + "-details-access", testInfo.project.name + ".webp"],
      true,
    );
    await hideHeaders.evaluate((element) => (element as Element).remove());

    await page.getByRole("link", { name: "Edit" }).click();
    await expect(page.getByRole("heading", { name: "Edit " + access.name, level: 1 })).toBeVisible();
    await expect(page.getByLabel("Name *")).toHaveValue(access.name);
    await expectFitsViewport(page);
    await captureThemes(page, testInfo, access.screen + "-edit");
    await useLightTheme(page);

    await page.getByRole("button", { name: access.remove }).click();
    await expect(page.locator('li[data-state="lost"]').locator("visible=true").first()).toBeVisible();
    if (compact && access.screen === "role") await page.getByRole("tab", { name: access.secondTab }).click();
    await page.getByRole("button", { name: access.add }).click();
    const picker = page.getByRole("dialog");
    await picker.getByText(access.pick, { exact: true }).click();
    await captureScreenshot(page, ["screens", access.screen + "-edit-picker", testInfo.project.name + ".webp"], true);
    await picker.getByRole("button", { name: "Done", exact: true }).click();
    const hideAgain = await page.addStyleTag({ content: "header { visibility: hidden !important; }" });
    await captureScreenshot(card, ["screens", access.screen + "-edit-changes", testInfo.project.name + ".webp"], true);
    await hideAgain.evaluate((element) => (element as Element).remove());

    await scrollToTop(page);
    await page.getByLabel("Name *").fill(access.confirmed);
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByRole("dialog").getByText("Confirm changes")).toBeVisible();
    await captureScreenshot(page, ["screens", access.screen + "-edit-confirm", testInfo.project.name + ".webp"], true);
    await page.getByRole("button", { name: "Confirm and save" }).click();
    await expect(page).toHaveURL(origin + access.path + "/" + access.id);
    await expect(page.getByRole("heading", { name: access.confirmed, level: 1 })).toBeVisible();
  });

  test(`Manage ${access.plural}: add form and duplicate code`, async ({ page }, testInfo) => {
    await selectScenario(page, "access-management");
    await signIn(page, access.path + "/new");
    await expect(page.getByRole("heading", { name: access.addTitle, level: 1 })).toBeVisible();
    await expectFitsViewport(page);
    await captureThemes(page, testInfo, access.screen + "-create");
    await useLightTheme(page);
    await page.getByLabel("Name *").fill("Duplicate");
    await page.getByLabel("Code *").fill(access.takenCode);
    await page.getByRole("button", { name: access.addTitle, exact: true }).click();
    await expect(page.getByText(`That code is already in use by another ${access.screen}.`)).toBeVisible();
    await scrollToTop(page);
    await captureScreenshot(page, ["screens", access.screen + "-create", testInfo.project.name + "-error.webp"], true);
  });
}
