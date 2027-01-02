import { expectFitsViewport } from "#/capture/layout.ts";
import { captureThemes, scrollToBottom, scrollToTop, useLightTheme } from "#/capture/screenshot.ts";
import { signIn } from "#/capture/sign-in.ts";
import { expect, selectScenario, test } from "#/capture/test.ts";

test(
  "Organizations",
  {
    tag: ["@feature/organizations", "@feature/people"],
    annotation: [{ type: "testcase", description: "WORKSPACE-TC-0174:TfeJI4Ix" }],
  },
  async ({ page }, testInfo) => {
    await selectScenario(page, "organizations");

    await signIn(page, "/instance/organizations");
    await expect(page.getByRole("heading", { name: "Organizations", level: 1 })).toBeVisible();
    await expect(page.getByText("Warehouse and Cold Storage", { exact: true })).toBeVisible();
    await expectFitsViewport(page);
    await captureThemes(page, testInfo, "organizations");
    await useLightTheme(page);

    await page.getByRole("button", { name: "New organization" }).click();
    const create = page.getByRole("dialog", { name: "New organization" });
    await create.getByLabel("Name").fill("Đà Nẵng Office");
    await create.getByLabel("Parent organization").click();
    await page.getByRole("option", { name: "Nam Phong Group", exact: true }).click();
    await expect(create.getByRole("button", { name: "Remove Preview User" })).toBeVisible();
    // The dialog can put a button below the pointer that chose the parent, which would draw it as hovered.
    await page.mouse.move(0, 0);
    await captureThemes(page, testInfo, "organization-create");
    await useLightTheme(page);
    await create.getByRole("button", { name: "Cancel" }).click();

    await page.getByRole("button", { name: "Actions for Nam Phong Retail" }).click();
    await page.getByRole("button", { name: "View history" }).click();
    const history = page.getByRole("dialog", { name: "History of Nam Phong Retail" });
    await expect(history.getByText("Phong Phú Retail", { exact: true }).first()).toBeVisible();
    await scrollToTop(page);
    await captureThemes(page, testInfo, "organization-history");
    await useLightTheme(page);

    await page.goto("/org/nam-phong-retail/tickets");
    await expect(page.getByText("This organization is archived. Its work is read-only.")).toBeVisible();
    await expectFitsViewport(page);
    await captureThemes(page, testInfo, "organization-archived");
    await useLightTheme(page);

    const navigation = page.getByRole("button", { name: "Open navigation" });
    if (await navigation.isVisible()) {
      await navigation.click();
    }
    await page.getByRole("button", { name: "Organization: Nam Phong Retail" }).locator("visible=true").click();
    await expect(page.getByRole("link", { name: /^Warehouse and Cold Storage/ })).toBeVisible();
    await captureThemes(page, testInfo, "organization-switcher");
  },
);

// A test of its own, so that the screens above and these each stay within the time of one test.
test(
  "Organization dialogs",
  {
    tag: ["@feature/organizations", "@feature/people"],
    annotation: [{ type: "testcase", description: "WORKSPACE-TC-0174:TfeJI4Ix" }],
  },
  async ({ page }, testInfo) => {
    await selectScenario(page, "organizations");
    await signIn(page, "/instance/organizations");
    await expect(page.getByText("Warehouse and Cold Storage", { exact: true })).toBeVisible();

    // Rename, Move and Archive are shown for the longest name, and Restore for the archived company.
    const longest = /^Actions for Nam Phong Research/;
    for (const [organization, action, role, screen] of [
      [longest, "Rename", "dialog", "organization-rename"],
      [longest, "Move", "dialog", "organization-move"],
      [longest, "Archive", "alertdialog", "organization-archive"],
      ["Actions for Nam Phong Retail", "Restore", "alertdialog", "organization-restore"],
    ] as const) {
      await page.getByRole("button", { name: organization }).click();
      await page.getByRole("button", { name: action, exact: true }).click();
      const dialog = page.getByRole(role);
      await expect(dialog).toBeVisible();
      await expectFitsViewport(page);
      // Opening the row actions can leave the page scrolled, which would move the list behind the dialog.
      await scrollToTop(page);
      await page.mouse.move(0, 0);
      await captureThemes(page, testInfo, screen);
      await useLightTheme(page);
      await dialog.getByRole("button", { name: "Cancel" }).click();
      await expect(dialog).toHaveCount(0);
    }
  },
);

