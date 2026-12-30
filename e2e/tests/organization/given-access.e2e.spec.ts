import { expect, refusal, test, unknownId, type Created, type TicketType } from "#/sdk";
import { organizationPeople } from "#/fixtures/people.ts";

test.describe("Given access", { tag: ["@feature/access", "@feature/organizations"] }, () => {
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
      const { page, api, data } = taskmigo;
      const unique = data.scenarioCode;
      const password = crypto.randomUUID();
      const title = "Given access " + unique;
      const code = "read_tickets_" + unique;

      const setPassword = async (id: string) => {
        await page.goto("/instance/users/" + id);
        await page.getByRole("button", { name: "Set password" }).click();
        await page.getByLabel("New password", { exact: true }).fill(password);
        await page.getByLabel("Confirm new password").fill(password);
        await page.getByRole("checkbox", { name: "Temporary password" }).uncheck();
        await page.getByRole("dialog").getByRole("button", { name: "Set password", exact: true }).click();
        await expect(page.getByText("Password set successfully.")).toBeVisible();
      };

      const administratorTab = await taskmigo.openBrowser();
      const memberTab = await taskmigo.openBrowser();
      try {
        const { organization, key, users } =
          await test.step("Given an Organization and somebody outside it", async () => {
            await taskmigo.signIn();
            const { users } = await data.create(organizationPeople);
            await setPassword(users.administrator.id);
            await setPassword(users.member.id);
            // Adding a person to an Organization needs the permission to list People, which belongs to the Instance.
            const [role] = await api.get<{ id: string }[]>("roles", { filterBy: 'object.code == "administrator"' });
            await api.patch("users/" + users.administrator.id, { roleIds: [role!.id] });
            const { id } = await api.post<Created>("organizations", {
              key: "access-" + unique,
              name: "Access " + unique,
              administratorIds: [users.administrator.id],
            });

            return { organization: id, key: "access-" + unique, users };
          });

        const inOrganization = (path: string) => `/org/${key}${path}`;
        const params = { organizationId: organization };
        const administrator = administratorTab.page;
        const visitor = memberTab.page;

        await test.step("And a Ticket that the person cannot read", async () => {
          await administratorTab.web.signIn({ credentials: { username: users.administrator.username, password } });
          await memberTab.web.signIn({ credentials: { username: users.member.username, password } });
          const type = await administratorTab.api.post<TicketType>(
            "ticket-types",
            { key: "task", name: "Task", fields: [] },
            params,
          );
          await administratorTab.api.post("tickets", { ticketTypeId: type.id, title, status: "Open" }, params);
          expect(await memberTab.api.send("GET", "tickets", { params })).toMatchObject(refusal(403));
        });

        await test.step("When the administrator adds rules to read Tickets, and a Role with them", async () => {
          // The rules for the operations let the person read Tickets; the UI rule shows them the Tickets page.
          for (const scope of ["Request", "Object", "UI"]) {
            await administrator.goto(inOrganization("/access-rules/new"));
            await administrator.getByLabel(/^Code/).fill(code + "_" + scope.toLowerCase());
            await administrator.getByRole("combobox", { name: "Scope" }).click();
            await administrator.getByRole("option", { name: scope, exact: true }).click();
            if (scope === "UI") {
              await administrator.getByRole("textbox", { name: "Resource" }).fill("tickets.page");
            } else {
              await administrator.getByRole("textbox", { name: "API path" }).fill("/api/v0/tickets(/[^/]+)?");
            }
            await administrator
              .getByRole("textbox", { name: "Condition" })
              .fill(scope === "Object" ? "true" : "return true;");
            await administrator.getByRole("button", { name: "Add access rule" }).click();
            await expect(administrator).toHaveURL(/\/org\/access-[^/]+\/access-rules$/);
          }

          await administrator.goto(inOrganization("/roles/new"));
          await administrator.getByLabel(/^Name/).fill("Readers " + unique);
          await administrator.getByLabel(/^Code/).fill(code);
          await administrator.getByRole("button", { name: "Add statements" }).click();
          const picker = administrator.getByRole("dialog");
          for (const scope of ["request", "object", "ui"]) {
            await picker.getByRole("searchbox").fill(code + "_" + scope);
            await picker.getByRole("checkbox", { name: new RegExp(code + "_" + scope) }).check();
          }
          await picker.getByRole("button", { name: "Done", exact: true }).click();
          await administrator.getByRole("button", { name: "Add role", exact: true }).click();
          await expect(administrator).toHaveURL(/\/org\/access-[^/]+\/roles$/);
        });

        await test.step("And gives the Role to the person", async () => {
          await administrator.goto(inOrganization("/members"));
          await administrator.getByRole("button", { name: "Add person" }).click();
          const people = administrator.getByRole("dialog");
          await people.getByRole("searchbox").fill(users.member.username);
          await people.getByRole("checkbox", { name: new RegExp(users.member.username) }).check();
          await people.getByRole("button", { name: "Done", exact: true }).click();
          await administrator.getByRole("button", { name: "Add roles" }).click();
          const roles = administrator.getByRole("dialog");
          await roles.getByRole("searchbox").fill(code);
          await roles.getByRole("checkbox", { name: new RegExp("Readers " + unique) }).check();
          await roles.getByRole("button", { name: "Done", exact: true }).click();
          await administrator.getByRole("button", { name: "Save changes" }).click();
          await administrator.getByRole("dialog").getByRole("button", { name: "Confirm and save" }).click();
          await expect(administrator).toHaveURL(/\/org\/access-[^/]+\/members$/);
        });

        await test.step("Then the person reads the Tickets of the Organization", async () => {
          await visitor.goto(inOrganization("/tickets"));
          await expect(visitor.getByRole("link", { name: title, exact: true })).toBeVisible();
        });

        await test.step("And can neither add one, nor read the Ticket Types or the default Organization", async () => {
          const created = await memberTab.api.send("POST", "tickets", {
            params,
            data: { ticketTypeId: unknownId, title: title + " refused", status: "Open", customFields: {} },
          });
          expect(created).toMatchObject(refusal(403));
          expect(await memberTab.api.send("GET", "ticket-types", { params })).toMatchObject(refusal(403));
          expect(await memberTab.api.send("GET", "tickets")).toMatchObject(refusal(403));
        });
      } finally {
        await administratorTab.context.close();
        await memberTab.context.close();
      }
    },
  );
});
