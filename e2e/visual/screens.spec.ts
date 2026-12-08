import { expect, test, type Locator, type Page, type TestInfo } from "@playwright/test";

async function captureThemes(page: Page, testInfo: TestInfo, screen: string) {
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
  await expect.soft(page).toHaveScreenshot(["screens", screen, testInfo.project.name + ".webp"]);
  await page.emulateMedia({ colorScheme: "dark" });
  await expect
    .soft(page)
    .toHaveScreenshot(["screens", screen, testInfo.project.name.replace(/-light$/, "-dark") + ".webp"]);
}

function controlHeight(testInfo: TestInfo) {
  return testInfo.project.name.includes("desktop") ? "36px" : "44px";
}

async function expectControl(control: Locator, testInfo: TestInfo, leadingIcon = false) {
  await expect(control).toBeVisible();
  await expect(control).toHaveCSS("height", controlHeight(testInfo));
  await expect(control).toHaveCSS("border-top-left-radius", "6px");
  await expect(control).toHaveCSS("font-size", "14px");
  await expect(control).toHaveCSS("padding-left", leadingIcon ? "36px" : "12px");
  await expect(control).toHaveCSS("padding-right", "12px");
}

async function controlBounds(control: Locator) {
  return control.evaluate((element) => {
    const { x, y, width, height } = element.getBoundingClientRect();
    return { x, y, width, height };
  });
}

