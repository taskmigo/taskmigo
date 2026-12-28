import { expect, refusal, test, type TicketType } from "#/sdk";

test.describe("Given access", () => {
  test(
    "A person can do exactly what a new Role with new rules allows in the Organization",
    {
      annotation: [
        { type: "testcase", description: "ACCESS-TC-0177:CulG9VJk" },
        { type: "requirement", description: "AUTHORIZATION-UI-0006" },
      ],
    },
    async ({ taskmigo }) => {
      test.setTimeout(180_000);
      const { page, api } = taskmigo;
      const unique = crypto.randomUUID().slice(0, 8);
      const password = crypto.randomUUID();
      const title = "Given access E2E " + unique;
      const code = "read_tickets_" + unique;

      /** Creates a person who can sign in. */
      const person = async (kind: string) => {
        const username = kind + "_" + unique;
        const { id } = await api.post<{ id: string }>("users", { username, firstName: kind, lastName: unique });
        await page.goto("/team/people/" + id);
        await page.getByRole("button", { name: "Set password" }).click();
        await page.getByLabel("New password", { exact: true }).fill(password);
        await page.getByLabel("Confirm new password").fill(password);
        await page.getByRole("checkbox", { name: "Temporary password" }).uncheck();
        await page.getByRole("dialog").getByRole("button", { name: "Set password", exact: true }).click();
        await expect(page.getByText("Password set successfully.")).toBeVisible();

        return { id, username };
      };

      const administratorTab = await taskmigo.openBrowser();
      const memberTab = await taskmigo.openBrowser();
      try {
        const { organization, member } = await test.step("Given an Organization and somebody outside it", async () => {
          await taskmigo.signIn();
          const administrator = await person("administrator");
          // Adding a person to an Organization needs the permission to list People, which belongs to the Instance.
          const [role] = await api.get<{ id: string }[]>("roles", { filterBy: 'object.code == "administrator"' });
          await api.patch("users/" + administrator.id, { roleIds: [role!.id] });
          const member = await person("member");
          const { id } = await api.post<{ id: string }>("organizations", {
            key: "access-" + unique,
            name: "Access " + unique,
            administratorIds: [administrator.id],
          });

          return { organization: id, member: { ...member, administrator: administrator.username } };
        });

        const inOrganization = (path: string) => path + "?organization=" + organization;
        const scoped = (path: string) => path + "?organizationId=" + organization;
        await administratorTab.web.signInTo("/overview", { username: member.administrator, password });
        await memberTab.web.signInTo("/overview", { username: member.username, password });
        const administrator = administratorTab.page;
        const visitor = memberTab.page;

        await test.step("And a Ticket that the person cannot read", async () => {
          const type = await administratorTab.api.post<TicketType>(scoped("ticket-types"), {
            key: "task",
            name: "Task",
            fields: [],
          });
          await administratorTab.api.post(scoped("tickets"), {
            ticketTypeId: type.id,
            title,
            status: "Open",
            customFields: {},
          });
          expect(await memberTab.api.send("GET", scoped("tickets"))).toMatchObject(refusal(403));
        });

        await test.step("When the administrator adds rules to read Tickets, and a Role with them", async () => {
          for (const scope of ["Request", "Object"]) {
            await administrator.goto(inOrganization("/work/access/rules/new"));
            await administrator.getByLabel(/^Code/).fill(code + "_" + scope.toLowerCase());
            await administrator.getByRole("combobox", { name: "Scope" }).click();
            await administrator.getByRole("option", { name: scope, exact: true }).click();
            await administrator.getByRole("textbox", { name: "API path" }).fill("/api/v0/tickets(/[^/]+)?");
            await administrator
              .getByRole("textbox", { name: "Condition" })
              .fill(scope === "Request" ? "return true;" : "true");
            await administrator.getByRole("button", { name: "Add access rule" }).click();
            await expect(administrator).toHaveURL(/\/work\/access\/rules\?organization=/);
          }

          await administrator.goto(inOrganization("/work/access/roles/new"));
          await administrator.getByLabel(/^Name/).fill("Readers " + unique);
          await administrator.getByLabel(/^Code/).fill(code);
          await administrator.getByRole("button", { name: "Add statements" }).click();
          const picker = administrator.getByRole("dialog");
          for (const scope of ["request", "object"]) {
            await picker.getByRole("textbox").fill(code + "_" + scope);
            await picker.getByRole("checkbox", { name: new RegExp(code + "_" + scope) }).check();
          }
          await picker.getByRole("button", { name: "Done", exact: true }).click();
          await administrator.getByRole("button", { name: "Add role", exact: true }).click();
          await expect(administrator).toHaveURL(/\/work\/access\/roles\?organization=/);
        });

        await test.step("And gives the Role to the person", async () => {
          await administrator.goto(inOrganization("/work/access/people"));
          await administrator.getByRole("button", { name: "Add person" }).click();
          const people = administrator.getByRole("dialog");
          await people.getByRole("textbox").fill(member.username);
          await people.getByRole("checkbox", { name: new RegExp(member.username) }).check();
          await people.getByRole("button", { name: "Done", exact: true }).click();
          await administrator.getByRole("button", { name: "Add roles" }).click();
          const roles = administrator.getByRole("dialog");
          await roles.getByRole("textbox").fill(code);
          await roles.getByRole("checkbox", { name: new RegExp("Readers " + unique) }).check();
          await roles.getByRole("button", { name: "Done", exact: true }).click();
          await administrator.getByRole("button", { name: "Save changes" }).click();
          await administrator.getByRole("dialog").getByRole("button", { name: "Confirm and save" }).click();
          await expect(administrator).toHaveURL(/\/work\/access\/people\?organization=/);
        });

        await test.step("Then the person reads the Tickets of the Organization", async () => {
          await visitor.goto(inOrganization("/work/tickets"));
          await expect(visitor.getByRole("link", { name: title, exact: true })).toBeVisible();
        });

        await test.step("And can neither add one, nor read the Ticket Types or the default Organization", async () => {
          const created = await memberTab.api.send("POST", scoped("tickets"), {
            data: { ticketTypeId: crypto.randomUUID(), title: title + " refused", status: "Open", customFields: {} },
          });
          expect(created).toMatchObject(refusal(403));
          expect(await memberTab.api.send("GET", scoped("ticket-types"))).toMatchObject(refusal(403));
          expect(await memberTab.api.send("GET", "tickets")).toMatchObject(refusal(403));
        });
      } finally {
        await administratorTab.context.close();
        await memberTab.context.close();
      }
    },
  );
});
