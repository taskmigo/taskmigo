import { accepted, expect, refusal, test, type Created, type TicketType } from "#/sdk";
import { colleagues, organizationPeople } from "#/fixtures/people.ts";

const tags = ["@feature/access", "@feature/organizations", "@feature/tickets"];

test.describe("A Project shared between Organizations", { tag: tags }, () => {
  test(
    "An owner invites another Organization, both work on the same Ticket, and the first owner leaves",
    {
      annotation: [
        { type: "requirement", description: "WORKSPACE-AC-0010" },
        { type: "requirement", description: "WORKSPACE-AC-0013" },
        { type: "requirement", description: "WORKSPACE-UI-0012" },
      ],
    },
    async ({ taskmigo }) => {
      test.setTimeout(240_000);
      const { page, api, data } = taskmigo;
      const unique = data.scenarioCode;
      const password = crypto.randomUUID();
      const north = "north-" + unique;
      const south = "south-" + unique;
      const projectKey = "delivery-" + unique;
      const projectName = "Delivery " + unique;
      const titles = {
        created: "Shared " + unique,
        underNorth: "Changed under north " + unique,
        underSouth: "Changed under south " + unique,
      };

      const setPassword = async (id: string) => {
        await page.goto("/instance/users/" + id);
        await page.getByRole("button", { name: "Set password" }).click();
        await page.getByLabel("New password", { exact: true }).fill(password);
        await page.getByLabel("Confirm new password").fill(password);
        await page.getByRole("checkbox", { name: "Temporary password" }).uncheck();
        await page.getByRole("dialog").getByRole("button", { name: "Set password", exact: true }).click();
        await expect(page.getByText("Password set successfully.")).toBeVisible();
      };

      const northTab = await taskmigo.openBrowser();
      const southTab = await taskmigo.openBrowser();
      const memberTab = await taskmigo.openBrowser();
      try {
        const work = await test.step("Given a Project of one Organization with a Ticket", async () => {
          await taskmigo.signIn();
          const { users } = await data.create(organizationPeople);
          const { users: others } = await data.create(colleagues);
          for (const id of [users.administrator.id, users.member.id, others.colleague_ben.id]) {
            await setPassword(id);
          }
          const first = await api.post<Created>("organizations", {
            key: north,
            name: "North " + unique,
            administratorIds: [users.administrator.id],
          });
          const second = await api.post<Created>("organizations", {
            key: south,
            name: "South " + unique,
            administratorIds: [others.colleague_ben.id],
          });
          await northTab.web.signIn({ credentials: { username: users.administrator.username, password } });
          await southTab.web.signIn({ credentials: { username: others.colleague_ben.username, password } });
          await memberTab.web.signIn({ credentials: { username: users.member.username, password } });
          const project = await northTab.api.post<Created>(
            "projects",
            { key: projectKey, name: projectName, administratorIds: [users.member.id] },
            { organizationId: first.id },
          );
          const underNorth = { organizationId: first.id, projectId: project.id };
          const type = await memberTab.api.post<TicketType>(
            "ticket-types",
            { key: "task", name: "Task " + unique, fields: [] },
            underNorth,
          );
          const ticket = await memberTab.api.post<Created>(
            "tickets",
            { ticketTypeId: type.id, title: titles.created, status: "Open", customFields: {} },
            underNorth,
          );

          return {
            north: underNorth,
            south: { organizationId: second.id, projectId: project.id },
            ticketId: ticket.id,
          };
        });

        const address = (organization: string) => `/org/${organization}/project/${projectKey}/tickets/${work.ticketId}`;
        const member = memberTab.page;

        const rename = async (organization: string, from: string, to: string) => {
          await member.goto(address(organization));
          await expect(memberTab.web.ticket.heading(from)).toBeVisible();
          await memberTab.web.ticket.edit.click();
          await memberTab.web.ticket.title.fill(to);
          await memberTab.web.ticket.save.click();
          await expect(memberTab.web.ticket.heading(to)).toBeVisible();
        };

        const openOrganizations = async (organization: string) => {
          await northTab.page.goto(`/org/${organization}/projects`);
          await northTab.page.getByRole("button", { name: "Actions for " + projectName }).click();
          await northTab.page.getByRole("button", { name: "Organizations", exact: true }).click();

          return northTab.page.getByRole("dialog");
        };

        await test.step("When its owner invites the other Organization by its key", async () => {
          const dialog = await openOrganizations(north);
          await dialog.getByRole("textbox", { name: "Organization key" }).fill(south);
          await dialog.getByRole("combobox", { name: "Role" }).click();
          await northTab.page.getByRole("option", { name: "Owner", exact: true }).click();
          await dialog.getByRole("button", { name: "Invite organization" }).click();
          await expect(dialog.getByText("Invited: Owner")).toBeVisible();
        });

        await test.step("And the manager of that one accepts", async () => {
          await southTab.page.goto(`/org/${south}/projects`);
          const accept = southTab.page.getByRole("button", { name: "Accept the invitation to " + projectName });
          await accept.click();
          await expect(accept).toHaveCount(0);
          await expect(southTab.page.getByRole("button", { name: "Actions for " + projectName })).toBeVisible();
        });

        await test.step("Then a person with access changes the same Ticket under both", async () => {
          await rename(north, titles.created, titles.underNorth);
          await rename(south, titles.underNorth, titles.underSouth);
          // The address that was used before the Project was shared still opens it.
          await member.goto(address(north));
          await expect(memberTab.web.ticket.heading(titles.underSouth)).toBeVisible();
          await expect(member).toHaveURL(address(north));
        });

        await test.step("When the first owner leaves", async () => {
          const dialog = await openOrganizations(north);
          await dialog.getByRole("button", { name: "Leave", exact: true }).click();
          await northTab.page.getByRole("alertdialog").getByRole("button", { name: "Leave project" }).click();
          await expect(northTab.page.getByRole("button", { name: "Actions for " + projectName })).toHaveCount(0);
        });

        await test.step("Then the Ticket opens under the second and no longer under the first", async () => {
          await member.goto(address(south));
          await expect(memberTab.web.ticket.heading(titles.underSouth)).toBeVisible();
          const path = "tickets/" + work.ticketId;
          accepted(await memberTab.api.send("GET", path, { params: work.south }));
          expect(await memberTab.api.send("GET", path, { params: work.north })).toMatchObject(refusal(403));
          await member.goto(address(north));
          await expect(member.getByRole("alert").first()).toBeVisible();
          await expect(memberTab.web.ticket.heading(titles.underSouth)).toHaveCount(0);
        });
      } finally {
        await northTab.context.close();
        await southTab.context.close();
        await memberTab.context.close();
      }
    },
  );
});
