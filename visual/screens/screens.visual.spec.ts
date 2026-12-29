import { mkdir, writeFile } from "node:fs/promises";
import { dirname } from "node:path";

import { expect, test, type Cookie, type Locator, type Page, type TestInfo } from "@playwright/test";

import {
  editableMarkdown,
  expectMarkdownStyling,
  readMarkdownStyles,
  expectVisualModeStyles,
  stylingMarkdown,
} from "#/capture/markdown-styling.ts";

const bugColor = "oklch(0.637 0.237 25.331)";

const scenarioHeaders = (testInfo: TestInfo) => ({ "x-taskmigo-visual-scenario": testInfo.testId });

// Protocol checks are independent of viewport; UI-only continuations cover both interaction layouts.
function isProtocolReference(testInfo: TestInfo) {
  return testInfo.project.name === "desktop-light";
}

function isInteractionReference(testInfo: TestInfo) {
  return isProtocolReference(testInfo) || testInfo.project.name === "mobile-light";
}

test.beforeEach(async ({ context }, testInfo) => {
  await context.setExtraHTTPHeaders(scenarioHeaders(testInfo));
  // The "Connecting" screen stays for at least a second, so that a person does not see it flash. Its component tests own
  // that, and here every page load would wait for it.
  await context.addInitScript(() => {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync("[data-slot=status-screen] { animation-duration: 1ms !important }");
    document.adoptedStyleSheets.push(sheet);
  });
});

function typeBadge(page: Page, name: string) {
  return page.locator("[data-ticket-type-badge]").filter({ hasText: name, visible: true }).first();
}

