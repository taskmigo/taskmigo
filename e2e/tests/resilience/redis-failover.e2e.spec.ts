import { expect, test } from "#/sdk";

// Every login lives in Redis, so a failover reaches all other scenarios.
test.describe("Redis failover", { tag: "@feature/authentication", lock: "-exclusive-" }, () => {
  test(
    "losing the primary keeps the user signed in",
    { annotation: [{ type: "testcase", description: "WORKSPACE-TC-0009:pfwEv3rl" }] },
    async ({ taskmigo, cluster }) => {
      test.skip(!(await cluster.hasRedisSentinel()), "Standalone Redis has no replica to promote.");
      test.setTimeout(240_000);
      const { account } = taskmigo.web;
      const username = await test.step("Given a signed-in user", async () => taskmigo.web.signIn());
      const traffic = await taskmigo.sessionTraffic();

      try {
        const answers = await test.step("When the primary dies and Sentinel promotes its replica", async () =>
          traffic.during(async () => {
            await cluster.loseRedisPrimary();
            await expect.poll(() => traffic.burst(3), { timeout: 60_000 }).not.toEqual({ 200: 3 });
            await expect.poll(() => traffic.burst(9), { timeout: 60_000 }).toEqual({ 200: 9 });
          }));

        await test.step("Then requests are only refused as temporarily unavailable", async () => {
          const kinds = Object.keys(answers).toSorted();
          expect(kinds, JSON.stringify(answers)).toEqual(["200", "503"]);
        });

        await test.step("And the user continues without a new sign-in", async () => {
          await account.reload();
          await account.expectSignedIn(username);
        });
      } finally {
        // Only a new start gives the promoted server a replica again.
        await cluster.stopRedis();
        await cluster.startRedis();
      }
    },
  );
});
