import { expectControl } from "#/capture/layout.ts";
import { captureThemes } from "#/capture/screenshot.ts";
import { signIn } from "#/capture/sign-in.ts";
import { expect, isInteractionReference, isProtocolReference, selectScenario, test } from "#/capture/test.ts";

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

  test("Time zone suggestion", async ({ page }, testInfo) => {
    await selectScenario(page, "time-zone-unset");
    await signIn(page, "/work/tickets");
    const suggestion = page.getByRole("region", { name: "Time zone suggestion" });
    await expect(suggestion).toBeVisible();
    await expect(page.getByText("Dec 6, 2026").filter({ visible: true }).first()).toBeVisible();
    await captureThemes(page, testInfo, "time-zone-suggestion");
    await suggestion.getByRole("button", { name: "Use Asia/Ho_Chi_Minh" }).click();
    await expect(suggestion).toBeHidden();
  });
});
