import { expect, test } from "#/sdk";

test.describe("Browser session", () => {
  test(
    "authenticated session survives a page reload",
    { annotation: { type: "requirement", description: "AUTHENTICATION-FR-0001" } },
    async ({ taskmigo }) => {
      const username = await test.step("Given an authenticated user", async () => taskmigo.signIn());

      await test.step("When the user reloads the page", async () => {
        await taskmigo.web.account.reload();
      });

      await test.step("Then the user remains authenticated", async () => {
        await taskmigo.web.account.expectSignedIn(username);
      });
    },
  );
  test("signing out in one tab prevents protected registry requests in another tab", async ({ taskmigo }) => {
    const other = await taskmigo.context.newPage();
    const fieldsUrl = new URL("v0/ticket-fields", taskmigo.api.browserApiBaseUrl).href;

    try {
      await test.step("Given two tabs sharing an authenticated browser session", async () => {
        await taskmigo.signIn();
        await other.goto(new URL("/work/ticket-fields", fieldsUrl).href);
        await expect(other.getByRole("heading", { name: "Ticket fields", exact: true })).toBeVisible();
        const status = await other.evaluate(async (url) => (await fetch(url, { cache: "no-store" })).status, fieldsUrl);
        expect(status).toBe(200);
      });

      await test.step("When the user signs out in the first tab", async () => {
        await taskmigo.page.getByRole("button", { name: "Sign out", exact: true }).click();
        await expect.poll(() => taskmigo.web.account.sessionCookie()).toBeUndefined();
      });

      await test.step("Then the second tab cannot read the protected registry", async () => {
        const status = await other.evaluate(async (url) => (await fetch(url, { cache: "no-store" })).status, fieldsUrl);
        expect(status).toBe(401);
      });
    } finally {
      await other.close();
    }
  });
});
