import { expect, test } from "#/sdk";

// These scenarios replace pods that every other scenario needs.
test.describe("Pod replacement", { tag: ["@feature/authentication", "@feature/platform"], lock: "-exclusive-" }, () => {
  test(
    "a rolling restart fails no request and keeps the user signed in",
    { annotation: [{ type: "testcase", description: "WORKSPACE-TC-0010:LC2cLiJD" }] },
    async ({ taskmigo, cluster }) => {
      test.setTimeout(420_000);
      const { account } = taskmigo.web;
      const username = await test.step("Given a signed-in user", async () => taskmigo.web.signIn());
      const traffic = await taskmigo.sessionTraffic();

      const answers = await test.step("When web and client restart while the user keeps working", async () =>
        traffic.during(async () => {
          // An update of the release replaces both at the same time.
          await Promise.all([cluster.restart("web"), cluster.restart("client")]);
        }));

      await test.step("Then every request succeeds", async () => {
        expect(Object.keys(answers), JSON.stringify(answers)).toEqual(["200"]);
      });

      await test.step("And the user continues without a new sign-in", async () => {
        await account.reload();
        await account.expectSignedIn(username);
      });
    },
  );

  test("losing a pod of each application does not sign the user out", async ({ taskmigo, cluster }) => {
    test.setTimeout(300_000);
    const { account } = taskmigo.web;
    const username = await test.step("Given a signed-in user", async () => taskmigo.web.signIn());
    const traffic = await taskmigo.sessionTraffic();

    const answers = await test.step("When a web pod and a client pod are killed", async () =>
      traffic.during(async () => {
        await Promise.all([cluster.losePod("web"), cluster.losePod("client")]);
      }));

    await test.step("Then no answer ends the login", async () => {
      // A request can fail while its only pod starts again. It must not be answered as if the user had signed out.
      for (const ending of ["signed out", "changed the cookie", "401", "302", "303", "307"]) {
        expect(answers).not.toHaveProperty([ending]);
      }
    });

    await test.step("And the user continues without a new sign-in", async () => {
      await account.reload();
      await account.expectSignedIn(username);
    });
  });
});
