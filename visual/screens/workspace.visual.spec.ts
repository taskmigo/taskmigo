import type { Page } from "@playwright/test";

import { captureScreenshot, captureThemes, useLightTheme } from "#/capture/screenshot.ts";
import { signIn } from "#/capture/sign-in.ts";
import { expect, test } from "#/capture/test.ts";

test(
  "Workspace overview, settings, navigation and account menu",
  { annotation: [{ type: "testcase", description: "WORKSPACE-TC-0045:6zMVS8BI" }] },
  async ({ page }, testInfo) => {
    await signIn(page);
    await captureThemes(page, testInfo, "workspace");
    await useLightTheme(page);
    await page.getByRole("link", { name: "Open settings", exact: true }).click();
    await expect(page).toHaveURL("http://127.0.0.1:4173/settings");
    await expect(page.getByRole("heading", { name: "Settings", exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: "Ticket types" })).toHaveAttribute("href", "/work/ticket-types");
    await captureThemes(page, testInfo, "settings");

    // Reopen Overview in a fresh document using the already established session.
    await useLightTheme(page);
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
  await useLightTheme(page);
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
