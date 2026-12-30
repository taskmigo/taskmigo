import { accepted, expect, test, type Created, type Taskmigo, type Ticket, type TicketType } from "#/sdk";
import { organizationPeople } from "#/fixtures/people.ts";

const tags = ["@feature/organizations", "@feature/ticket-fields", "@feature/ticket-types", "@feature/tickets"];

/**
 * Creates an Organization with one Project, whose only administrator is the given person. The Project is created by
 * `creator`, who has to be allowed to do that in the Organization.
 */
async function createProject(
  taskmigo: Taskmigo,
  administratorId: string,
  memberId: string,
  creator: (organizationId: string) => Promise<Taskmigo["api"]> = async () => taskmigo.api,
) {
  const unique = taskmigo.data.scenarioCode;
  const key = "projects-" + unique;
  const organization = await taskmigo.api.post<Created>("organizations", {
    key,
    name: "Projects " + unique,
    administratorIds: [administratorId],
  });
  const projectKey = "web-" + unique;
  const api = await creator(organization.id);
  const project = await api.post<Created>(
    "projects",
    { key: projectKey, name: "Web " + unique, administratorIds: [memberId] },
    { organizationId: organization.id },
  );

  return {
    organization: { organizationId: organization.id },
    project: { organizationId: organization.id, projectId: project.id },
    projectId: project.id,
    organizationPath: `/org/${key}`,
    projectPath: `/org/${key}/project/${projectKey}`,
    name: "Web " + unique,
  };
}

