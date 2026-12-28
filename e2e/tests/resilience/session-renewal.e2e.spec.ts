import { setTimeout as delay } from "node:timers/promises";

import { expect, test } from "#/sdk";

const ROUNDS = 3;
const REQUESTS = 45;
// The Kind deployment makes a login due for renewal five seconds after it was last renewed.
const DUE_AFTER_MILLISECONDS = 6_000;

test.describe("Session renewal", () => {
  test(
    "renews a login once however many requests arrive together on any pod",
    // The pods' logs do not name the login, so no other login may renew meanwhile.
    {
      lock: "-exclusive-",
      annotation: [
        { type: "issue", description: "#594" },
        { type: "testcase", description: "TKT-511:HWwiyiZp" },
      ],
    },
    async ({ taskmigo, cluster }) => {
      test.setTimeout(120_000);

      const username = await test.step("Given a signed-in user without an open page", async () => {
        const name = await taskmigo.web.signIn();
        await taskmigo.page.goto("about:blank");
        return name;
      });
      const since = new Date();
      const traffic = await taskmigo.sessionTraffic();

      const rounds = await test.step("When many requests arrive together each time the login is due", async () => {
        const answers = [];
        for (let round = 0; round < ROUNDS; round += 1) {
          await delay(DUE_AFTER_MILLISECONDS);
          answers.push(await traffic.burst(REQUESTS));
        }
        return answers;
      });

      await test.step("Then every request succeeds without changing the cookie", async () => {
        expect(rounds).toEqual(Array(ROUNDS).fill({ 200: REQUESTS }));
      });

      await test.step("And each round caused one renewal and one token rotation", async () => {
        await expect.poll(() => cluster.renewals(since)).toEqual({ renewed: ROUNDS });
        await expect.poll(() => cluster.rotations(since)).toEqual({ rotated: ROUNDS });
      });

      await test.step("And every client pod served some of the requests", async () => {
        await expect.poll(() => cluster.idlePods("client", "/api/auth/session", since)).toBe(0);
      });

      await test.step("And the user is still signed in", async () => {
        await taskmigo.web.account.open();
        await taskmigo.web.account.expectSignedIn(username);
      });
    },
  );
});
