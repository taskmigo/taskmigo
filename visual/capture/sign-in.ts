import type { Cookie, Page } from "@playwright/test";

import { expect, test } from "#/capture/test.ts";

// The first sign-in of each worker, which its other tests reuse.
let session: Cookie[] | undefined;

/** Signs in through OAuth, or reuses the session of an earlier test unless the test needs one of its own. */
export async function signIn(page: Page, destination = "/overview", { ownSession = false } = {}) {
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