test.describe("Work of a Project", { tag: tags }, () => {
  test(
    "A person works in a Project of their Organization Administrator, which only reads while it is archived",
    {
      annotation: [
        { type: "testcase", description: "WORKSPACE-TC-0281:x9ZsT_5l" },
        { type: "requirement", description: "WORKSPACE-FR-0002" },
        { type: "requirement", description: "WORKSPACE-AC-0005" },
      ],
    },
    async ({ taskmigo }) => {
      test.setTimeout(180_000);
      const { page, data } = taskmigo;
      const unique = data.scenarioCode;
      const password = crypto.randomUUID();
      const typeName = "Task " + unique;
      const title = "Project work " + unique;

      const setPassword = async (id: string) => {
        await page.goto("/instance/users/" + id);
        await page.getByRole("button", { name: "Set password" }).click();
        await page.getByLabel("New password", { exact: true }).fill(password);
        await page.getByLabel("Confirm new password").fill(password);
        await page.getByRole("checkbox", { name: "Temporary password" }).uncheck();
        await page.getByRole("dialog").getByRole("button", { name: "Set password", exact: true }).click();
        await expect(page.getByText("Password set successfully.")).toBeVisible();
      };

      const memberTab = await taskmigo.openBrowser();
      const administratorTab = await taskmigo.openBrowser();
      try {
        const { users, work } = await test.step("Given a Project that was created for a person", async () => {
          await taskmigo.signIn();
          const { users } = await data.create(organizationPeople);
          await setPassword(users.member.id);
          await setPassword(users.administrator.id);
          const work = await createProject(taskmigo, users.administrator.id, users.member.id, async () => {
            await administratorTab.web.signIn({
              credentials: { username: users.administrator.username, password },
            });

            return administratorTab.api;
          });

          return { users, work };
        });
        const member = memberTab.page;

        const ticket = await test.step("When the person registers a Type in it and creates a Ticket", async () => {
          await memberTab.web.signIn({ credentials: { username: users.member.username, password } });
          await member.goto(work.projectPath + "/ticket-types");
          await memberTab.web.ticketType.create.click();
          await memberTab.web.ticketType.key.fill("task");
          await memberTab.web.ticketType.name.fill(typeName);
          await memberTab.web.ticketType.create.click();
          await expect(member).toHaveURL(new RegExp(work.projectPath + "/ticket-types/[^/]+$"));

          await member.goto(work.projectPath + "/tickets/new");
          await memberTab.web.newTicket.type.click();
          await member.getByRole("option", { name: typeName, exact: true }).click();
          await memberTab.web.newTicket.title.fill(title);
          await memberTab.web.newTicket.status.fill("Open");
          await memberTab.web.newTicket.create.click();
          await expect(member).toHaveURL(work.projectPath + "/tickets");
          const [ticket] = await memberTab.api.get<Ticket[]>("tickets", work.project);

          return ticket!;
        });

        const detail = `${work.projectPath}/tickets/${ticket.id}`;
        const setArchived = async (operation: "archive" | "restore") =>
          accepted(
            await administratorTab.api.send("POST", `projects/${work.projectId}/${operation}`, {
              params: work.organization,
            }),
          );

        await test.step("And the Project is archived", async () => {
          await setArchived("archive");
        });

        await test.step("Then the person can only read the Ticket", async () => {
          await member.goto(detail);
          await expect(memberTab.web.ticket.heading(title)).toBeVisible();
          await expect(member.getByText("This project is archived. It is read-only.")).toBeVisible();
          await expect(memberTab.web.ticket.edit).toHaveCount(0);
        });

        await test.step("And after restoring it they can change it", async () => {
          await setArchived("restore");
          await member.reload();
          await memberTab.web.ticket.edit.click();
          await memberTab.web.ticket.title.fill(title + " again");
          await memberTab.web.ticket.save.click();
          await expect(memberTab.web.ticket.heading(title + " again")).toBeVisible();
        });
      } finally {
        await memberTab.context.close();
        await administratorTab.context.close();
      }
    },
  );

  test(
    "The pages of a Project stay in it, also beside its Organization in another tab",
    {
      annotation: [
        { type: "testcase", description: "WORKSPACE-TC-0276:kEZxhZ6T" },
        { type: "testcase", description: "WORKSPACE-TC-0277:ARgYg_F6" },
        { type: "requirement", description: "WORKSPACE-FR-0001" },
        { type: "requirement", description: "WORKSPACE-BR-0002" },
      ],
    },
    async ({ taskmigo }) => {
      test.setTimeout(150_000);
      const { page, api, data, web } = taskmigo;
      const { ticket } = web;
      const unique = data.scenarioCode;
      const typeName = "Task " + unique;
      const projectTitle = "In the Project " + unique;
      const organizationTitle = "In the Organization " + unique;

      const work = await test.step("Given an Organization and its Project with a Type each", async () => {
        await taskmigo.signIn();
        const { users } = await data.create(organizationPeople);
        const work = await createProject(taskmigo, users.administrator.id, users.member.id);
        for (const scope of [work.organization, work.project]) {
          await api.post<TicketType>("ticket-types", { key: "task", name: typeName, fields: [] }, scope);
        }

        return work;
      });

      const list = work.projectPath + "/tickets";
      const create = async (tab: Taskmigo, path: string, title: string) => {
        await tab.page.goto(path + "/tickets");
        await tab.page.getByRole("link", { name: "Create ticket" }).click();
        await expect(tab.page).toHaveURL(path + "/tickets/new");
        await tab.web.newTicket.type.click();
        await tab.page.getByRole("option", { name: typeName, exact: true }).click();
        await tab.web.newTicket.title.fill(title);
        await tab.web.newTicket.status.fill("Open");
        await tab.web.newTicket.create.click();
        await expect(tab.page).toHaveURL(path + "/tickets");
      };

      await test.step("When a Ticket is created in the Project", async () => {
        await create(taskmigo, work.projectPath, projectTitle);
      });

      await test.step("Then links, breadcrumbs, Back, Forward and a reload stay in the Project", async () => {
        await page.getByRole("link", { name: projectTitle, exact: true }).click();
        await expect(page).toHaveURL(new RegExp(list + "/[^/]+$"));
        await expect(ticket.heading(projectTitle)).toBeVisible();
        await ticket.breadcrumb.getByRole("link", { name: "Tickets" }).click();
        await expect(page).toHaveURL(list);
        await page.goBack();
        await expect(ticket.heading(projectTitle)).toBeVisible();
        await page.goForward();
        await expect(page).toHaveURL(list);
        await page.reload();
        await expect(page).toHaveURL(list);
        await expect(page.getByRole("button", { name: "Project: " + work.name })).toBeVisible();
      });

      await test.step("And so do the pages of Types and Fields, which its settings open", async () => {
        for (const [name, path] of [
          ["Ticket types", "/ticket-types"],
          ["Ticket fields", "/ticket-fields"],
        ] as const) {
          await page.getByRole("link", { name: "Project settings", exact: true }).click();
          await expect(page).toHaveURL(work.projectPath + "/settings");
          await page
            .getByRole("main")
            .getByRole("link", { name: new RegExp("^" + name) })
            .click();
          await expect(page).toHaveURL(work.projectPath + path);
          await page.reload();
          await expect(page).toHaveURL(work.projectPath + path);
        }
      });

      await test.step("When a second tab creates a Ticket in the Organization", async () => {
        const second = await taskmigo.openTab();
        await create(second, work.organizationPath, organizationTitle);
        await second.page.close();
      });

      await test.step("Then each Ticket is found only where it was entered", async () => {
        const titles = async (scope: Record<string, string>) =>
          (await api.get<Ticket[]>("tickets", scope)).map((item) => item.title);
        expect(await titles(work.project)).toEqual([projectTitle]);
        expect(await titles(work.organization)).toEqual([organizationTitle]);
        await page.goto(list);
        await expect(page.getByRole("link", { name: projectTitle, exact: true })).toBeVisible();
        await expect(page.getByRole("link", { name: organizationTitle, exact: true })).toHaveCount(0);
      });
    },
  );
});
