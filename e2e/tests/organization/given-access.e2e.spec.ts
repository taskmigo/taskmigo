import type { BrowserContext, Page } from "@playwright/test";

import { expect, test } from "#/sdk";
import { taskmigoConfigFromEnvironment } from "../../sdk/config.js";

test.describe("Given access", () => {
  test(
    "A person can do exactly what a new Role with new rules allows in the Organization",
    {
      annotation: [
        { type: "testcase", description: "ACCESS-TC-0177:CulG9VJk" },
        { type: "requirement", description: "AUTHORIZATION-UI-0006" },
      ],
    },
    async ({ taskmigo, browser }) => {
      test.setTimeout(180_000);
      const config = taskmigoConfigFromEnvironment();
      const { page, api } = taskmigo;
      const unique = crypto.randomUUID().slice(0, 8);
      const password = crypto.randomUUID();
      const title = "Given access E2E " + unique;
      const code = "read_tickets_" + unique;
      const url = (path: string) => new URL("v0/" + path, api.browserApiBaseUrl).href;
      const headers = { Origin: config.appUrl.origin };

      /** Creates a person who can sign in. */
      const person = async (kind: string) => {
        const username = kind + "_" + unique;
        const created = await api.v0.users.create({ username, firstName: kind, lastName: unique });
        await page.goto("/team/people/" + created.data.id);
        await page.getByRole("button", { name: "Set password" }).click();
        await page.getByLabel("New password", { exact: true }).fill(password);
        await page.getByLabel("Confirm new password").fill(password);
        await page.getByRole("checkbox", { name: "Temporary password" }).uncheck();
        await page.getByRole("dialog").getByRole("button", { name: "Set password", exact: true }).click();
        await expect(page.getByText("Password set successfully.")).toBeVisible();

        return { id: created.data.id, username };
      };

      const signIn = async (context: BrowserContext, username: string): Promise<Page> => {
        const visitor = await context.newPage();
        await visitor.goto("/overview");
        await visitor.getByLabel("Username").fill(username);
        await visitor.getByLabel("Password", { exact: true }).fill(password);
        await visitor.getByRole("button", { name: "Sign in", exact: true }).click();
        await expect(visitor).toHaveURL(new URL("/overview", config.appUrl).href);

        return visitor;
      };

      const administratorContext = await browser.newContext({ baseURL: config.appUrl.href });
      const memberContext = await browser.newContext({ baseURL: config.appUrl.href });
      try {
        const { organization, member } = await test.step("Given an Organization and somebody outside it", async () => {
          await taskmigo.signIn();
          const administrator = await person("administrator");
          // Adding a person to an Organization needs the permission to list People, which belongs to the Instance.
          const roles = await api.request.get(url("roles"), { params: { filterBy: 'object.code == "administrator"' } });
          const granted = await api.request.patch(url("users/" + administrator.id), {
            headers,
            data: { roleIds: [(await roles.json()).data[0].id] },
          });
          expect(granted.status()).toBe(200);
          const member = await person("member");
          const created = await api.request.post(url("organizations"), {
            headers,
            data: { key: "access-" + unique, name: "Access " + unique, administratorIds: [administrator.id] },
          });
          expect(created.status()).toBe(201);

          return {
            organization: (await created.json()).data.id as string,
            member: { ...member, administrator: administrator.username },
          };
        });

        const inOrganization = (path: string) => path + "?organization=" + organization;
        const scoped = (path: string) => url(path + "?organizationId=" + organization);
        const administrator = await signIn(administratorContext, member.administrator);
        const visitor = await signIn(memberContext, member.username);

        await test.step("And a Ticket that the person cannot read", async () => {
          const type = await administratorContext.request.post(scoped("ticket-types"), {
            headers,
            data: { key: "task", name: "Task", fields: [] },
          });
          expect(type.status()).toBe(201);
          const ticket = await administratorContext.request.post(scoped("tickets"), {
            headers,
            data: { ticketTypeId: (await type.json()).data.id, title, status: "Open", customFields: {} },
          });
          expect(ticket.status()).toBe(201);
          const refused = await memberContext.request.get(scoped("tickets"));
          expect(refused.status()).toBe(403);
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
          const created = await memberContext.request.post(scoped("tickets"), {
            headers,
            data: { ticketTypeId: crypto.randomUUID(), title: title + " refused", status: "Open", customFields: {} },
          });
          expect(created.status()).toBe(403);
          expect((await memberContext.request.get(scoped("ticket-types"))).status()).toBe(403);
          expect((await memberContext.request.get(url("tickets"))).status()).toBe(403);
        });
      } finally {
        await administratorContext.close();
        await memberContext.close();
      }
    },
  );
});