async function expectFilterLayout(page: Page, testInfo: TestInfo) {
  const search = page.getByLabel("Search by title");
  const type = page.getByLabel("Ticket type");
  const status = page.getByLabel("Filter status");
  const sort = page.getByLabel("Sort tickets");
  await expectControl(search, testInfo, true);
  for (const control of [type, status, sort, page.getByRole("link", { name: "Create ticket" })]) {
    await expectControl(control, testInfo);
  }
  const [a, b, c, d] = await Promise.all([
    controlBounds(search),
    controlBounds(type),
    controlBounds(status),
    controlBounds(sort),
  ]);
  if (await page.evaluate(() => matchMedia("(min-width: 64rem)").matches)) {
    for (const item of [b, c, d]) expect(Math.abs(item.y - a.y)).toBeLessThanOrEqual(1);
    expect(Math.abs(b.x - a.x - a.width - 8)).toBeLessThanOrEqual(1);
    expect(Math.abs(c.x - b.x - b.width - 8)).toBeLessThanOrEqual(1);
    expect(Math.abs(d.x - c.x - c.width - 8)).toBeLessThanOrEqual(1);
  } else {
    expect(Math.abs(b.y - a.y - a.height - 8)).toBeLessThanOrEqual(1);
    expect(Math.abs(b.y - c.y)).toBeLessThanOrEqual(1);
    expect(Math.abs(b.width - c.width)).toBeLessThanOrEqual(1);
    expect(Math.abs(c.x - b.x - b.width - 8)).toBeLessThanOrEqual(1);
    expect(Math.abs(d.y - b.y - b.height - 8)).toBeLessThanOrEqual(1);
    expect(Math.abs(a.x - d.x)).toBeLessThanOrEqual(1);
    expect(Math.abs(a.width - d.width)).toBeLessThanOrEqual(1);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
}

async function signIn(page: Page) {
  await page.goto("/");
  await page.getByRole("link", { name: "Sign in", exact: true }).click();
  await page.getByLabel("Username").fill("preview");
  await page.getByLabel("Password").fill("preview");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL("http://127.0.0.1:4173/overview");
  await expect(page.getByRole("heading", { name: "Your workspace" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Browse tickets" })).toBeVisible();
}

test("Home", async ({ page }, testInfo) => {
  await page.clock.setFixedTime(new Date("2026-12-01T00:00:00Z"));
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Work, made clear.", exact: true })).toBeVisible();
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
  await captureThemes(page, testInfo, "home");
});

test("Account", async ({ page }, testInfo) => {
  await page.clock.setFixedTime(new Date("2026-12-01T00:00:00Z"));
  await page.goto("/account");
  await page.getByLabel("Username").fill("preview");
  await page.getByLabel("Password").fill("preview");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "Account", exact: true })).toBeVisible();
  await expect(page.getByText("Signed in as Preview User")).toBeVisible();
  await expect(page).toHaveURL("http://127.0.0.1:4173/account");
  const session = await page.request.get("/api/auth/session");
  expect(await session.json()).toEqual({ authenticated: true, user: { id: "preview-user", name: "Preview User" } });
  const cookies = await page.context().cookies();
  expect(cookies.some((cookie) => cookie.name === "taskmigo_session" && cookie.httpOnly)).toBe(true);
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
  await expect.soft(page).toHaveScreenshot(["screens", "account", `${testInfo.project.name}.webp`]);
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL("http://127.0.0.1:4173/");
  await expect(page.getByRole("heading", { name: "Work, made clear.", exact: true })).toBeVisible();
  const signedOut = await page.request.get("/api/auth/session");
  expect(await signedOut.json()).toEqual({ authenticated: false });
});

test("Login", async ({ page }, testInfo) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Sign in" }).click();
  await expect(page).toHaveURL("http://127.0.0.1:4174/login");
  await expect(page.getByRole("heading", { name: "Sign in", exact: true })).toBeVisible();
  await expect(page.locator('input[name="_csrf"]')).toHaveValue(/.+/);
  await expect(page.getByLabel("Username")).toBeVisible();
  await expect(page.getByLabel("Password")).toBeVisible();
  await expect(page.getByLabel("Username")).toHaveCSS("height", "48px");
  await expect(page.getByLabel("Password")).toHaveCSS("height", "48px");
  await expect(page.getByRole("button", { name: "Sign in" })).toHaveCSS("height", "48px");
  await expect(page.getByText("Work, made clear.").filter({ visible: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await expect(page.getByRole("alert")).toBeHidden();
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
  // Report both existing theme snapshots even when the light comparison fails.
  await expect.soft(page).toHaveScreenshot(["screens", "login", `${testInfo.project.name}.webp`]);

  await page.emulateMedia({ colorScheme: "dark" });
  await expect(page).toHaveScreenshot([
    "screens",
    "login",
    `${testInfo.project.name.replace(/-light$/, "-dark")}.webp`,
  ]);
});

test("Login error", async ({ page }, testInfo) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Sign in" }).click();
  await page.getByLabel("Username").fill("preview");
  await page.getByLabel("Password").fill("invalid");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("alert")).toContainText("Unable to sign in");
  await expect(page.getByLabel("Password")).toHaveValue("");
  await expect(page).toHaveURL("http://127.0.0.1:4174/login?error");
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
  await expect(page).toHaveScreenshot(["screens", "login", `${testInfo.project.name}-error.webp`]);
});

test("Workspace overview and settings", async ({ page }, testInfo) => {
  await signIn(page);
  await captureThemes(page, testInfo, "workspace");
  await page.emulateMedia({ colorScheme: "light" });
  await page.getByRole("link", { name: "Open settings", exact: true }).click();
  await expect(page).toHaveURL("http://127.0.0.1:4173/settings");
  await expect(page.getByRole("heading", { name: "Settings", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Ticket types" })).toHaveAttribute("href", "/work/ticket-types");
  await captureThemes(page, testInfo, "settings");
});

test("Ticket list, empty and error states", async ({ page }, testInfo) => {
  await signIn(page);
  await page.getByRole("link", { name: "Browse tickets" }).click();
  await expect(page).toHaveURL("http://127.0.0.1:4173/work/tickets");
  await expect(page.getByRole("heading", { name: "Tickets", exact: true })).toBeVisible();
  await expect(
    page.getByRole("link", { name: /^Login error message is difficult to understand/ }).filter({ visible: true }),
  ).toBeVisible();
  await expect(page.getByText("Showing 1–8 of 8 tickets")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await expectFilterLayout(page, testInfo);
  await captureThemes(page, testInfo, "work-items");
  await expectFilterLayout(page, testInfo);
  await page.emulateMedia({ colorScheme: "light" });
  const search = page.getByLabel("Search by title");
  await search.fill("not-found-fixture");
  await expect(page.getByRole("heading", { name: "No tickets found" })).toBeVisible();
  await expect.soft(page).toHaveScreenshot(["screens", "work-items", testInfo.project.name + "-empty.webp"]);
  await search.fill("fixture-service-unavailable");
  await expect(page.getByRole("alert").filter({ hasText: "Unable to load tickets" })).toBeVisible();
  await expect.soft(page).toHaveScreenshot(["screens", "work-items", testInfo.project.name + "-error.webp"]);
  await search.fill("");
  await expect(page.getByText("Showing 1–8 of 8 tickets")).toBeVisible();
  const type = page.getByRole("combobox", { name: "Ticket type" });
  await expect(type.locator('[data-slot="select-value"]')).toHaveText("All types");
  await type.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("listbox")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("listbox")).toBeHidden();
  await expect(type).toBeFocused();
  await type.click();
  await page.getByRole("option", { name: "Bug", exact: true }).click();
  await expect(type.locator('[data-slot="select-value"]')).toHaveText("Bug");
  const sort = page.getByRole("combobox", { name: "Sort tickets" });
  await sort.click();
  await page.getByRole("option", { name: "Title: A–Z", exact: true }).click();
  await expect(sort.locator('[data-slot="select-value"]')).toHaveText("Title: A–Z");
});

test("Create ticket form controls", async ({ page }, testInfo) => {
  await signIn(page);
  await page.goto("/work/tickets/new");
  await expect(page.getByRole("heading", { name: "Create ticket", exact: true })).toBeVisible();
  const type = page.getByLabel("Ticket type");
  const title = page.getByLabel("Title", { exact: true });
  const status = page.getByLabel("Status", { exact: true });
  const submit = page.getByRole("button", { name: "Create ticket" });
  const controls = [type, title, status, submit, page.getByRole("link", { name: "Cancel" })];
  for (const control of controls) await expectControl(control, testInfo);
  const [a, b, c] = await Promise.all([controlBounds(type), controlBounds(title), controlBounds(status)]);
  expect(Math.abs(b.x - a.x)).toBeLessThanOrEqual(1);
  expect(b.y).toBeLessThan(a.y);
  if (await page.evaluate(() => matchMedia("(min-width: 64rem)").matches)) {
    expect(Math.abs(c.y - a.y)).toBeLessThanOrEqual(1);
    expect(Math.abs(c.width - a.width)).toBeLessThanOrEqual(1);
    expect(Math.abs(c.x - a.x - a.width - 16)).toBeLessThanOrEqual(1);
    expect(Math.abs(b.width - a.width - c.width - 16)).toBeLessThanOrEqual(1);
  } else {
    expect(Math.abs(c.x - a.x)).toBeLessThanOrEqual(1);
    expect(Math.abs(b.width - a.width)).toBeLessThanOrEqual(1);
    expect(Math.abs(c.width - a.width)).toBeLessThanOrEqual(1);
  }
  const action = await controlBounds(submit);
  expect(action.y + action.height).toBeLessThanOrEqual(b.y);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await expect(submit).toBeDisabled();
  expect(await type.evaluate((element) => (element as HTMLSelectElement).validity.valueMissing)).toBe(true);
  await type.selectOption({ label: "Bug" });
  await expect(submit).toBeEnabled();
  expect(await type.evaluate((element) => (element as HTMLSelectElement).validity.valueMissing)).toBe(false);
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  await page.getByLabel("Description", { exact: true }).fill("## Issue");
  await expect(page.locator('input[name="field:description"]')).toHaveValue("## Issue");
  await page.getByRole("button", { name: "Visual", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Issue", exact: true })).toBeVisible();
  await captureThemes(page, testInfo, "create-work-item");
  for (const control of controls) await expectControl(control, testInfo);
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  await expect(page.getByLabel("Description", { exact: true })).toHaveValue("## Issue");
});

test("Workspace navigation and account menu", async ({ page }, testInfo) => {
  await signIn(page);
  if (testInfo.project.name === "mobile-light") {
    const navigation = page.getByRole("button", { name: "Open navigation" });
    const drawer = page.getByRole("dialog");
    await navigation.click();
    await expect(drawer).toBeVisible();
    await expect.soft(page).toHaveScreenshot(["screens", "workspace", "mobile-light-navigation.webp"]);
    await page.keyboard.press("Escape");
    await expect(drawer).toBeHidden();
    await expect(navigation).toBeFocused();
  }
  await page.getByRole("button", { name: "Account menu" }).filter({ visible: true }).click();
  await expect(page.getByRole("link", { name: "My account", exact: true })).toBeVisible();
  await expect.soft(page).toHaveScreenshot(["screens", "workspace", testInfo.project.name + "-account-menu.webp"]);
});
