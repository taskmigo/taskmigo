import { expect, test } from "#/sdk";

test.describe("Browser session", { tag: "@feature/authentication" }, () => {
  test(
    "authenticated session survives a page reload",
    { annotation: { type: "requirement", description: "AUTHENTICATION-FR-0001" } },
    async ({ taskmigo }) => {
      const username = await test.step("Given an authenticated user", async () => taskmigo.web.signIn());

      await test.step("When the user reloads the page", async () => {
        await taskmigo.web.account.reload();
      });

      await test.step("Then the user remains authenticated", async () => {
        await taskmigo.web.account.expectSignedIn(username);
      });
    },
  );
  test(
    "signing out in one tab prevents protected registry requests in another tab",
    { annotation: [{ type: "testcase", description: "WORKSPACE-TC-0013:SN_O2vLn" }] },
    async ({ taskmigo }) => {
      const { page: other } = await taskmigo.openTab();
      const readRegistry = () =>
        other.evaluate(
          async (url) => (await fetch(url, { cache: "no-store" })).status,
          taskmigo.api.url("ticket-fields"),
        );

      try {
        await test.step("Given two tabs sharing an authenticated browser session", async () => {
          await taskmigo.web.signIn();
          await other.goto("/org/default/ticket-fields");
          await expect(other.getByRole("heading", { name: "Ticket fields", exact: true })).toBeVisible();
          // A page read that is answered after the sign-out sends the tab to sign in, so let the page finish loading.
          await other.waitForLoadState("networkidle");
          expect(await readRegistry()).toBe(200);
        });

        await test.step("When the user signs out in the first tab", async () => {
          await taskmigo.web.account.signOut();
        });

        await test.step("Then the second tab cannot read the protected registry", async () => {
          expect(await readRegistry()).toBe(401);
        });
      } finally {
        await other.close();
      }
    },
  );
});
