import { expect, test } from "#/sdk";

// Every login lives in Redis, so an outage reaches all other scenarios.
test.describe("Redis outage", { tag: "@feature/authentication", lock: "-exclusive-" }, () => {
  test(
    "an outage is reported as temporary and ends by itself",
    { annotation: [{ type: "testcase", description: "WORKSPACE-TC-0009:pfwEv3rl" }] },
    async ({ taskmigo, cluster }) => {
      test.setTimeout(240_000);
      const { account } = taskmigo.web;
      const username = await test.step("Given a signed-in user", async () => taskmigo.web.signIn());
      const traffic = await taskmigo.sessionTraffic();

      try {
        await test.step("When Redis stops", async () => cluster.stopRedis());

        await test.step("Then requests are answered as temporarily unavailable", async () => {
          expect(await traffic.burst(9)).toEqual({ 503: 9 });
        });

        await test.step("And the page does not send the user to sign-in", async () => {
          const response = await taskmigo.page.goto("/overview");
          expect(response?.status()).toBe(503);
          await expect(taskmigo.page).toHaveURL(/\/overview$/);
        });
      } finally {
        await cluster.startRedis();
      }

      await test.step("When Redis is back without its data", async () => {
        await expect.poll(() => traffic.burst(1), { timeout: 30_000 }).toEqual({ "signed out": 1 });
      });

      await test.step("Then the user can sign in again", async () => {
        // The authorization server still knows the user, so it does not ask for the password.
        await account.open();
        await account.expectSignedIn(username);
      });
    },
  );
});
