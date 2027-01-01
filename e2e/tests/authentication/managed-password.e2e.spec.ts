import { accepted, expect, test } from "#/sdk";
import { ana, colleagues, organizationPeople } from "#/fixtures/people.ts";

// Credential inputs must not enter Playwright traces, screenshots, or videos, even on failure.
test.use({ trace: "off", screenshot: "off", video: "off" });

test.describe("Administrator-managed passwords", { tag: ["@feature/authentication", "@feature/people"] }, () => {
  test(
    "a temporary password must be replaced before the User can sign in",
    {
      annotation: [
        ...["USER-FR-0009", "USER-AC-0012", "AUTHENTICATION-FR-0006", "AUTHENTICATION-AC-0009"].map((description) => ({
          type: "requirement",
          description,
        })),
        { type: "testcase", description: "WORKSPACE-TC-0021:flLgfw1I" },
      ],
    },
    async ({ taskmigo }) => {
      test.setTimeout(120_000);
      const temporary = crypto.randomUUID();
      const permanent = crypto.randomUUID();
      const replacement = crypto.randomUUID();
      const { page, api, data } = taskmigo;
      const { id: target, username } =
        await test.step("Given an authorized manager and a User without credentials", async () => {
          await taskmigo.signIn();

          return (await data.create(ana)).users.ana;
        });

      const person = await taskmigo.openBrowser();
      const visitor = person.page;
      const submitLogin = async (password: string) => {
        await visitor.getByLabel("Username").fill(username);
        await visitor.getByLabel("Password", { exact: true }).fill(password);
        await visitor.getByRole("button", { name: "Sign in", exact: true }).click();
      };
      const readSession = async () => (await person.context.request.get("/api/auth/session")).json();

      try {
        await test.step("And the manager sets a temporary password in People details", async () => {
          await page.goto("/instance/users/" + target);
          await page.getByRole("button", { name: "Set password" }).click();
          await expect(page.getByRole("checkbox", { name: "Temporary password" })).toBeChecked();
          await page.getByLabel("New password", { exact: true }).fill(temporary);
          await page.getByLabel("Confirm new password").fill(temporary);
          await page.getByRole("dialog").getByRole("button", { name: "Set password", exact: true }).click();
          await expect(page.getByText("Password set successfully.")).toBeVisible();
        });

        await test.step("When the User signs in with the temporary credential", async () => {
          await visitor.goto("/overview");
          await submitLogin(temporary);
          await expect(visitor).toHaveURL(new URL("/change-password", person.web.authorization.origin).href);
          await expect(visitor.getByRole("heading", { name: "Change password" })).toBeVisible();
          expect((await readSession()).authenticated).toBe(false);
        });

        await test.step("And mismatched confirmation does not clear the requirement", async () => {
          await visitor.getByLabel("New password", { exact: true }).fill(permanent);
          await visitor.getByLabel("Confirm new password").fill(replacement);
          await visitor.getByRole("button", { name: "Change password", exact: true }).click();
          await expect(visitor.getByRole("alert")).toBeVisible();
          await expect(visitor.getByRole("heading", { name: "Change password" })).toBeVisible();
        });

        await test.step("Then the User replaces their temporary password and signs in again", async () => {
          await visitor.getByLabel("New password", { exact: true }).fill(permanent);
          await visitor.getByLabel("Confirm new password").fill(permanent);
          await visitor.getByRole("button", { name: "Change password", exact: true }).click();
          await expect(visitor.getByText("Password changed. Sign in with your new password.")).toBeVisible();
          await submitLogin(permanent);
          await expect(visitor).toHaveURL("/overview");
          expect((await readSession()).authenticated).toBe(true);
        });
        await test.step("When the manager replaces the password permanently, previous access is revoked", async () => {
          await person.api.get("me/settings");
          await page.getByRole("button", { name: "Set password" }).click();
          await page.getByLabel("New password", { exact: true }).fill(replacement);
          await page.getByLabel("Confirm new password").fill(replacement);
          await page.getByRole("checkbox", { name: "Temporary password" }).uncheck();
          await page.getByRole("dialog").getByRole("button", { name: "Set password", exact: true }).click();
          await expect(page.getByText("Password set successfully.")).toBeVisible();
          const stale = await person.api.send("GET", "me/settings");
          expect([401, 403]).toContain(stale.status);
        });

        await test.step("Then fresh sign-in with the permanent replacement needs no mandatory change", async () => {
          // The open tab leaves for the sign-in page by itself when it learns that its session has ended.
          await visitor.close();
          await person.context.clearCookies();
          const fresh = await person.openTab();
          await fresh.web.signIn({ credentials: { username, password: replacement } });
        });
      } finally {
        await person.context.close();
        await api.send("DELETE", `users/${target}`);
      }
    },
  );

  test(
    "[#737] Set password is offered to a System Operator and not to an Administrator",
    {
      tag: "@feature/access",
      annotation: [
        ...["USER-FR-0009", "USER-UI-0006"].map((description) => ({ type: "requirement", description })),
        { type: "testcase", description: "PEOPLE-TC-0240:x6eFcXj5" },
      ],
    },
    async ({ taskmigo }) => {
      test.setTimeout(180_000);
      const password = crypto.randomUUID();
      const chosen = crypto.randomUUID();
      const { page, api, data } = taskmigo;
      const administratorTab = await taskmigo.openBrowser();
      const targetTab = await taskmigo.openBrowser();
      try {
        const people = await test.step("Given an Administrator and three other people", async () => {
          await taskmigo.signIn();
          const { users } = await data.create(organizationPeople);
          const { users: others } = await data.create(colleagues);
          const roleId = async (code: string) =>
            (await api.get<{ id: string }[]>("roles", { filterBy: `object.code == "${code}"` }))[0]!.id;
          const administrator = await roleId("administrator");
          await api.patch("users/" + users.administrator.id, { roleIds: [administrator] });
          await api.patch("users/" + others.colleague_ben.id, { roleIds: [administrator] });
          await api.patch("users/" + others.colleague_clara.id, { roleIds: [await roleId("system-operator")] });
          accepted(
            await api.send("POST", `users/${users.administrator.id}/password`, {
              data: { password, changeRequired: false },
            }),
          );
          await administratorTab.web.signIn({ credentials: { username: users.administrator.username, password } });

          return [users.member, others.colleague_ben, others.colleague_clara];
        });

        const offered = await test.step("When the Administrator opens each of their pages", async () => {
          const viewer = administratorTab.page;
          const pages: { permission: number; buttons: number }[] = [];
          for (const person of people) {
            const answered = viewer.waitForResponse((response) => response.url().includes(`${person.id}/password`));
            await viewer.goto("/instance/users/" + person.id);
            const permission = (await answered).status();
            await expect(viewer.getByRole("heading", { level: 1 })).toBeVisible();
            pages.push({ permission, buttons: await viewer.getByRole("button", { name: "Set password" }).count() });
          }

          return pages;
        });

        await test.step("Then the Administrator is offered no Set password on any of them", async () => {
          expect(offered).toEqual(people.map(() => ({ permission: 403, buttons: 0 })));
        });

        await test.step("When the System Operator opens the same pages and sets a password", async () => {
          for (const person of people) {
            await page.goto("/instance/users/" + person.id);
            await expect(page.getByRole("button", { name: "Set password" })).toBeVisible();
          }
          await page.getByRole("button", { name: "Set password" }).click();
          await page.getByLabel("New password", { exact: true }).fill(chosen);
          await page.getByLabel("Confirm new password").fill(chosen);
          await page.getByRole("checkbox", { name: "Temporary password" }).uncheck();
          await page.getByRole("dialog").getByRole("button", { name: "Set password", exact: true }).click();
          await expect(page.getByText("Password set successfully.")).toBeVisible();
        });

        await test.step("Then that password signs the person in", async () => {
          await targetTab.web.signIn({ credentials: { username: people.at(-1)!.username, password: chosen } });
        });
      } finally {
        await administratorTab.context.close();
        await targetTab.context.close();
      }
    },
  );
});
