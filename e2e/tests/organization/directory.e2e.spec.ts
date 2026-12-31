import { accepted, expect, test, type Created } from "#/sdk";
import { organizationPeople } from "#/fixtures/people.ts";

const tags = ["@feature/access", "@feature/organizations", "@feature/people"];

test.describe("The directory of an Organization", { tag: tags }, () => {
  test(
    "A manager of a parent Organization finds a contractor of a child's Project once, as Indirect",
    {
      annotation: [
        { type: "testcase", description: "WORKSPACE-TC-0359:_y6rMisk" },
        { type: "requirement", description: "WORKSPACE-FR-0008" },
        { type: "requirement", description: "WORKSPACE-UI-0013" },
      ],
    },
    async ({ taskmigo }) => {
      const { api, data } = taskmigo;
      const unique = data.scenarioCode;
      const password = crypto.randomUUID();
      const key = "group-" + unique;
      const childName = "Studio " + unique;
      const managerTab = await taskmigo.openBrowser();

      try {
        const contractor = await test.step("Given a contractor of a Project of a child Organization", async () => {
          await taskmigo.signIn();
          const { users } = await data.create(organizationPeople);
          const secret = { data: { password, changeRequired: false } };
          accepted(await api.send("POST", `users/${users.administrator.id}/password`, secret));
          const administratorIds = [users.administrator.id];
          const parent = await api.post<Created>("organizations", {
            key,
            name: "Group " + unique,
            administratorIds,
          });
          const child = await api.post<Created>("organizations", {
            key: "studio-" + unique,
            name: childName,
            parentId: parent.id,
            administratorIds,
          });
          await managerTab.web.signIn({ credentials: { username: users.administrator.username, password } });
          const project = await managerTab.api.post<Created>(
            "projects",
            {
              key: "site-" + unique,
              name: "Site " + unique,
              administratorIds: [users.administrator.id, users.member.id],
            },
            { organizationId: child.id },
          );
          accepted(
            await managerTab.api.send("POST", `project-members/${users.member.id}/memberships`, {
              data: { startDate: new Date().toISOString().slice(0, 10) },
              params: { organizationId: child.id, projectId: project.id },
            }),
          );
          accepted(
            await managerTab.api.send("POST", `organization-people/${users.member.id}/engagements`, {
              data: { type: "CONTRACTOR", startDate: new Date().toISOString().slice(0, 10) },
              params: { organizationId: child.id },
            }),
          );

          return users.member;
        });

        const manager = managerTab.page;
        const includeBelow = manager.getByRole("switch", { name: "Include organizations below" });
        const found = manager.getByRole("row", { name: new RegExp(contractor.username) });
        const expectFoundOnce = async () => {
          await expect(found).toHaveCount(1);
          await expect(found).toContainText("Indirect");
          await expect(found).toContainText("Contractor" + childName);
          await expect(found).toContainText("Project member");
        };

        await test.step("When the manager opens the directory of the parent", async () => {
          await manager.goto(`/org/${key}/directory`);
          await manager.getByRole("searchbox", { name: "Search by name or username" }).fill(contractor.username);
          await expect(manager.getByText("Nothing matches.")).toBeVisible();
        });

        await test.step("And includes the Organizations below", async () => {
          await includeBelow.check();
        });

        await test.step("Then the contractor is there once, as Indirect with the source", expectFoundOnce);

        await test.step("And the same after a reload", async () => {
          await manager.reload();
          await includeBelow.check();
          await manager.getByRole("searchbox", { name: "Search by name or username" }).fill(contractor.username);
          await expectFoundOnce();
        });
      } finally {
        await managerTab.context.close();
      }
    },
  );
});
