import { accepted, expect, test, type Created } from "#/sdk";
import { organizationPeople } from "#/fixtures/people.ts";

const tags = ["@feature/access", "@feature/organizations", "@feature/people"];

test.describe("Representation in a Project", { tag: tags }, () => {
  test(
    "A member without any Organization represents two, gains nothing by it and stops when one leaves",
    {
      annotation: [
        { type: "testcase", description: "PEOPLE-TC-0213:dMJuJPvq" },
        { type: "requirement", description: "USER-AC-0020" },
        { type: "requirement", description: "USER-AC-0022" },
      ],
    },
    async ({ taskmigo }) => {
      test.setTimeout(180_000);
      const { api, data } = taskmigo;
      const unique = data.scenarioCode;
      const password = crypto.randomUUID();
      const managerTab = await taskmigo.openBrowser();
      const personTab = await taskmigo.openBrowser();

      try {
        const { north, west, project, person } =
          await test.step("Given a Project of one Organization to which another one contributes", async () => {
            await taskmigo.signIn();
            const { users } = await data.create(organizationPeople);
            const secret = { data: { password, changeRequired: false } };
            accepted(await api.send("POST", `users/${users.administrator.id}/password`, secret));
            accepted(await api.send("POST", `users/${users.member.id}/password`, secret));
            const organization = async (name: string) => {
              const key = `${name}-${unique}`;
              const { id } = await api.post<Created>("organizations", {
                key,
                name: `${name} ${unique}`,
                administratorIds: [users.administrator.id],
              });

              return { id, key, name: `${name} ${unique}` };
            };
            const north = await organization("north");
            const west = await organization("west");
            await managerTab.web.signIn({ credentials: { username: users.administrator.username, password } });
            const key = `shared-${unique}`;
            const name = `Shared ${unique}`;
            const { id } = await managerTab.api.post<Created>(
              "projects",
              { key, name, administratorIds: [users.administrator.id] },
              { organizationId: north.id },
            );
            // Who manages the Projects of both Organizations adds the other one at once.
            accepted(
              await managerTab.api.send("POST", `projects/${id}/invitations`, {
                params: { organizationId: north.id },
                data: { organizationKey: west.key, role: "CONTRIBUTOR" },
              }),
            );

            return { north, west, project: { key, name }, person: users.member };
          });

        const manager = managerTab.page;
        const members = `/org/${north.key}/project/${project.key}/members`;
        const representation = manager.getByRole("region", { name: "Representation" });
        const memberships = manager.getByRole("region", { name: "Membership" });
        const dialog = (name: string) => manager.getByRole("dialog", { name });

        const represent = async (organization: string) => {
          await representation.getByRole("button", { name: "Add representation" }).click();
          await dialog("Add representation").getByRole("combobox", { name: "Organization" }).click();
          await manager.getByRole("option", { name: new RegExp(`^${organization}`) }).click();
          await dialog("Add representation").getByRole("button", { name: "Add", exact: true }).click();
          await expect(representation).toContainText(organization);
        };

        await test.step("When the manager adds a person as a member who represents both", async () => {
          await manager.goto(members);
          await manager.getByRole("button", { name: "Add person" }).click();
          await manager.getByRole("dialog").getByRole("textbox", { name: "Username" }).fill(person.username);
          await manager.getByRole("button", { name: "Continue" }).click();
          await memberships.getByRole("button", { name: "Add membership" }).click();
          await dialog("Add membership").getByRole("button", { name: "Add", exact: true }).click();
          await represent(north.name);
          await represent(west.name);
          await manager.goto(members);
          await expect(manager.getByRole("row", { name: new RegExp(person.username) })).toContainText(west.name);
        });

        await test.step("Then the person can still open neither Organization", async () => {
          await personTab.web.signIn({ credentials: { username: person.username, password } });

          for (const organization of [north, west]) {
            const answer = await personTab.api.send("GET", "tickets", {
              params: { organizationId: organization.id },
            });
            expect(answer.status).toBe(403);
          }
        });

        await test.step("When the contributing Organization is removed from the Project", async () => {
          await manager.goto(`/org/${north.key}/projects`);
          await manager.getByRole("button", { name: `Actions for ${project.name}` }).click();
          await manager.getByRole("button", { name: "Organizations", exact: true }).click();
          await manager.getByRole("button", { name: `Remove ${west.name}` }).click();
          const question = manager.getByRole("alertdialog");
          await expect(question).toContainText("Members stop representing the organization.");
          await question.getByRole("button", { name: "Remove organization" }).click();
          await expect(question).toBeHidden();
        });

        await test.step("Then the member stays, the representation ends today and it is no longer offered", async () => {
          await manager.goto(members);
          await manager.getByRole("link", { name: "Milo Adler" }).locator("visible=true").click();
          await expect(memberships.getByRole("listitem")).toContainText("Current");
          const ended = representation.getByRole("listitem").filter({ hasText: west.name });
          await expect(ended).toContainText(" to ");
          await representation.getByRole("button", { name: "Add representation" }).click();
          await dialog("Add representation").getByRole("combobox", { name: "Organization" }).click();
          await expect(manager.getByRole("option")).toHaveCount(1);
          await expect(manager.getByRole("option")).toContainText(north.name);
        });
      } finally {
        await personTab.context.close();
        await managerTab.context.close();
      }
    },
  );
});
