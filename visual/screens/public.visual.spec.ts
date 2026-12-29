import { expectFitsViewport } from "#/capture/layout.ts";
import { captureScreenshot, captureThemes } from "#/capture/screenshot.ts";
import { expect, isProtocolReference, test } from "#/capture/test.ts";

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
  await expectFitsViewport(page);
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
