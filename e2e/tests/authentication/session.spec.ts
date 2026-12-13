import { test } from "#/sdk";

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
});
