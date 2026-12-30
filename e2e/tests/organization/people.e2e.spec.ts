import { accepted, expect, test, type Created } from "#/sdk";
import { organizationPeople } from "#/fixtures/people.ts";

/** A calendar date in UTC, the day by which records are dated. */
const day = (offset: number) => new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);

test.describe("People of an Organization", { tag: ["@feature/organizations", "@feature/people"] }, () => {
  test(
    "A manager adds a person by username and records how they work there",
    {
      annotation: [
        { type: "testcase", description: "PEOPLE-TC-0142:UKrd4d1W" },
        { type: "requirement", description: "USER-AC-0014" },
        { type: "requirement", description: "USER-AC-0017" },
        { type: "requirement", description: "USER-AC-0018" },
      ],
    },
    async ({ taskmigo }) => {
      const { api, data } = taskmigo;
      const unique = data.scenarioCode;
      const password = crypto.randomUUID();
      const managerTab = await taskmigo.openBrowser();

      try {
        const { key, person } =
          await test.step("Given a manager of an Organization who may not list People", async () => {
            await taskmigo.signIn();
            const { users } = await data.create(organizationPeople);
            const secret = { data: { password, changeRequired: false } };
            accepted(await api.send("POST", `users/${users.administrator.id}/password`, secret));
            await api.post<Created>("organizations", {
              key: "people-" + unique,
              name: "People " + unique,
              administratorIds: [users.administrator.id],
            });
            await managerTab.web.signIn({ credentials: { username: users.administrator.username, password } });

            return { key: "people-" + unique, person: users.member };
          });

        const manager = managerTab.page;
        const memberships = manager.getByRole("region", { name: "Membership" });
        const engagements = manager.getByRole("region", { name: "Engagements" });
        const dialog = (name: string) => manager.getByRole("dialog", { name });

        await test.step("When the manager adds a person by their username", async () => {
          await manager.goto(`/org/${key}/members`);
          await manager.getByRole("button", { name: "Add person" }).click();
          await manager.getByRole("dialog").getByRole("textbox", { name: "Username" }).fill(person.username);
          await manager.getByRole("button", { name: "Continue" }).click();
          await expect(manager).toHaveURL(new RegExp(`/org/${key}/members/${person.id}$`));
        });

        await test.step("And records a Contractor engagement and later a membership", async () => {
          await engagements.getByRole("button", { name: "Add engagement" }).click();
          await dialog("Add engagement").getByRole("combobox", { name: "Type" }).click();
          await manager.getByRole("option", { name: "Contractor", exact: true }).click();
          await dialog("Add engagement").getByRole("button", { name: "Add", exact: true }).click();
          await expect(engagements).toContainText("Contractor");

          await memberships.getByRole("button", { name: "Add membership" }).click();
          await dialog("Add membership").getByLabel("Start date").fill(day(-10));
          await dialog("Add membership").getByRole("button", { name: "Add", exact: true }).click();
          await expect(memberships.getByRole("listitem")).toHaveCount(1);
        });

        await test.step("And ends the membership and records a new one", async () => {
          await memberships.getByRole("button", { name: /^End: / }).click();
          await dialog("End membership").getByLabel("Last day").fill(day(-1));
          await dialog("End membership").getByRole("button", { name: "End", exact: true }).click();
          await expect(memberships).toContainText("Ended");

          await memberships.getByRole("button", { name: "Add membership" }).click();
          await dialog("Add membership").getByRole("button", { name: "Add", exact: true }).click();
          await expect(memberships.getByRole("listitem")).toHaveCount(2);
        });

        await test.step("Then all of it is still there after a reload", async () => {
          await manager.reload();
          await expect(memberships.getByRole("listitem")).toHaveCount(2);
          await expect(memberships.getByRole("listitem").first()).toContainText("Current");
          await expect(memberships.getByRole("listitem").last()).toContainText("Ended");
          await expect(engagements.getByRole("listitem")).toHaveCount(1);
          await expect(engagements.getByRole("listitem")).toContainText("Contractor");
          await manager.goto(`/org/${key}/members`);
          await expect(manager.getByRole("row", { name: new RegExp(person.username) })).toContainText("Member");
        });
      } finally {
        await managerTab.context.close();
      }
    },
  );
});
