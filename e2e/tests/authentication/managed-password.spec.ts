import { expect, test } from "#/sdk";
import { taskmigoConfigFromEnvironment } from "../../sdk/config.js";

// Credential inputs must not enter Playwright traces, screenshots, or videos, even on failure.
test.use({ trace: "off", screenshot: "off", video: "off" });

test.describe("Administrator-managed passwords", () => {
  test(
    "a temporary password must be replaced before the User can sign in",
    {
      annotation: ["USER-FR-0009", "USER-AC-0012", "AUTHENTICATION-FR-0006", "AUTHENTICATION-AC-0009"].map(
        (description) => ({ type: "requirement", description }),
      ),
    },
    async ({ taskmigo, browser }) => {
      test.setTimeout(120_000);
      const config = taskmigoConfigFromEnvironment();
      const username = "password_" + crypto.randomUUID().replaceAll("-", "");
      const temporary = crypto.randomUUID();
      const permanent = crypto.randomUUID();
      const replacement = crypto.randomUUID();
      const { page, api } = taskmigo;
      const target = await test.step("Given an authorized manager and a User without credentials", async () => {
        await taskmigo.signIn();
        const created = await api.v0.users.create({ username, firstName: "Password", lastName: "Test" });
        return created.data.id;
      });
      const url = new URL("v0/users/" + target, api.browserApiBaseUrl).href;
      const headers = { Origin: config.appUrl.origin };

      const targetContext = await browser.newContext({ baseURL: config.appUrl.href });
      try {
        await test.step("And the manager sets a temporary password in People details", async () => {
          await page.goto("/team/people/" + target);
          await page.getByRole("button", { name: "Set password" }).click();
          await expect(page.getByRole("checkbox", { name: "Temporary password" })).toBeChecked();
          await page.getByLabel("Your current password").fill(config.credentials.password);
          await page.getByLabel("New password", { exact: true }).fill(temporary);
          await page.getByLabel("Confirm new password").fill(temporary);
          await page.getByRole("dialog").getByRole("button", { name: "Set password", exact: true }).click();
          await expect(page.getByText("Password set successfully.")).toBeVisible();
        });

        const visitor = await targetContext.newPage();
        await test.step("When the User signs in with the temporary credential", async () => {
          await visitor.goto("/account");
          await visitor.getByLabel("Username").fill(username);
          await visitor.getByLabel("Password", { exact: true }).fill(temporary);
          await visitor.getByRole("button", { name: "Sign in", exact: true }).click();
          await expect(visitor).toHaveURL(new URL("/change-password", config.authorizationOrigin).href);
          await expect(visitor.getByRole("heading", { name: "Change password" })).toBeVisible();
          const session = await targetContext.request.get(new URL("/api/auth/session", config.appUrl).href);
          expect((await session.json()).authenticated).toBe(false);
        });

        await test.step("And mismatched confirmation does not clear the requirement", async () => {
          await visitor.getByLabel("Username").fill(username);
          await visitor.getByLabel("Temporary password").fill(temporary);
          await visitor.getByLabel("New password", { exact: true }).fill(permanent);
          await visitor.getByLabel("Confirm new password").fill(replacement);
          await visitor.getByRole("button", { name: "Change password", exact: true }).click();
          await expect(visitor.getByRole("alert")).toBeVisible();
          await expect(visitor.getByRole("heading", { name: "Change password" })).toBeVisible();
        });

        await test.step("Then the User replaces their temporary password and signs in again", async () => {
          await visitor.getByLabel("Username").fill(username);
          await visitor.getByLabel("Temporary password").fill(temporary);
          await visitor.getByLabel("New password", { exact: true }).fill(permanent);
          await visitor.getByLabel("Confirm new password").fill(permanent);
          await visitor.getByRole("button", { name: "Change password", exact: true }).click();
          await expect(visitor.getByText("Password changed. Sign in with your new password.")).toBeVisible();
          await visitor.getByLabel("Username").fill(username);
          await visitor.getByLabel("Password", { exact: true }).fill(permanent);
          await visitor.getByRole("button", { name: "Sign in", exact: true }).click();
          await expect(visitor).toHaveURL(new URL("/account", config.appUrl).href);
          const session = await targetContext.request.get(new URL("/api/auth/session", config.appUrl).href);
          expect((await session.json()).authenticated).toBe(true);
        });
        await test.step("When the manager replaces the password permanently, previous access is revoked", async () => {
          const settingsUrl = new URL("v0/me/settings", api.browserApiBaseUrl).href;
          const before = await targetContext.request.get(settingsUrl);
          expect(before.status()).toBe(200);
          await page.getByRole("button", { name: "Set password" }).click();
          await page.getByLabel("Your current password").fill(config.credentials.password);
          await page.getByLabel("New password", { exact: true }).fill(replacement);
          await page.getByLabel("Confirm new password").fill(replacement);
          await page.getByRole("checkbox", { name: "Temporary password" }).uncheck();
          await page.getByRole("dialog").getByRole("button", { name: "Set password", exact: true }).click();
          await expect(page.getByText("Password set successfully.")).toBeVisible();
          const stale = await targetContext.request.get(settingsUrl);
          expect([401, 403]).toContain(stale.status());
        });

        await test.step("Then fresh sign-in with the permanent replacement needs no mandatory change", async () => {
          await targetContext.clearCookies();
          await visitor.goto("/account");
          await visitor.getByLabel("Username").fill(username);
          await visitor.getByLabel("Password", { exact: true }).fill(replacement);
          await visitor.getByRole("button", { name: "Sign in", exact: true }).click();
          await expect(visitor).toHaveURL(new URL("/account", config.appUrl).href);
        });
      } finally {
        await targetContext.close();
        await api.request.delete(url, { headers });
      }
    },
  );
});