test(
  "Access of an Organization",
  {
    tag: ["@feature/access", "@feature/organizations", "@feature/people"],
    annotation: [{ type: "testcase", description: "PEOPLE-TC-0136:HEY5tsGF" }],
  },
  async ({ page }, testInfo) => {
    await selectScenario(page, "organizations");
    const work = "/org/nam-phong-logistics";
    // The switcher loads apart from the page and moves the menu down. On a phone it is in the page, but hidden.
    const switcher = page.locator("aside").getByLabel("Organization: Nam Phong Logistics");

    await signIn(page, work + "/members");
    await expect(page.getByRole("heading", { name: "People", level: 1 })).toBeVisible();
    await expect(page.getByRole("link", { name: "Alan Turing" }).locator("visible=true")).toBeVisible();
    await expect(switcher).toBeAttached();
    await expectFitsViewport(page);
    await captureThemes(page, testInfo, "organization-people");
    await useLightTheme(page);

    await page.getByRole("link", { name: "Alan Turing" }).locator("visible=true").click();
    await expect(page.getByRole("heading", { name: "Alan Turing" })).toBeVisible();
    await expect(page.getByRole("region", { name: "Engagements" })).toContainText("Contractor");
    await expect(page.getByText("via group Support team", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Remove Route planners" }).click();
    await expectFitsViewport(page);
    await captureThemes(page, testInfo, "organization-person-access");
    await useLightTheme(page);

    page.once("dialog", (dialog) => dialog.accept());
    await page.goto(work + "/access-rules/new");
    await page.getByRole("textbox", { name: "Code" }).fill("ticket_read_request");
    await page.getByRole("textbox", { name: "API path" }).fill("/api/v0/tickets(/[^/]+)?");
    await page.getByRole("textbox", { name: "Condition" }).fill("return true;");
    await expect(page.getByRole("button", { name: "Add access rule" })).toBeEnabled();
    await expect(switcher).toBeAttached();
    await expectFitsViewport(page);
    await captureThemes(page, testInfo, "organization-rule-create");
    await useLightTheme(page);

    page.once("dialog", (dialog) => dialog.accept());
    await page.goto(work + "/roles");
    await expect(page.getByRole("heading", { name: "Roles", level: 1 })).toBeVisible();
    await expect(page.getByRole("link", { name: "Ticket agent" }).locator("visible=true")).toBeVisible();
    await expect(switcher).toBeAttached();
    await expectFitsViewport(page);
    await captureThemes(page, testInfo, "organization-roles");
    await useLightTheme(page);

    const navigation = page.getByRole("button", { name: "Open navigation" });
    if (await navigation.isVisible()) {
      await navigation.click();
    }
    await page.getByRole("link", { name: "Organization settings", exact: true }).locator("visible=true").click();
    await expect(page.getByRole("heading", { name: "Access in Nam Phong Logistics" })).toBeVisible();
    await expectFitsViewport(page);
    await captureThemes(page, testInfo, "organization-settings");
  },
);

test(
  "Projects of an Organization",
  {
    tag: ["@feature/organizations", "@feature/people"],
    annotation: [{ type: "testcase", description: "PEOPLE-TC-0212:5ZW0h0oG" }],
  },
  async ({ page }, testInfo) => {
    await selectScenario(page, "organizations-projects");
    const organization = "/org/nam-phong-logistics";
    await signIn(page, organization + "/projects");
    await expect(page.getByRole("heading", { name: "Projects", level: 1 })).toBeVisible();
    await expect(page.getByRole("link", { name: "Customer website" })).toBeVisible();
    await expectFitsViewport(page);
    await captureThemes(page, testInfo, "projects");
    await useLightTheme(page);

    await page.getByRole("button", { name: "New project" }).click();
    const create = page.getByRole("dialog", { name: "New project" });
    await create.getByLabel("Name").fill("Đà Nẵng cold store");
    await expect(create.getByRole("button", { name: "Remove Preview User" })).toBeVisible();
    await page.mouse.move(0, 0);
    await captureThemes(page, testInfo, "project-create");
    await useLightTheme(page);
    await create.getByRole("button", { name: "Cancel" }).click();

    await page.getByRole("button", { name: "Actions for Customer website" }).click();
    await page.getByRole("button", { name: "Organizations", exact: true }).click();
    const sharing = page.getByRole("dialog", { name: "Organizations of Customer website" });
    await expect(sharing.getByText("Robin Studio")).toBeVisible();
    await expect(sharing.getByRole("button", { name: "Invite organization" })).toBeVisible();
    // The menu of the row scrolls a small screen by a few pixels only in some runs, which shows below the dialog.
    await scrollToBottom(page);
    await page.mouse.move(0, 0);
    await captureThemes(page, testInfo, "project-organizations");
    await useLightTheme(page);
    await sharing.getByRole("button", { name: "Close", exact: true }).last().click();
    await expect(sharing).toBeHidden();

    await page.getByRole("link", { name: "Customer website" }).click();
    await expect(page.getByRole("heading", { name: "Members", level: 1 })).toBeVisible();
    await expect(page.getByRole("link", { name: "Alan Turing" }).locator("visible=true")).toBeVisible();
    await expectFitsViewport(page);
    await page.mouse.move(0, 0);
    await captureThemes(page, testInfo, "project-members");
    await useLightTheme(page);

    await page.getByRole("link", { name: "Alan Turing" }).locator("visible=true").click();
    await expect(page.getByRole("heading", { name: "Alan Turing" })).toBeVisible();
    await expect(page.getByRole("region", { name: "Representation" })).toContainText("Warehouse and Cold Storage");
    await expectFitsViewport(page);
    await captureThemes(page, testInfo, "project-person");
    await useLightTheme(page);

    // On a phone the card starts below the first screen, so the longest Organization name is captured in view.
    await page
      .getByRole("region", { name: "Representation" })
      .getByRole("listitem")
      .filter({ hasText: "Sustainable Packaging" })
      .evaluate((element) => element.scrollIntoView({ block: "center" }));
    await captureThemes(page, testInfo, "project-person-representations");
    await useLightTheme(page);
    await scrollToTop(page);

    const navigation = page.getByRole("button", { name: "Open navigation" });
    if (await navigation.isVisible()) {
      await navigation.click();
    }
    await page.getByRole("button", { name: "Project: Customer website" }).locator("visible=true").click();
    await expect(page.getByRole("link", { name: /^Nam Phong Logistics/ })).toBeVisible();
    await captureThemes(page, testInfo, "project-switcher");
    await useLightTheme(page);

    await page.goto(new URL(page.url()).pathname.replace(/\/members\/.*$/, "/settings"));
    await expect(page.getByRole("heading", { name: "Project settings", level: 1 })).toBeVisible();
    await expect(page.getByRole("main").getByRole("link", { name: /^Ticket fields/ })).toBeVisible();
    await expectFitsViewport(page);
    await captureThemes(page, testInfo, "project-settings");
  },
);

test(
  "Organization directory",
  {
    tag: ["@feature/access", "@feature/organizations", "@feature/people"],
    annotation: [{ type: "testcase", description: "WORKSPACE-TC-0361:DdlIi7zq" }],
  },
  async ({ page }, testInfo) => {
    await selectScenario(page, "organizations");
    await signIn(page, "/org/nam-phong-group/directory");
    await expect(page.getByText("Grace Hopper").locator("visible=true")).toBeVisible();
    await expectFitsViewport(page);
    await captureThemes(page, testInfo, "organization-directory");
    await useLightTheme(page);

    await page.getByRole("tab", { name: "Projects" }).click();
    await expect(page.getByText("Customer website").locator("visible=true")).toBeVisible();
    await expectFitsViewport(page);
    await captureThemes(page, testInfo, "organization-directory-projects");
  },
);
