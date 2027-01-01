import { expectFitsViewport } from "#/capture/layout.ts";
import { captureThemes, scrollToBottom, useLightTheme } from "#/capture/screenshot.ts";
import { signIn } from "#/capture/sign-in.ts";
import { expect, test } from "#/capture/test.ts";

test("Email", { tag: "@feature/email" }, async ({ page }, testInfo) => {
  await signIn(page, "/instance/settings/email");
  await expect(page.getByRole("heading", { name: "Email", level: 1 })).toBeVisible();
  await expect(page.getByText("To ada.lovelace@example.com")).toBeVisible();
  await expectFitsViewport(page);
  await captureThemes(page, testInfo, "email");
  await useLightTheme(page);
  await scrollToBottom(page);
  await expect(page.getByText(/Sign-in failed/)).toBeInViewport();
  await captureThemes(page, testInfo, "email-test");
});
