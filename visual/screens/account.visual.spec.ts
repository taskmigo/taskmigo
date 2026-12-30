import { expectControl } from "#/capture/layout.ts";
import { captureThemes } from "#/capture/screenshot.ts";
import { signIn } from "#/capture/sign-in.ts";
import { expect, selectScenario, test } from "#/capture/test.ts";

test(
  "Account",
  {
    tag: ["@feature/authentication", "@feature/general"],
    annotation: [{ type: "testcase", description: "WORKSPACE-TC-0062:80BZ7mj8" }],
  },
  async ({ page }, testInfo) => {
    await page.clock.setFixedTime(new Date("2026-12-01T00:00:00Z"));
    await signIn(page);
    await page.getByRole("button", { name: "Account menu" }).filter({ visible: true }).click();
    await page.getByRole("button", { name: "My account", exact: true }).click();
    const account = page.getByRole("dialog", { name: "Account", exact: true });
    await expect(account.getByText("Signed in as Preview User")).toBeVisible();
    await expectControl(account.getByRole("combobox", { name: "Language" }));
    await expect(page.getByRole("button", { name: "My account", exact: true })).toHaveCount(0);
    await captureThemes(page, testInfo, "account");
  },
);

test("Time zone selector", { tag: ["@feature/authentication", "@feature/general"] }, async ({ page }, testInfo) => {
  await page.clock.setFixedTime(new Date("2026-12-01T00:00:00Z"));
  await signIn(page);
  await page.getByRole("button", { name: "Account menu" }).filter({ visible: true }).click();
  await page.getByRole("button", { name: "My account", exact: true }).click();
  await page.getByRole("combobox", { name: "Time zone" }).click();
  await expect(page.getByRole("option")).toHaveCount(8);
  await captureThemes(page, testInfo, "account-time-zone");
});

test.describe("on a device in Vietnam", () => {
  test.use({ timezoneId: "Asia/Ho_Chi_Minh" });

  test("Time zone suggestion", { tag: ["@feature/authentication", "@feature/general"] }, async ({ page }, testInfo) => {
    await selectScenario(page, "time-zone-unset");
    await signIn(page, "/org/default/tickets");
    await expect(page.getByRole("region", { name: "Time zone suggestion" })).toBeVisible();
    await expect(page.getByText("Dec 6, 2026").filter({ visible: true }).first()).toBeVisible();
    await captureThemes(page, testInfo, "time-zone-suggestion");
  });
});
