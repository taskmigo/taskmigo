import { expect, test, type Page, type TestInfo } from "@playwright/test";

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

async function signIn(page: Page) {
  await page.goto("/");
  await page.getByRole("link", { name: "Sign in", exact: true }).click();
  await page.getByLabel("Username").fill("preview");
  await page.getByLabel("Password").fill("preview");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL("http://127.0.0.1:4173/overview");
  await expect(page.getByRole("heading", { name: "Your workspace" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Browse work" })).toBeVisible();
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
  await expect(page.getByRole("link", { name: "Work item types" })).toHaveAttribute("href", "/work/types");
  await captureThemes(page, testInfo, "settings");
});

test("Work item list, empty and error states", async ({ page }, testInfo) => {
  await signIn(page);
  await page.getByRole("link", { name: "Browse work" }).click();
  await expect(page).toHaveURL("http://127.0.0.1:4173/work/items");
  await expect(page.getByRole("heading", { name: "Work items", exact: true })).toBeVisible();
  await expect(
    page.getByRole("link", { name: /^Login error message is difficult to understand/ }).filter({ visible: true }),
  ).toBeVisible();
  await expect(page.getByText("Showing 1–8 of 8 work items")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await captureThemes(page, testInfo, "work-items");
  await page.emulateMedia({ colorScheme: "light" });
  const search = page.getByLabel("Search by title");
  await search.fill("not-found-fixture");
  await expect(page.getByRole("heading", { name: "No work items found" })).toBeVisible();
  await expect.soft(page).toHaveScreenshot(["screens", "work-items", testInfo.project.name + "-empty.webp"]);
  await search.fill("fixture-service-unavailable");
  await expect(page.getByRole("alert").filter({ hasText: "Unable to load work items" })).toBeVisible();
  await expect.soft(page).toHaveScreenshot(["screens", "work-items", testInfo.project.name + "-error.webp"]);
});

test("Workspace navigation and account menu", async ({ page }, testInfo) => {
  await signIn(page);
  if (testInfo.project.name === "mobile-light") {
    await page.getByRole("button", { name: "Open navigation" }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await expect.soft(page).toHaveScreenshot(["screens", "workspace", "mobile-light-navigation.webp"]);
    await page.keyboard.press("Escape");
  }
  await page.getByRole("button", { name: "Account menu" }).filter({ visible: true }).click();
  await expect(page.getByRole("link", { name: "My account", exact: true })).toBeVisible();
  await expect.soft(page).toHaveScreenshot(["screens", "workspace", testInfo.project.name + "-account-menu.webp"]);
});