async function expectAppearance(badge: Locator, name: string, color: string, icon: string) {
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

// Record the exact snapshot key alongside its owning native Playwright test.
async function captureScreenshot(target: Page | Locator, name: string[], soft = false) {
  test.info().annotations.push({ type: "visual-snapshot", description: name.join("/") });
  if (test.info().config.updateSnapshots === "all") {
    await test.step("Capture screenshot", () => saveScreenshot(target, test.info().snapshotPath(...name)));
  } else if (soft) {
    await expect.soft(target).toHaveScreenshot(name);
  } else {
    await expect(target).toHaveScreenshot(name);
  }
}

/**
 * Saves the page once two pictures in a row are equal, as `toHaveScreenshot` does. It compares PNG pictures and then
 * takes one more as lossless WebP, which takes three times as long.
 */
async function saveScreenshot(target: Page | Locator, path: string) {
  const options = { animations: "disabled", caret: "hide", scale: "css" } as const;
  let previous = await target.screenshot({ ...options, type: "png" });
  for (const delay of [0, 100, 250, 500, 1000, 1000, 1000]) {
    await new Promise((resolve) => setTimeout(resolve, delay));
    const current = await target.screenshot({ ...options, type: "png" });
    if (current.equals(previous)) {
      await mkdir(dirname(path), { recursive: true });
      await writeFile(path, await target.screenshot({ ...options, type: "webp", quality: 100 }));
      return;
    }
    previous = current;
  }
  throw new Error("The page does not come to rest: " + path);
}

// Callers prepare the light state; fail rather than silently masking an incorrect theme.
/** Opening a popover near the fold can scroll the page by a few pixels on small viewports; capture from the top. */
async function scrollToTop(page: Page) {
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
}

async function scrollToBottom(page: Page) {
  await expect
    .poll(() =>
      page.evaluate(() => {
        const bottom = document.documentElement.scrollHeight - window.innerHeight;
        window.scrollTo(0, bottom);
        return Math.abs(window.scrollY - bottom);
      }),
    )
    .toBeLessThan(1);
}

async function captureThemes(page: Page, testInfo: TestInfo, screen: string) {
  await expect(page.locator("html")).toHaveCSS("color-scheme", "light");
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
  await captureScreenshot(page, ["screens", screen, testInfo.project.name + ".webp"], true);
  await test.step("Switch theme", () => page.emulateMedia({ colorScheme: "dark" }));
  await expect(page.locator("html")).toHaveCSS("color-scheme", "dark");
  await captureScreenshot(page, ["screens", screen, testInfo.project.name.replace(/-light$/, "-dark") + ".webp"], true);
}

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

// Read related computed styles in a single browser round-trip and retry the full observation.
async function expectComputedStyles(locator: Locator, styles: Record<string, string>) {
  const properties = Object.keys(styles);
  await expect
    .poll(() =>
      locator.evaluateAll((elements, names) => {
        return elements.map((element) => {
          const computed = getComputedStyle(element);
          return Object.fromEntries(names.map((name) => [name, computed.getPropertyValue(name)]));
        });
      }, properties),
    )
    .toEqual([styles]);
}

async function expectMarkdownEditorFocus(page: Page, input: Locator) {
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

async function expectControl(control: Locator, leadingIcon = false) {
  await expect(control).toBeVisible();
  const coarsePointer = await control.evaluate(() => matchMedia("(pointer: coarse)").matches);
  await expectComputedStyles(control, {
    height: coarsePointer ? "44px" : "36px",
    "border-top-left-radius": "6px",
    "font-size": "14px",
    "padding-left": leadingIcon ? "36px" : "12px",
    "padding-right": "12px",
  });
}

/** An invalid expression must underline its error; a diagnostic without a position shows as loose text instead. */
async function expectDiagnosticsLocated(page: Page) {
  await expect(page.getByLabel("Expression diagnostics")).toHaveCount(0);
}

async function controlBounds(control: Locator) {
  return control.evaluate((element) => {
    const { x, y, width, height } = element.getBoundingClientRect();
    return { x, y, width, height };
  });
}

async function expectListControls(page: Page) {
  const controls = ["Filter", "Sort", "Columns"].map((name) => page.getByRole("button", { name, exact: true }));
  for (const control of controls) {
    await expectControl(control);
  }
  const bounds = await Promise.all(controls.map((control) => controlBounds(control)));
  expect(Math.max(...bounds.map((item) => item.y)) - Math.min(...bounds.map((item) => item.y))).toBeLessThanOrEqual(1);
  if (await page.evaluate(() => matchMedia("(width < 40rem)").matches)) {
    expect(
      Math.max(...bounds.map((item) => item.width)) - Math.min(...bounds.map((item) => item.width)),
    ).toBeLessThanOrEqual(1);
  }
}

async function expectFilterLayout(page: Page) {
  await expectListControls(page);
  await expectControl(page.getByRole("link", { name: "Create ticket" }));
  await expect(page.getByLabel("Search by title")).toBeHidden();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
}

// The first sign-in of each worker, which its other tests reuse.
let session: Cookie[] | undefined;

/** Signs in through OAuth, or reuses the session of an earlier test unless the test needs one of its own. */
async function signIn(page: Page, destination = "/overview", { ownSession = false } = {}) {
  await test.step("Authenticate workspace", async () => {
    const reused = ownSession ? undefined : session;
    if (reused) await page.context().addCookies(reused);
    await test.step("Navigate page", () => page.goto(destination));
    if (!reused) {
      // The protected destination starts real OAuth and preserves its return path.
      await expect(page).toHaveURL("http://127.0.0.1:4174/login");
      await page.getByLabel("Username").fill("preview");
      await page.getByLabel("Password").fill("preview");
      await page.getByRole("button", { name: "Sign in" }).click();
    }
    await expect(page).toHaveURL("http://127.0.0.1:4173" + destination);
    // The page ignores focus and keys until the connecting screen has left. The server sends that screen with the page.
    await page.waitForLoadState("domcontentloaded");
    await page.locator("[data-slot=status-screen]").waitFor({ state: "detached" });
    if (destination === "/overview") {
      await expect(page.getByRole("heading", { name: "Your workspace" })).toBeVisible();
      await expect(page.getByRole("link", { name: "Browse tickets" })).toBeVisible();
    }
    if (!ownSession) session ??= await page.context().cookies();
  });
}

test(
  "Home",
  { annotation: [{ type: "testcase", description: "WORKSPACE-TC-0062:80BZ7mj8" }] },
  async ({ page }, testInfo) => {
    await page.clock.setFixedTime(new Date("2026-12-01T00:00:00Z"));
    await test.step("Navigate page", () => page.goto("/"));
    await expect(page.getByRole("heading", { name: "Work, made clear.", exact: true })).toBeVisible();
    await captureThemes(page, testInfo, "home");
  },
);

test(
  "Account",
  { annotation: [{ type: "testcase", description: "WORKSPACE-TC-0062:80BZ7mj8" }] },
  async ({ page }, testInfo) => {
    await page.clock.setFixedTime(new Date("2026-12-01T00:00:00Z"));
    // This test signs out.
    await signIn(page, "/overview", { ownSession: true });
    if (isProtocolReference(testInfo)) {
      const session = await page.request.get("/api/auth/session");
      expect(await session.json()).toEqual({
        authenticated: true,
        user: { id: "preview-user", userId: "00000000-0000-4000-8000-000000000001", name: "Preview User" },
      });
      const cookies = await page.context().cookies();
      expect(cookies.some((cookie) => cookie.name === "taskmigo_session" && cookie.httpOnly)).toBe(true);
    }
    const menu = page.getByRole("button", { name: "Account menu" }).filter({ visible: true });
    await menu.click();
    await page.getByRole("button", { name: "My account", exact: true }).click();
    const account = page.getByRole("dialog", { name: "Account", exact: true });
    await expect(account.getByText("Signed in as Preview User")).toBeVisible();
    await expectControl(account.getByRole("combobox", { name: "Language" }));
    await expect(page.getByRole("button", { name: "My account", exact: true })).toHaveCount(0);
    await captureThemes(page, testInfo, "account");
    if (!isInteractionReference(testInfo)) return;
    await page.keyboard.press("Escape");
    await expect(account).toHaveCount(0);
    await menu.click();
    await page.getByRole("button", { name: "Sign out", exact: true }).click();
    await expect(page).toHaveURL("http://127.0.0.1:4173/");
    await expect(page.getByRole("heading", { name: "Work, made clear.", exact: true })).toBeVisible();
    const signedOut = await page.request.get("/api/auth/session");
    expect(await signedOut.json()).toEqual({ authenticated: false });
  },
);

test("Time zone selector", async ({ page }, testInfo) => {
  await page.clock.setFixedTime(new Date("2026-12-01T00:00:00Z"));
  await signIn(page);
  await page.getByRole("button", { name: "Account menu" }).filter({ visible: true }).click();
  await page.getByRole("button", { name: "My account", exact: true }).click();
  await page.getByRole("combobox", { name: "Time zone" }).click();
  await expect(page.getByRole("option")).toHaveCount(8);
  await captureThemes(page, testInfo, "account-time-zone");
  if (!isInteractionReference(testInfo)) return;
  await page.getByRole("combobox", { name: "Search by city, region or offset" }).fill("saigon");
  await expect(page.getByRole("option")).toHaveText(["Asia/Ho_Chi_Minh (UTC+07:00)"]);
  await page.keyboard.press("Enter");
  await expect(page.getByText("Time zone saved.")).toBeVisible();
  await expect(page.getByText("Dec 1, 2026, 07:00")).toBeVisible();
});

test.describe("on a device in Vietnam", () => {
  test.use({ timezoneId: "Asia/Ho_Chi_Minh" });

  test("Time zone suggestion", async ({ page, context }, testInfo) => {
    await context.setExtraHTTPHeaders({ "x-taskmigo-visual-scenario": "time-zone-unset:" + testInfo.testId });
    await signIn(page, "/work/tickets");
    const suggestion = page.getByRole("region", { name: "Time zone suggestion" });
    await expect(suggestion).toBeVisible();
    await expect(page.getByText("Dec 6, 2026").filter({ visible: true }).first()).toBeVisible();
    await captureThemes(page, testInfo, "time-zone-suggestion");
    await suggestion.getByRole("button", { name: "Use Asia/Ho_Chi_Minh" }).click();
    await expect(suggestion).toBeHidden();
  });
});

test("Mandatory password change", async ({ page }, testInfo) => {
  await page.goto("http://127.0.0.1:4174/change-password");
  await expect(page.getByRole("heading", { name: "Change password" })).toBeVisible();
  await expect(page.getByLabel("New password", { exact: true })).toBeVisible();
  await expect(page.getByLabel("Confirm new password")).toBeVisible();
  await captureThemes(page, testInfo, "change-password");
});

test("Login", async ({ page }, testInfo) => {
  await test.step("Navigate page", () => page.goto("/"));
  const signInLink = page.getByRole("link", { name: "Sign in", exact: true });
  const href = await signInLink.getAttribute("href");
  if (!href) throw new Error("Sign-in link is missing its destination");
  await signInLink.click();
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
  await captureScreenshot(page, ["screens", "login", `${testInfo.project.name}.webp`], true);

  await test.step("Switch theme", () => page.emulateMedia({ colorScheme: "dark" }));
  await captureScreenshot(page, ["screens", "login", `${testInfo.project.name.replace(/-light$/, "-dark")}.webp`]);

  // Probe the production endpoint once while a real OAuth transaction is active.
  if (!isProtocolReference(testInfo)) return;
  const cookiesBefore = await page.context().cookies();
  const prefetchHeaders: Record<string, string>[] = [{ purpose: "prefetch" }, { "sec-purpose": "prefetch;prerender" }];
  for (const headers of prefetchHeaders) {
    const response = await page.request.get(new URL(href, "http://127.0.0.1:4173").href, {
      headers,
      maxRedirects: 0,
    });
    expect(response.status()).toBe(204);
    expect(response.headers()["set-cookie"]).toBeUndefined();
    expect(response.headers()["cache-control"]).toBe("no-store");
    expect(await page.context().cookies()).toEqual(cookiesBefore);
  }
  await page.getByLabel("Username").fill("preview");
  await page.getByLabel("Password").fill("preview");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL("http://127.0.0.1:4173/overview");
});

test("Login error", async ({ page }, testInfo) => {
  await test.step("Navigate page", () => page.goto("/"));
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
  await captureScreenshot(page, ["screens", "login", `${testInfo.project.name}-error.webp`]);
});

test(
  "Workspace overview, settings, navigation and account menu",
  { annotation: [{ type: "testcase", description: "WORKSPACE-TC-0045:6zMVS8BI" }] },
  async ({ page }, testInfo) => {
    await signIn(page);
    await captureThemes(page, testInfo, "workspace");
    await test.step("Switch theme", () => page.emulateMedia({ colorScheme: "light" }));
    await page.getByRole("link", { name: "Open settings", exact: true }).click();
    await expect(page).toHaveURL("http://127.0.0.1:4173/settings");
    await expect(page.getByRole("heading", { name: "Settings", exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: "Ticket types" })).toHaveAttribute("href", "/work/ticket-types");
    await captureThemes(page, testInfo, "settings");

    // Reopen Overview in a fresh document using the already established session.
    await test.step("Switch theme", () => page.emulateMedia({ colorScheme: "light" }));
    await test.step("Navigate page", () => page.goto("/overview"));
    await expect(page.getByRole("heading", { name: "Your workspace" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Browse tickets" })).toBeVisible();
    if (testInfo.project.name === "mobile-light") {
      const navigation = page.getByRole("button", { name: "Open navigation" });
      const drawer = page.getByRole("dialog");
      await navigation.click();
      await expect(drawer).toBeVisible();
      await captureScreenshot(page, ["screens", "workspace", "mobile-light-navigation.webp"], true);
      await page.keyboard.press("Escape");
      await expect(drawer).toBeHidden();
      await expect(navigation).toBeFocused();
    }
    await page.getByRole("button", { name: "Account menu" }).filter({ visible: true }).click();
    await expect(page.getByRole("button", { name: "My account", exact: true })).toBeVisible();
    await captureScreenshot(page, ["screens", "workspace", testInfo.project.name + "-account-menu.webp"], true);
  },
);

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
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await expectFilterLayout(page);
    const bug = typeBadge(page, "Bug");
    await expectAppearance(bug, "Bug", bugColor, "BUG");
    await expectAppearance(typeBadge(page, "Requirement"), "Requirement", "oklch(0.623 0.214 259.815)", "FILE_TEXT");
    await expectAppearance(typeBadge(page, "Task"), "Task", "oklch(0.55 0 0)", "TICKET");
    const lightColor = await bug.evaluate((element) => getComputedStyle(element).color);
    await captureThemes(page, testInfo, "work-items");
    await expect.poll(() => bug.evaluate((element) => getComputedStyle(element).color)).not.toBe(lightColor);
    await expectFilterLayout(page);
    await test.step("Switch theme", () => page.emulateMedia({ colorScheme: "light" }));
    const filter = page.getByRole("button", { name: /^Filter(?: \(\d+\))?$/ });
    const search = page.getByLabel("Search by title");
    const apply = page.getByRole("button", { name: "Apply filters" });
    await filter.click();
    await captureThemes(page, testInfo, "ticket-filter-basic");
    await page.emulateMedia({ colorScheme: "light" });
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
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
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
    await test.step("Switch theme", () => page.emulateMedia({ colorScheme: "light" }));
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
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await test.step("Switch theme", () => page.emulateMedia({ colorScheme: "light" }));
  await captureThemes(page, testInfo, "ticket-query-analysis");

  await editor.fill('object.estimate >= "five"');
  await expect(page.getByRole("status", { name: "Invalid expression" })).toBeVisible();
  await expect(editor.locator(".cm-lintRange-error")).toHaveText('"five"');
  await expect(apply).toBeDisabled();
  await editor.blur();
  await expect(popup).toBeHidden();
  await page.mouse.move(0, 0);
  await test.step("Switch theme", () => page.emulateMedia({ colorScheme: "light" }));
  await expect(popup).toBeHidden();
  await expectDiagnosticsLocated(page);
  await captureThemes(page, testInfo, "ticket-query-invalid");
  if (!isInteractionReference(testInfo)) return;
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(page.getByText("Showing 1–8 of 8 tickets")).toBeVisible();
});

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
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await expect(submit).toBeDisabled();
  await type.focus();
  await page.keyboard.press("Enter");
  const option = page.getByRole("option", { name: "Bug", exact: true });
  await expectAppearance(option.locator("[data-ticket-type-badge]"), "Bug", bugColor, "BUG");
  await captureThemes(page, testInfo, "ticket-type-selection");
  await test.step("Switch theme", () => page.emulateMedia({ colorScheme: "light" }));
  await option.click();
  await expect(submit).toBeEnabled();
  await expectAppearance(type.locator("[data-ticket-type-badge]"), "Bug", bugColor, "BUG");
  await expectTicketWorkspaceLayout(page);
  await page.emulateMedia({ colorScheme: "dark" });
  await expectTicketWorkspaceLayout(page);
  await page.emulateMedia({ colorScheme: "light" });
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
  await page.emulateMedia({ colorScheme: "light" });
  await expect(markdownInput).toHaveValue("## Issue");
  await page.getByRole("button", { name: "Visual", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Issue", exact: true })).toBeVisible();
  expect(Math.abs((await controlBounds(visualInput)).height - shortVisualHeight)).toBeLessThanOrEqual(1);
  await page.evaluate(() => window.scrollTo(0, 0));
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
  await page.emulateMedia({ colorScheme: "light" });
  await expectMarkdownEditorFocus(page, editor);
  await captureThemes(page, testInfo, "markdown-slash-menu");
  await expectMarkdownEditorFocus(page, editor);
  await page.emulateMedia({ colorScheme: "light" });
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

async function expectTicketWorkspaceLayout(page: Page, shortDescription = false) {
  const workspace = page.getByRole("region", { name: "Ticket workspace" });
  const properties = workspace.getByRole("region", { name: "Ticket properties" });
  const description = workspace.getByRole("region", { name: "Ticket description" });
  await expect(properties).toBeVisible();
  await expect(description).toBeVisible();
  const cardColor = await properties.evaluate((element) => getComputedStyle(element).backgroundColor);
  const pageColor = await page.locator("body").evaluate((element) => getComputedStyle(element).backgroundColor);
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
  const [layout, left, right] = await Promise.all([
    controlBounds(workspace),
    controlBounds(description),
    controlBounds(properties),
  ]);
  const available = await page.locator('[data-slot="content-card"]').evaluate((element) => {
    const style = getComputedStyle(element);
    return element.clientWidth - Number.parseFloat(style.paddingLeft) - Number.parseFloat(style.paddingRight);
  });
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
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
}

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
  await page.emulateMedia({ colorScheme: "light" });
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
  await page.context().setExtraHTTPHeaders({ "x-taskmigo-visual-scenario": "ticket-edit:" + testInfo.testId });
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
  await page.context().setExtraHTTPHeaders({ "x-taskmigo-visual-scenario": "ticket-edit:" + testInfo.testId });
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
  await page.context().setExtraHTTPHeaders({ "x-taskmigo-visual-scenario": "ticket-edit:" + testInfo.testId });
  await signIn(page, "/work/tickets/00000000-0000-4000-8000-000000000300");
  await expect(page.getByRole("heading", { name: "Login error message is difficult to understand" })).toBeVisible();
  await expectAppearance(typeBadge(page, "Bug"), "Bug", bugColor, "BUG");
  const readOnlyDescription = page.getByRole("region", { name: "Ticket description" });
  await expect(readOnlyDescription.locator('[contenteditable="true"], [role="textbox"]')).toHaveCount(0);
  await expectTicketWorkspaceLayout(page, true);
  await captureThemes(page, testInfo, "ticket-detail");
  await expectTicketWorkspaceLayout(page, true);
  await test.step("Switch theme", () => page.emulateMedia({ colorScheme: "light" }));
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

  await page.emulateMedia({ colorScheme: "light" });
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
    await page.evaluate(() => window.scrollTo(0, 0));
  }
  await page.emulateMedia({ colorScheme: "light" });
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
  await page.emulateMedia({ colorScheme: "light" });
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
  await page.emulateMedia({ colorScheme: "light" });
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

async function exerciseAdministrationList(page: Page) {
  await expectListControls(page);
  const compact = await page.evaluate(() => matchMedia("(width < 48rem)").matches);
  const key = page.getByRole("columnheader", { name: "Key", exact: true });
  await expect(key).toHaveCount(compact ? 0 : 1);
  await expect(page.getByRole("columnheader", { name: "Fields" })).toHaveCount(0);
  expect(await page.getByRole("table").evaluate((table) => table.scrollWidth <= table.parentElement!.clientWidth)).toBe(
    true,
  );
  if (!compact) {
    const widths = await page
      .getByRole("columnheader")
      .evaluateAll((headers) => headers.map((header) => header.getBoundingClientRect().width));
    const total = widths.reduce((sum, width) => sum + width, 0);
    // Leave room for each metadata column even with short values on a wide screen.
    for (const width of widths.slice(1)) {
      expect(width / total).toBeGreaterThanOrEqual(0.14);
    }
  }
  const columns = page.getByRole("button", { name: "Columns", exact: true });
  await columns.click();
  await expect(page.getByRole("checkbox", { name: /Name/ })).toBeDisabled();
  await page.getByRole("checkbox", { name: "Key", exact: true }).click();
  await expect(key).toHaveCount(compact ? 1 : 0);
  await page.getByRole("button", { name: "Reset", exact: true }).click();
  await expect(key).toHaveCount(compact ? 0 : 1);
  await page.keyboard.press("Escape");
  await expect(columns).toBeFocused();
  const filter = page.getByRole("button", { name: "Filter", exact: true });
  await filter.focus();
  await page.keyboard.press("Enter");
  await page.getByRole("textbox", { name: "Name", exact: true }).fill("no-matching-entry");
  await page.getByRole("button", { name: "Apply filters" }).click();
  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(page.getByRole("table")).toBeVisible();
  await page.getByRole("button", { name: "Sort", exact: true }).click();
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
}

test("Ticket Type management previews appearance", async ({ page }, testInfo) => {
  await signIn(page, "/work/ticket-types");
  await expectAppearance(typeBadge(page, "Bug"), "Bug", bugColor, "BUG");
  await captureThemes(page, testInfo, "ticket-types");
  await exerciseAdministrationList(page);
  await test.step("Switch theme", () => page.emulateMedia({ colorScheme: "light" }));
  await page.getByRole("link", { name: "Bug", exact: true }).filter({ visible: true }).click();
  await expect(page.getByRole("heading", { name: "Appearance", exact: true })).toBeVisible();
  const picker = page.getByRole("button", { name: "Color", exact: true });
  const popup = page.getByRole("dialog", { name: "Choose color" });
  const icon = page.getByLabel("Icon", { exact: true });
  const save = page.getByRole("button", { name: "Save appearance" });
  await Promise.all([
    expect(picker).toHaveAttribute("data-color-value", bugColor),
    expect(icon.locator('[data-slot="select-value"]')).toHaveText("Bug"),
    expect(page.getByRole("tab", { name: "Templates", exact: true })).toBeVisible(),
    expect(page.getByRole("button", { name: "Reset appearance" })).toBeEnabled(),
  ]);
  await expectAppearance(typeBadge(page, "Bug"), "Bug", bugColor, "BUG");
  await captureThemes(page, testInfo, "ticket-type-appearance");
  await test.step("Switch theme", () => page.emulateMedia({ colorScheme: "light" }));
  await picker.focus();
  await page.keyboard.press("Enter");
  await expect(popup).toBeVisible();
  // The picker's behavior is tested with the component. Wait here only for what the image shows.
  await Promise.all([
    expect(popup.getByLabel("HEX", { exact: true })).toHaveValue("#FB2C36"),
    expect(popup.locator("[data-color-area]")).toBeVisible(),
    ...["light", "dark"].map((theme) =>
      expectAppearance(
        popup.locator(`[data-color-preview="${theme}"] [data-ticket-type-badge]`),
        "Bug",
        bugColor,
        "BUG",
      ),
    ),
  ]);
  await captureThemes(page, testInfo, "ticket-type-color-picker");
});

test("Ticket Type creation and retirement confirmation", async ({ page, context }, testInfo) => {
  await context.setExtraHTTPHeaders({ "x-taskmigo-visual-scenario": "ticket-type-management:" + testInfo.testId });
  await signIn(page, "/work/ticket-types");
  const create = page.getByRole("button", { name: "Create ticket type" });
  await create.click();
  await page.getByLabel("Key", { exact: true }).fill("cancelled");
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(page.getByText("cancelled", { exact: true })).toHaveCount(0);
  await create.click();
  await page.getByLabel("Key", { exact: true }).fill("bug");
  await page.getByLabel("Name", { exact: true }).fill("Incident");
  await create.click();
  await expect(page.getByText("Unable to create ticket type")).toBeVisible();
  await expect(page.getByLabel("Key", { exact: true })).toHaveValue("bug");
  await page.getByLabel("Key", { exact: true }).fill("incident");
  await page.getByRole("button", { name: "Add field" }).click();
  await page.getByRole("checkbox", { name: /Description/ }).click();
  await page.getByRole("checkbox", { name: /Priority/ }).click();
  await page.getByRole("button", { name: "Add 2 fields" }).click();
  await expect(page.getByRole("button", { name: "Edit Priority" })).toBeVisible();
  // Adding a field may scroll the page; capture from the top for a stable frame.
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  await captureThemes(page, testInfo, "ticket-type-create");
  await page.emulateMedia({ colorScheme: "light" });
  await create.click();
  await expect(page).toHaveURL(/\/work\/ticket-types\/[^/]+$/);
  const key = page.getByLabel("Key", { exact: true });
  const name = page.getByLabel("Name", { exact: true });
  const save = page.getByRole("button", { name: "Save changes", exact: true });
  await expect(key).toHaveValue("incident");
  await expect(key).toHaveAttribute("readonly", "");
  await expect(name).toHaveValue("Incident");
  await expect(save).toBeDisabled();
  await name.fill("fixture-access-denied");
  await save.click();
  await expect(page.getByText("Unable to save ticket type")).toBeVisible();
  await expect(name).toHaveValue("fixture-access-denied");
  await name.fill("Incident response");
  await save.click();
  await expect(page.getByText("Ticket type saved.")).toBeVisible();
  await expectAppearance(typeBadge(page, "Incident response"), "Incident response", "oklch(0.55 0 0)", "TICKET");
  await page.getByLabel("Status", { exact: true }).click();
  await page.getByRole("option", { name: "Retired", exact: true }).click();

  if (testInfo.project.name === "mobile-light") {
    // Clicking the option scrolls the page or not, depending on how far the list has opened; capture at one position.
    await page.evaluate(() => window.scrollTo(0, 65));
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(65);
  }

  await save.click();
  await expect(page.getByRole("button", { name: "Confirm retirement" })).toBeVisible();
  await captureThemes(page, testInfo, "ticket-type-retire-confirmation");
});

test("Ticket Field registration, translation and archiving", async ({ page, context }, testInfo) => {
  await context.setExtraHTTPHeaders({ "x-taskmigo-visual-scenario": "ticket-field-management:" + testInfo.testId });
  await signIn(page, "/work/ticket-fields");
  await expect(page.getByRole("link", { name: "Legacy reference" }).filter({ visible: true })).toBeVisible();
  await captureThemes(page, testInfo, "ticket-fields");
  await exerciseAdministrationList(page);
  await page.emulateMedia({ colorScheme: "light" });
  const create = page.getByRole("button", { name: "Create ticket field", exact: true });
  await create.click();
  await expect(create).toBeDisabled();
  await page.getByLabel("Key", { exact: true }).fill("cancelled");
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(page.getByText("cancelled", { exact: true })).toHaveCount(0);
  await create.click();
  const label = page.getByLabel(/^Field label/);
  await page.getByLabel("Key", { exact: true }).fill("description");
  await label.fill("Estimated hours");
  await page.getByLabel("Data type", { exact: true }).click();
  await expect(page.getByRole("option")).toHaveCount(7);
  await page.getByRole("option", { name: "NUMBER", exact: true }).click();
  await create.click();
  await expect(page.getByText("Unable to create ticket field")).toBeVisible();
  await expect(label).toHaveValue("Estimated hours");
  await page.getByLabel("Key", { exact: true }).fill("estimatedHours");
  await captureThemes(page, testInfo, "ticket-field-create");
  await page.emulateMedia({ colorScheme: "light" });
  await create.click();
  await expect(page).toHaveURL(/\/work\/ticket-fields\/[^/]+$/);
  const key = page.getByLabel("Key", { exact: true });
  const save = page.getByRole("button", { name: "Save changes" });
  await expect(page.getByRole("heading", { name: "Estimated hours", level: 1 })).toBeVisible();
  await expect(key).toHaveValue("estimatedHours");
  await expect(key).toHaveAttribute("readonly", "");
  await expect(page.getByLabel("Data type", { exact: true })).toHaveAttribute("readonly", "");
  await expect(save).toBeDisabled();

  const manage = page.getByRole("button", { name: "Manage translations" });
  await manage.click();
  const editor = page.getByRole("dialog", { name: "Translations" });
  await editor.getByLabel("Estimated hours").fill("Số giờ ước tính");
  await expect(editor.getByText("1/1 translated").filter({ visible: true }).first()).toBeVisible();
  await captureThemes(page, testInfo, "ticket-field-translations");
  await page.emulateMedia({ colorScheme: "light" });
  await editor.getByRole("button", { name: "Done" }).click();
  await expect(manage).toBeFocused();
  await expect(page.getByText("1 of 2 languages started")).toBeVisible();
  await save.click();
  await expect(page.getByText("Ticket field saved.")).toBeVisible();
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await scrollToTop(page);
  await captureThemes(page, testInfo, "ticket-field-detail");
  await page.emulateMedia({ colorScheme: "light" });
  await label.fill("fixture-access-denied");
  await save.click();
  await expect(page.getByText("Unable to save ticket field")).toBeVisible();
  await expect(label).toHaveValue("fixture-access-denied");
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(label).toHaveValue("Estimated hours");
  await label.fill("Effort");
  await save.click();
  await expect(page.getByRole("heading", { name: "Effort", level: 1 })).toBeVisible();
  await page.getByRole("button", { name: "Archive ticket field" }).click();
  await captureThemes(page, testInfo, "ticket-field-archive-confirmation");
  await page.emulateMedia({ colorScheme: "light" });
  await page.getByRole("alertdialog").getByRole("button", { name: "Archive field" }).click();
  await expect(page.getByText("Archived", { exact: true })).toBeVisible();
  await scrollToTop(page);
  await captureThemes(page, testInfo, "ticket-field-archived");
});

test("Ticket Template versions, builder, translations and activation", async ({ page, context }, testInfo) => {
  await context.setExtraHTTPHeaders({ "x-taskmigo-visual-scenario": "ticket-type-management:" + testInfo.testId });
  await signIn(page, "/work/ticket-types/00000000-0000-4000-8000-000000000100");
  await page.getByRole("tab", { name: "Templates" }).click();
  const version = page.getByRole("button", { name: "View version 1" });
  await version.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByText(/^Superseded Dec 18, 2026/)).toBeVisible();
  await page.getByRole("button", { name: "View version 2" }).click();
  await expect(page.getByRole("heading", { name: "Components", exact: true })).toBeVisible();
  await captureThemes(page, testInfo, "ticket-template-detail");
  await page.emulateMedia({ colorScheme: "light" });
  const create = page.getByRole("button", { name: "Create new version" });
  await create.focus();
  await page.keyboard.press("Enter");
  const review = page.getByRole("button", { name: "Review changes" });
  await expect(review).toBeDisabled();
  const compact = await page.evaluate(() => !matchMedia("(min-width: 1024px)").matches);

  // Selecting several fields survives a search that hides them.
  await page.getByRole("button", { name: "Add field" }).click();
  const picker = page.getByRole("dialog", { name: "Add fields" });
  await picker.getByLabel("Search by name or key").fill("ver");
  await picker.getByRole("checkbox", { name: /Verified/ }).click();
  await picker.getByLabel("Search by name or key").fill("");
  await expect(picker.getByRole("checkbox", { name: /Legacy/ })).toHaveCount(0);
  await captureThemes(page, testInfo, "ticket-template-add-fields");
  await page.emulateMedia({ colorScheme: "light" });
  await picker.getByRole("button", { name: "Add 1 field" }).click();
  await expect(picker).toBeHidden();
  await expect(page.getByRole("button", { name: "Edit Verified" })).toBeVisible();
  // The page stays visible behind the next sheets, so its position must not depend on when a click scrolls it.
  await scrollToBottom(page);

  // Published option keys are locked, and a key published earlier can only return as the same option.
  await page.getByRole("button", { name: "Edit Priority" }).click();
  await expect(page.getByLabel("Key of option 1", { exact: true })).toHaveAttribute("readonly", "");
  await page.getByRole("button", { name: "Add option" }).click();
  await page.getByLabel("Key of option 4", { exact: true }).fill("critical");
  await page.getByRole("button", { name: "Reuse option" }).click();
  await expect(page.getByLabel("English label of option 4")).toHaveValue("Critical");
  await expect(page.getByLabel("Key of option 4", { exact: true })).toHaveAttribute("readonly", "");

  await page.getByRole("button", { name: "Manage translations" }).click();
  const editor = page.getByRole("dialog", { name: "Translations" });
  await editor.getByLabel("Priority").fill("Mức độ ưu tiên");
  await expect(editor.getByText("5/5 translated").filter({ visible: true }).first()).toBeVisible();
  if (compact) {
    const language = editor.getByRole("button", { name: /^Select language/ });
    if (await language.isVisible()) {
      await language.click();
      await captureThemes(page, testInfo, "ticket-template-languages");
      await page.emulateMedia({ colorScheme: "light" });
      await page.getByRole("button", { name: /^日本語/ }).click();
    } else {
      await editor.getByRole("button", { name: /^日本語/ }).click();
    }
  } else {
    await editor.getByRole("button", { name: /^日本語/ }).click();
  }
  await expect(editor.getByText("Using English fallback")).toBeVisible();
  await expect(editor.getByLabel(/^critical/)).toHaveAttribute("placeholder", "Critical");
  await captureThemes(page, testInfo, "ticket-template-translations");
  await page.emulateMedia({ colorScheme: "light" });
  await editor.getByRole("button", { name: "Done" }).click();
  await expectControl(page.getByLabel(/^Field label/));
  if (compact) {
    await captureThemes(page, testInfo, "ticket-template-field-properties");
    await page.emulateMedia({ colorScheme: "light" });
    await page.getByRole("button", { name: "Done", exact: true }).click();
  }
  await page.getByRole("button", { name: "Edit Effort" }).click();
  await page.getByLabel("Minimum", { exact: true }).fill("90");
  await expect(page.getByText("Minimum cannot exceed maximum.").first()).toBeVisible();
  await page.getByLabel("Minimum", { exact: true }).fill("1");
  if (compact) {
    await page.getByRole("button", { name: "Done", exact: true }).click();
  } else {
    await page.getByRole("button", { name: "Edit Priority" }).click();
  }
  await expect(page.getByText("1 added · 2 modified · 0 removed")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await scrollToTop(page);
  await captureThemes(page, testInfo, "ticket-template-builder");
  await page.emulateMedia({ colorScheme: "light" });
  await review.focus();
  await page.keyboard.press("Enter");
  const confirmation = page.getByRole("dialog", { name: "Review changes" });
  await expect(confirmation).toContainText("Priority (English fallback)");
  await expect(confirmation).toContainText("Mức độ ưu tiên");
  await expect(confirmation.getByRole("button", { name: "Activate version 3" })).toBeVisible();
  await captureThemes(page, testInfo, "ticket-template-confirmation");
  if (!isInteractionReference(testInfo)) return;
  await page.getByRole("button", { name: "Keep editing" }).click();
  await expect(page.getByText("1 added · 2 modified · 0 removed")).toBeVisible();
  await review.click();
  await confirmation.getByRole("button", { name: "Activate version 3" }).click();
  await expect(page.getByText("Template activated.")).toBeVisible();
  await expect(page.getByRole("button", { name: "View version 3" })).toHaveAttribute("aria-pressed", "true");
});

test("Single and Multiple ENUM values on a Ticket", async ({ page, context }, testInfo) => {
  await context.setExtraHTTPHeaders({ "x-taskmigo-visual-scenario": "ticket-enum:" + testInfo.testId });
  await signIn(page, "/work/tickets/00000000-0000-4000-8000-000000000300");
  await expect(page.getByText("Web application", { exact: true })).toBeVisible();
  await captureThemes(page, testInfo, "ticket-enum-detail");
  await page.emulateMedia({ colorScheme: "light" });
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

test("Date-times of a Ticket in the account's time zone", async ({ page, context }, testInfo) => {
  await context.setExtraHTTPHeaders({ "x-taskmigo-visual-scenario": "ticket-date-time:" + testInfo.testId });
  await signIn(page, "/work/tickets/00000000-0000-4000-8000-000000000300");
  await expect(page.getByText("Nov 1, 2026, 01:30 (UTC-05:00)")).toBeVisible();
  await page.getByRole("button", { name: "Edit ticket" }).click();

  // The first of these times comes twice and the second never comes, because New York changes its clocks.
  const cutover = page.getByRole("group", { name: "Cutover", exact: true });
  await expect(cutover.getByRole("button", { name: "UTC-05:00" })).toHaveAttribute("aria-pressed", "true");
  await page.getByLabel("Maintenance starts, date").fill("2026-03-08");
  await expect(page.getByRole("alert").filter({ hasText: "02:00" })).toBeVisible();
  for (const control of await cutover.locator("input").all()) await expectControl(control);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await scrollToTop(page);
  await captureThemes(page, testInfo, "ticket-date-time-edit");
});

test("Date-times of a Ticket without the account's time zone", async ({ page, context }, testInfo) => {
  await context.setExtraHTTPHeaders({ "x-taskmigo-visual-scenario": "ticket-date-time-locked:" + testInfo.testId });
  await signIn(page, "/work/tickets/00000000-0000-4000-8000-000000000300");
  // The notice moves the page down, so it has to be there before the click leaves the pointer somewhere.
  await expect(page.getByText("Your time zone could not be loaded")).toBeVisible();
  await page.getByRole("button", { name: "Edit ticket" }).click();
  await expect(page.getByLabel("Title", { exact: true })).toBeEnabled();
  await expect(page.getByLabel("Cutover, date")).toHaveCount(0);
  await scrollToTop(page);
  await captureThemes(page, testInfo, "ticket-date-time-locked");
});

test("Date-time limits of a Ticket Template", async ({ page, context }, testInfo) => {
  await context.setExtraHTTPHeaders({ "x-taskmigo-visual-scenario": "ticket-date-time-limits:" + testInfo.testId });
  await signIn(page, "/work/ticket-types/00000000-0000-4000-8000-000000000100");
  await page.getByRole("tab", { name: "Templates" }).click();
  await page.getByRole("button", { name: "Create new version" }).click();
  await page.getByRole("button", { name: "Edit Cutover" }).click();
  await expect(page.getByLabel("Minimum, date")).toHaveValue("2026-10-25");
  await expect(page.getByLabel("Maximum, time")).toHaveValue("23:59:59");
  await captureThemes(page, testInfo, "ticket-template-date-time-limits");
});

test("People list, filter, empty state and deletion confirmation", async ({ page }, testInfo) => {
  await signIn(page, "/team/people");
  await expect(page.getByRole("heading", { name: "People", exact: true })).toBeVisible();
  await expect(page.getByText("Showing 1–7 of 7 people")).toBeVisible();
  // The API never lists the signed-in User, and retained People cannot be selected.
  await expect(page.getByText("preview", { exact: true })).toHaveCount(0);
  await expect(page.getByRole("checkbox", { name: "Select Dennis Ritchie" })).toBeDisabled();
  await expect(page.getByRole("checkbox", { name: "Select Ada Lovelace" })).toBeEnabled();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await captureThemes(page, testInfo, "people");
  await test.step("Switch theme", () => page.emulateMedia({ colorScheme: "light" }));

  await page.getByRole("button", { name: "Filter", exact: true }).click();
  await expect(page.getByLabel("Username")).toBeVisible();
  await captureThemes(page, testInfo, "people-filter");
  await test.step("Switch theme", () => page.emulateMedia({ colorScheme: "light" }));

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
  if (!isInteractionReference(testInfo)) return;
  await test.step("Switch theme", () => page.emulateMedia({ colorScheme: "light" }));

  await page.getByRole("alertdialog").getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.getByText("2 deleted, 0 failed.")).toBeVisible();
  await page.getByRole("button", { name: "Close" }).click();
  await expect(
    page.locator("tr:visible, li:visible").filter({ hasText: "Ada Lovelace" }).getByText("RETAINED"),
  ).toBeVisible();
  await expect(page.getByRole("checkbox", { name: "Select Ada Lovelace" })).toBeDisabled();
});

test(
  "People selection, sort, columns and expression filter",
  { annotation: [{ type: "testcase", description: "PEOPLE-TC-0056:qpRwA6fm" }] },
  async ({ page }, testInfo) => {
    await signIn(page, "/team/people");
    await expect(page.getByText("Showing 1–7 of 7 people")).toBeVisible();

    await page.getByRole("checkbox", { name: "Select Ada Lovelace" }).check();
    await page.getByRole("checkbox", { name: "Select Alan Turing" }).check();
    await expect(page.getByText("2 selected")).toBeVisible();
    await captureThemes(page, testInfo, "people-selection");
    await test.step("Switch theme", () => page.emulateMedia({ colorScheme: "light" }));
    await page.getByRole("checkbox", { name: "Select Ada Lovelace" }).uncheck();
    await page.getByRole("checkbox", { name: "Select Alan Turing" }).uncheck();

    await page.getByRole("button", { name: "Sort", exact: true }).click();
    await page.getByRole("button", { name: "Add sort" }).click();
    await page.getByRole("combobox", { name: "Sort field 1" }).click();
    await page.getByRole("option", { name: "Username", exact: true }).click();
    await page.getByRole("button", { name: "Sort direction 1: Ascending" }).click();
    await expect(page.getByRole("button", { name: "Sort direction 1: Descending" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Apply sorting" })).toBeEnabled();
    await scrollToTop(page);
    await captureThemes(page, testInfo, "people-sort");
    await test.step("Switch theme", () => page.emulateMedia({ colorScheme: "light" }));
    await page.getByRole("button", { name: "Cancel", exact: true }).click();

    await page.getByRole("button", { name: "Columns", exact: true }).click();
    await page.getByRole("checkbox", { name: "Email", exact: true }).check();
    await expect(page.getByRole("checkbox", { name: "Email", exact: true })).toBeChecked();
    await scrollToTop(page);
    await captureThemes(page, testInfo, "people-columns");
    await test.step("Switch theme", () => page.emulateMedia({ colorScheme: "light" }));
    await page.keyboard.press("Escape");

    await page.getByRole("button", { name: "Filter", exact: true }).click();
    await page.getByRole("tab", { name: "Expression", exact: true }).click();
    const editor = page.getByLabel("Filter expression", { exact: true });
    const apply = page.getByRole("button", { name: "Apply filters" });
    const popup = page.getByRole("listbox");
    await editor.fill('object.status == "ACTIVE" &&\nobject.user');
    await expect(page.getByRole("option", { name: /object\.username\s*STRING/ })).toBeVisible();
    await expect(apply).toBeDisabled();
    await expectDiagnosticsLocated(page);
    await captureThemes(page, testInfo, "people-query-completion");
    await test.step("Switch theme", () => page.emulateMedia({ colorScheme: "light" }));
    await editor.press("Escape");
    await expect(popup).toBeHidden();

    await editor.fill('object.status == "ACTIVE" && contains(object.username, "a")');
    await expect(page.getByRole("status", { name: "Valid expression" })).toBeVisible();
    await editor.blur();
    await expect(popup).toBeHidden();
    await page.mouse.move(0, 0);
    const tree = page.getByRole("region", { name: "Logical tree" });
    await expect(tree.getByText("AND", { exact: true })).toBeVisible();
    await expect(apply).toBeEnabled();
    await captureThemes(page, testInfo, "people-query-analysis");
    await test.step("Switch theme", () => page.emulateMedia({ colorScheme: "light" }));

    await editor.fill("object.status == 5");
    await expect(page.getByRole("status", { name: "Invalid expression" })).toBeVisible();
    await expect(editor.locator(".cm-lintRange-error")).toHaveText("5");
    await expect(apply).toBeDisabled();
    await editor.blur();
    await expect(popup).toBeHidden();
    await page.mouse.move(0, 0);
    await expectDiagnosticsLocated(page);
    await captureThemes(page, testInfo, "people-query-invalid");
    if (!isInteractionReference(testInfo)) return;
    await test.step("Switch theme", () => page.emulateMedia({ colorScheme: "light" }));
    await page.getByRole("button", { name: "Cancel", exact: true }).click();
    await expect(page.getByText("Showing 1–7 of 7 people")).toBeVisible();
  },
);

test("People details with Effective Statements and an unavailable person", async ({ page }, testInfo) => {
  await signIn(page, "/team/people");
  await expect(page.getByText("Showing 1–7 of 7 people")).toBeVisible();
  await page.getByRole("link", { name: "Ada Lovelace" }).click();
  await expect(page).toHaveURL("http://127.0.0.1:4173/team/people/00000000-0000-4000-8000-000000000601");
  await expect(page.getByRole("heading", { name: "Ada Lovelace", level: 1 })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await expect(page.getByRole("button", { name: "Effective Statements", expanded: false })).toBeVisible();
  await expect(page.getByRole("button", { name: "Set password" })).toBeVisible();
  await expect(page.getByText(everyone).locator("visible=true")).toBeVisible();
  await captureThemes(page, testInfo, "person-details");
  await page.emulateMedia({ colorScheme: "light" });
  await page.getByRole("button", { name: "Set password" }).click();
  await expect(page.getByRole("dialog", { name: "Set password" })).toBeVisible();
  await expect(page.getByRole("checkbox", { name: "Temporary password" })).toBeChecked();
  await captureThemes(page, testInfo, "person-set-password");
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await test.step("Switch theme", () => page.emulateMedia({ colorScheme: "light" }));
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
  await test.step("Switch theme", () => page.emulateMedia({ colorScheme: "light" }));

  await page.goto("/team/people/00000000-0000-4000-8000-000000000999");
  await expect(page.getByText("This person is not available")).toBeVisible();
  await captureScreenshot(page, ["screens", "person-details", testInfo.project.name + "-unavailable.webp"], true);
});

test("Statement playground", async ({ page }, testInfo) => {
  // This scope has custom Fields and two versions of the Bug Template.
  await page
    .context()
    .setExtraHTTPHeaders({ "x-taskmigo-visual-scenario": "ticket-type-management:" + testInfo.testId });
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
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.mouse.move(0, 0);
  await scrollToTop(page);
  await captureThemes(page, testInfo, "statement-playground");
  await test.step("Switch theme", () => page.emulateMedia({ colorScheme: "light" }));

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
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await captureThemes(page, testInfo, "acl-log");
  await test.step("Switch theme", () => page.emulateMedia({ colorScheme: "light" }));

  const id = "019b4f0a-7c31-7a52-8e1d-000000000001";
  await page.getByRole("link", { name: id }).locator("visible=true").click();
  await expect(page.getByRole("heading", { name: id, level: 1 })).toBeVisible();
  await expect(page.getByText("Decides the result", { exact: true }).locator("visible=true")).toHaveCount(2);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.mouse.move(0, 0);
  await scrollToTop(page);
  await captureThemes(page, testInfo, "acl-log-detail");
  await test.step("Switch theme", () => page.emulateMedia({ colorScheme: "light" }));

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

const everyone = "Everyone belongs to this group, which gives the Basic User role.";

test("Edit person", async ({ page }, testInfo) => {
  await page.context().setExtraHTTPHeaders(scenarioHeaders(testInfo));
  await signIn(page, "/team/people/00000000-0000-4000-8000-000000000601/edit");
  await expect(page.getByRole("heading", { name: "Edit Ada Lovelace", level: 1 })).toBeVisible();
  await expect(page.getByLabel("First name")).toHaveValue("Ada");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await expect(page.getByText(everyone).locator("visible=true")).toBeVisible();
  await expect(page.getByRole("button", { name: "Remove Global" })).toHaveCount(0);
  await captureThemes(page, testInfo, "person-edit");
  await test.step("Switch theme", () => page.emulateMedia({ colorScheme: "light" }));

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
  // Customer support is also inherited through Engineering, so it survives.
  await expect(visible(`li[data-state="lost"]`)).toHaveCount(0);
  await captureScreenshot(accessCard, ["screens", "person-edit-removals", testInfo.project.name + ".webp"], true);
  await page.getByRole("button", { name: "Remove Engineering" }).click();
  await page.getByRole("button", { name: "Remove Developer" }).click();
  await expect(visible(`li[data-state="lost"]`)).toHaveCount(3);
  await captureScreenshot(accessCard, ["screens", "person-edit-inherited-lost", testInfo.project.name + ".webp"], true);

  // Saving lists every change in a dialog so the person confirms them before anything is written.
  await hideHeaders.evaluate((element) => (element as Element).remove());
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.getByLabel("Last name").fill("King");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByRole("dialog").getByText("Confirm changes")).toBeVisible();
  await captureScreenshot(page, ["screens", "person-edit-confirm", testInfo.project.name + ".webp"], true);

  // Confirming saves through the API and returns to the details page in view mode with the new values.
  await page.getByRole("button", { name: "Confirm and save" }).click();
  await expect(page).toHaveURL("http://127.0.0.1:4173/team/people/00000000-0000-4000-8000-000000000601");
  await expect(page.getByRole("heading", { name: "Ada King", level: 1 })).toBeVisible();
  await expect(page.getByRole("link", { name: "Edit" })).toBeVisible();
});

test("Crowded person details and edit", async ({ page }, testInfo) => {
  await signIn(page, "/team/people/00000000-0000-4000-8000-000000000605");
  await expect(page.getByRole("heading", { name: "Grace Hopper", level: 1 })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  const access = page.getByRole("region", { name: "Access", exact: true });
  await page.addStyleTag({ content: "header { visibility: hidden !important; }" });
  await captureScreenshot(access, ["screens", "person-details-crowded", testInfo.project.name + ".webp"], true);

  await page.goto("/team/people/00000000-0000-4000-8000-000000000605/edit");
  await expect(page.getByRole("heading", { name: "Edit Grace Hopper", level: 1 })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.getByRole("button", { name: "Remove Security champions" }).click();
  await page.getByRole("button", { name: "Remove Data science" }).click();
  await page.getByPlaceholder("Search groups and roles").fill("support");
  await page.evaluate(() => window.scrollTo(0, 0));
  await captureScreenshot(page, ["screens", "person-edit-crowded", testInfo.project.name + ".webp"], true);
});

test("Add person form, assignment picker and duplicate username", async ({ page }, testInfo) => {
  await signIn(page, "/team/people/new");
  await expect(page).toHaveURL("http://127.0.0.1:4173/team/people/new");
  await expect(page.getByRole("heading", { name: "Add person", exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await expect(page.getByText(everyone).locator("visible=true")).toBeVisible();
  await captureThemes(page, testInfo, "person-create");
  await test.step("Switch theme", () => page.emulateMedia({ colorScheme: "light" }));

  await page.getByRole("button", { name: /Add groups/i }).click();
  const picker = page.getByRole("dialog");
  await expect(picker.getByText("Engineering", { exact: true })).toBeVisible();
  await picker.getByText("Engineering", { exact: true }).click();
  await captureThemes(page, testInfo, "person-assignment-picker");
  await test.step("Switch theme", () => page.emulateMedia({ colorScheme: "light" }));
  await picker.getByRole("button", { name: "Done", exact: true }).click();
  await expect(page.locator('li[data-kind="group"]').getByText("Engineering", { exact: true })).toBeVisible();

  await page.getByLabel("First name").fill("Ada");
  await page.getByLabel("Last name").fill("Lovelace");
  await page.getByLabel("Username").fill("ada.lovelace");
  await page.getByRole("button", { name: "Add person", exact: true }).click();
  await expect(page.getByText("That username or email is already in use.")).toBeVisible();
  await expect(page.getByLabel("First name")).toHaveValue("Ada");
  // Clicking the below-the-fold submit button on small viewports leaves a timing-dependent scroll offset.
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  await captureScreenshot(page, ["screens", "person-create", testInfo.project.name + "-error.webp"], true);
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
  const useAccessScenario = (page: Page, testInfo: TestInfo) =>
    page.context().setExtraHTTPHeaders({ "x-taskmigo-visual-scenario": "access-management:" + testInfo.testId });
  const useLight = (page: Page) => test.step("Switch theme", () => page.emulateMedia({ colorScheme: "light" }));
  const expectFits = async (page: Page) =>
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

  test(`Manage ${access.plural}: list and deletion`, async ({ page }, testInfo) => {
    await useAccessScenario(page, testInfo);
    await signIn(page, access.path);
    await expect(page.getByText(`Showing 1–${access.total} of ${access.total} ${access.plural}`)).toBeVisible();
    // What the product installs can be opened, but not selected for deletion.
    await expect(page.getByRole("checkbox", { name: "Select " + access.installed })).toBeDisabled();
    await expectFits(page);
    await captureThemes(page, testInfo, access.plural);
    await useLight(page);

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
    await useAccessScenario(page, testInfo);
    await signIn(page, access.path);
    await page.getByRole("link", { name: access.installed, exact: true }).click();
    await expect(page.getByRole("heading", { name: access.installed, level: 1 })).toBeVisible();
    await expect(page.getByRole("link", { name: "Edit" })).toHaveCount(0);
    await captureScreenshot(page, ["screens", access.screen + "-installed", testInfo.project.name + ".webp"], true);

    await page.goto(access.path + "/" + access.id);
    await expect(page.getByRole("heading", { name: access.name, level: 1 })).toBeVisible();
    await expectFits(page);
    await captureThemes(page, testInfo, access.screen + "-details");
    await useLight(page);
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
    await expectFits(page);
    await captureThemes(page, testInfo, access.screen + "-edit");
    await useLight(page);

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
    await useAccessScenario(page, testInfo);
    await signIn(page, access.path + "/new");
    await expect(page.getByRole("heading", { name: access.addTitle, level: 1 })).toBeVisible();
    await expectFits(page);
    await captureThemes(page, testInfo, access.screen + "-create");
    await useLight(page);
    await page.getByLabel("Name *").fill("Duplicate");
    await page.getByLabel("Code *").fill(access.takenCode);
    await page.getByRole("button", { name: access.addTitle, exact: true }).click();
    await expect(page.getByText(`That code is already in use by another ${access.screen}.`)).toBeVisible();
    await scrollToTop(page);
    await captureScreenshot(page, ["screens", access.screen + "-create", testInfo.project.name + "-error.webp"], true);
  });
}

/** Browsers add fine noise to wide gradients, which makes a lossless image several times larger. */
async function smoothGlow(page: Page) {
  await page.addStyleTag({ content: ".status-screen-glow { filter: blur(8px) }" });
}

test("Workspace startup covers the shell through delayed readiness and Worker failure", async ({ page }, testInfo) => {
  await signIn(page);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const workerUrl = page.workers()[0]!.url().split("#")[0]!;
  // Hold the SDK response deadline while the connecting screen is captured.
  await page.clock.install();
  const release = Promise.withResolvers<void>();
  const requested = Promise.withResolvers<void>();
  const context = page.context();
  await context.route(workerUrl, async (route) => {
    requested.resolve();
    await release.promise;
    await route.continue();
  });
  const response = await page.reload({ waitUntil: "domcontentloaded" });
  const html = await response?.text();
  expect(html).toContain("<aside");
  expect(html).toContain('data-slot="skeleton"');
  expect(html).toContain("Preview User");
  await requested.promise;
  await page.clock.pauseAt(Date.now() + 1000);
  const header = await page.locator("header").elementHandle();
  await expect(page.getByRole("status")).toHaveText("Starting Taskmigo…");
  // The page behind the status cannot be used yet.
  await expect(page.locator("[inert] header")).toHaveCount(1);
  await expect(page.getByRole("link", { name: "Browse tickets" })).toHaveCount(0);
  await smoothGlow(page);
  await captureThemes(page, testInfo, "workspace-connecting");
  await page.emulateMedia({ colorScheme: "light" });
  await page.clock.resume();
  release.resolve();
  await expect(page.getByRole("link", { name: "Browse tickets" })).toBeVisible();
  expect(await header.evaluate((element) => element.isConnected)).toBe(true);
  await page.locator("[data-slot=status-screen]").waitFor({ state: "detached" });
  await expect(page.locator("[inert] header")).toHaveCount(0);
  expect(errors).toEqual([]);
  await context.unroute(workerUrl);
  await context.route(workerUrl, (route) => route.abort());
  await page.reload();
  await expect(page.getByRole("alert").filter({ hasText: "Unable to connect to workspace" })).toBeVisible();
  await smoothGlow(page);
  await captureThemes(page, testInfo, "workspace-failed");
  await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible();
  await context.unroute(workerUrl);
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByRole("link", { name: "Browse tickets" })).toBeVisible();
});

test(
  "Organizations",
  { annotation: [{ type: "testcase", description: "WORKSPACE-TC-0174:TfeJI4Ix" }] },
  async ({ page, context }, testInfo) => {
    await context.setExtraHTTPHeaders({ "x-taskmigo-visual-scenario": "organizations:" + testInfo.testId });
    const expectFits = async () =>
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    const useLight = () => test.step("Switch theme", () => page.emulateMedia({ colorScheme: "light" }));

    await signIn(page, "/system/organizations");
    await expect(page.getByRole("heading", { name: "Organizations", level: 1 })).toBeVisible();
    await expect(page.getByText("Warehouse and Cold Storage", { exact: true })).toBeVisible();
    await expectFits();
    await captureThemes(page, testInfo, "organizations");
    await useLight();

    await page.getByRole("button", { name: "New organization" }).click();
    const create = page.getByRole("dialog", { name: "New organization" });
    await create.getByLabel("Name").fill("Đà Nẵng Office");
    await expect(create.getByLabel("Key", { exact: true })).toHaveValue("da-nang-office");
    await create.getByLabel("Parent organization").click();
    await page.getByRole("option", { name: "Nam Phong Group", exact: true }).click();
    await expect(create.getByRole("button", { name: "Remove Preview User" })).toBeVisible();
    // The dialog can put a button below the pointer that chose the parent, which would draw it as hovered.
    await page.mouse.move(0, 0);
    await captureThemes(page, testInfo, "organization-create");
    await useLight();
    await create.getByRole("button", { name: "Cancel" }).click();

    await page.getByRole("button", { name: "Actions for Nam Phong Retail" }).click();
    await page.getByRole("button", { name: "View history" }).click();
    const history = page.getByRole("dialog", { name: "History of Nam Phong Retail" });
    await expect(history.getByText("Phong Phú Retail", { exact: true }).first()).toBeVisible();
    await scrollToTop(page);
    await captureThemes(page, testInfo, "organization-history");
    await useLight();

    await page.goto("/work/tickets?organization=00000000-0000-4000-8000-000000000907");
    await expect(page.getByText("This organization is archived. Its work is read-only.")).toBeVisible();
    await expect(page.getByRole("link", { name: "Create ticket" })).toHaveCount(0);
    await expectFits();
    await captureThemes(page, testInfo, "organization-archived");
    await useLight();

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
  { annotation: [{ type: "testcase", description: "WORKSPACE-TC-0174:TfeJI4Ix" }] },
  async ({ page, context }, testInfo) => {
    await context.setExtraHTTPHeaders({ "x-taskmigo-visual-scenario": "organizations:" + testInfo.testId });
    await signIn(page, "/system/organizations");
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
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      // Opening the row actions can leave the page scrolled, which would move the list behind the dialog.
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.waitForFunction(() => window.scrollY === 0);
      await page.mouse.move(0, 0);
      await captureThemes(page, testInfo, screen);
      await test.step("Switch theme", () => page.emulateMedia({ colorScheme: "light" }));
      await dialog.getByRole("button", { name: "Cancel" }).click();
      await expect(dialog).toHaveCount(0);
    }
  },
);

test("Access of an Organization", async ({ page, context }, testInfo) => {
  await context.setExtraHTTPHeaders({ "x-taskmigo-visual-scenario": "organizations:" + testInfo.testId });
  const selection = "?organization=00000000-0000-4000-8000-000000000902";
  const useLight = () => test.step("Switch theme", () => page.emulateMedia({ colorScheme: "light" }));
  const expectFits = async () =>
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

  await signIn(page, "/work/access/people" + selection);
  await expect(page.getByRole("heading", { name: "People with access", level: 1 })).toBeVisible();
  await expect(page.getByRole("link", { name: "Alan Turing" }).locator("visible=true")).toBeVisible();
  await expectFits();
  await captureThemes(page, testInfo, "organization-people");
  await useLight();

  await page.getByRole("link", { name: "Alan Turing" }).locator("visible=true").click();
  await expect(page.getByRole("heading", { name: "Access of Alan Turing" })).toBeVisible();
  await expect(page.getByText("via group Support team", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Remove Route planners" }).click();
  await expectFits();
  await captureThemes(page, testInfo, "organization-person-access");
  await useLight();

  page.once("dialog", (dialog) => dialog.accept());
  await page.goto("/work/access/rules/new" + selection);
  await page.getByRole("textbox", { name: "Code" }).fill("ticket_read_request");
  await page.getByRole("textbox", { name: "API path" }).fill("/api/v0/tickets(/[^/]+)?");
  await page.getByRole("textbox", { name: "Condition" }).fill("return true;");
  await expect(page.getByRole("button", { name: "Add access rule" })).toBeEnabled();
  await expectFits();
  await captureThemes(page, testInfo, "organization-rule-create");
  await useLight();

  page.once("dialog", (dialog) => dialog.accept());
  await page.goto("/work/access/roles" + selection);
  await expect(page.getByRole("heading", { name: "Organization roles", level: 1 })).toBeVisible();
  await expect(page.getByRole("link", { name: "Ticket agent" }).locator("visible=true")).toBeVisible();
  await expectFits();
  await captureThemes(page, testInfo, "organization-roles");
  await useLight();

  const navigation = page.getByRole("button", { name: "Open navigation" });
  if (await navigation.isVisible()) {
    await navigation.click();
  }
  await page.getByRole("link", { name: "Settings", exact: true }).locator("visible=true").click();
  await expect(page.getByRole("heading", { name: "Access in Nam Phong Logistics" })).toBeVisible();
  await expectFits();
  await captureThemes(page, testInfo, "organization-settings");
});
