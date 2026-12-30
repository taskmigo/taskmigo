import { accepted, expect, refusal, test, type Created, type Taskmigo, type TicketField, type TicketType } from "#/sdk";
import { colleagues, organizationPeople } from "#/fixtures/people.ts";

test.describe("UI access", { tag: ["@feature/access", "@feature/tickets"] }, () => {
  test(
    "Two people who may call the same operations see different actions on one Ticket until the difference is revoked",
    {
      annotation: [
        { type: "testcase", description: "ACCESS-TC-0190:Gty8tfkt" },
        { type: "requirement", description: "AUTHORIZATION-AC-0025" },
        { type: "requirement", description: "AUTHORIZATION-AC-0026" },
        { type: "requirement", description: "AUTHORIZATION-FR-0021" },
        { type: "requirement", description: "AUTHORIZATION-FR-0022" },
      ],
    },
    async ({ taskmigo }) => {
      test.setTimeout(180_000);
      const { page, api, data } = taskmigo;
      const unique = data.scenarioCode;
      const password = crypto.randomUUID();
      const title = "UI access " + unique;

      const setPassword = async (id: string) => {
        await page.goto("/instance/users/" + id);
        await page.getByRole("button", { name: "Set password" }).click();
        await page.getByLabel("New password", { exact: true }).fill(password);
        await page.getByLabel("Confirm new password").fill(password);
        await page.getByRole("checkbox", { name: "Temporary password" }).uncheck();
        await page.getByRole("dialog").getByRole("button", { name: "Set password", exact: true }).click();
        await expect(page.getByText("Password set successfully.")).toBeVisible();
      };

      const firstTab = await taskmigo.openBrowser();
      const secondTab = await taskmigo.openBrowser();
      try {
        const given = await test.step("Given an Organization with a Ticket and two people", async () => {
          await taskmigo.signIn();
          const { administrator } = (await data.create(organizationPeople)).users;
          const { colleague_ben: ben, colleague_clara: clara } = (await data.create(colleagues)).users;
          await setPassword(ben.id);
          await setPassword(clara.id);
          const organization = await api.post<Created>("organizations", {
            key: "ui-" + unique,
            name: "UI " + unique,
            administratorIds: [administrator.id],
          });
          const params = { organizationId: organization.id };
          const field = await api.post<TicketField>(
            "ticket-fields",
            { key: "salary", labels: { en: "Salary" }, dataType: "NUMBER" },
            params,
          );
          const type = await api.post<TicketType>(
            "ticket-types",
            { key: "task", name: "Task", fields: [{ fieldId: field.id, required: false, constraints: {} }] },
            params,
          );
          const ticket = await api.post<Created>(
            "tickets",
            { ticketTypeId: type.id, title, status: "Open", customFields: { salary: 4100 } },
            params,
          );

          return { params, key: "ui-" + unique, ticketId: ticket.id, first: ben, second: clara };
        });

        const { params, key, ticketId, first, second } = given;
        const path = "tickets/" + ticketId;
        const address = `/org/${key}/${path}`;

        const statement = async (code: string, rest: object) =>
          (
            await api.post<Created>(
              "statements",
              { code: `${code}_${unique}`, policy: "return true;", ...rest },
              params,
            )
          ).id;
        // Listing Tickets is what opens the Organization to a person; a change is made to one Ticket.
        const operation = (scope: "request" | "object", method: "GET" | "PATCH") =>
          statement(`ticket_${method.toLowerCase()}_${scope}`, {
            effect: "allow",
            scope,
            target: { api: { method, path: method === "GET" ? "/api/v0/tickets(/[^/]+)?" : "/api/v0/tickets/[^/]+" } },
            ...(scope === "object" && { policy: "true" }),
          });
        const part = (code: string, effect: "allow" | "deny", resource: string) =>
          statement(code, { effect, scope: "ui", target: { ui: { resource } } });
        const role = async (code: string, statementIds: string[]) => {
          const { id } = await api.post<Created>("roles", { code: `${code}_${unique}`, displayName: code }, params);
          await api.patch(`roles/${id}/statements`, { statementIds }, params);

          return id;
        };
        const give = (userId: string, roleIds: string[]) => api.patch("grants/users/" + userId, { roleIds }, params);
        const edit = (tab: Taskmigo) => tab.page.getByRole("button", { name: "Edit ticket" });
        const save = (tab: Taskmigo, status: string) => tab.api.send("PATCH", path, { data: { status }, params });

        const roles = await test.step("And both may read the Ticket and see the same parts of it", async () => {
          const reader = await role("reader", [
            await operation("request", "GET"),
            await operation("object", "GET"),
            await part("tickets_page", "allow", "tickets.page"),
            await part("ticket_fields", "allow", "tickets.detail.custom-fields.*"),
            await part("ticket_edit", "allow", "tickets.detail.actions.edit"),
          ]);
          const withoutEdit = await role("without_edit", [
            await part("hide_edit", "deny", "tickets.detail.actions.edit"),
          ]);
          await give(first.id, [reader]);
          await give(second.id, [reader, withoutEdit]);
          await firstTab.web.signIn({ credentials: { username: first.username, password } });
          await secondTab.web.signIn({ credentials: { username: second.username, password } });

          return { reader, withoutEdit };
        });

        await test.step("When both open the Ticket", async () => {
          await firstTab.page.goto(address);
          await secondTab.page.goto(address);
        });

        await test.step("Then only one sees the action, and seeing it lets neither save", async () => {
          await expect(edit(firstTab)).toBeVisible();
          await expect(secondTab.page.getByRole("heading", { level: 1, name: title })).toBeVisible();
          await expect(secondTab.page.getByText("Salary", { exact: true })).toBeVisible();
          await expect(edit(secondTab)).toHaveCount(0);
          expect(await save(firstTab, "Refused")).toMatchObject(refusal(403));
          expect(await save(secondTab, "Refused")).toMatchObject(refusal(403));
        });

        await test.step("When both may also change the Ticket", async () => {
          const writer = await role("writer", [
            await operation("request", "PATCH"),
            await operation("object", "PATCH"),
          ]);
          await give(first.id, [roles.reader, writer]);
          await give(second.id, [roles.reader, roles.withoutEdit, writer]);
          accepted(await save(firstTab, "In progress"));
        });

        await test.step("Then the operation answers both the same, though one still has no action", async () => {
          accepted(await save(secondTab, "Done"));
          await secondTab.page.reload();
          await expect(secondTab.page.getByRole("heading", { level: 1, name: title })).toBeVisible();
          await expect(edit(secondTab)).toHaveCount(0);
        });

        await test.step("When the Deny is taken away", async () => {
          await api.patch(`roles/${roles.withoutEdit}/statements`, { statementIds: [] }, params);
          await secondTab.page.reload();
        });

        await test.step("Then the person sees the action without a new release or restart", async () => {
          await expect(edit(secondTab)).toBeVisible();
        });
      } finally {
        await firstTab.context.close();
        await secondTab.context.close();
      }
    },
  );

  test(
    "A revoked UI grant is gone on return to the window, after a change and on the next page of another tab",
    {
      annotation: [
        { type: "testcase", description: "ACCESS-TC-0194:FG6HxJ1a" },
        { type: "requirement", description: "AUTHORIZATION-FR-0021" },
      ],
    },
    async ({ taskmigo }) => {
      test.setTimeout(180_000);
      const { page, api, data } = taskmigo;
      const unique = data.scenarioCode;
      const password = crypto.randomUUID();
      const title = "Revoked access " + unique;
      const changed = title + " changed";

      const personTab = await taskmigo.openBrowser();
      try {
        const given = await test.step("Given a person who may see the parts of a Ticket", async () => {
          await taskmigo.signIn();
          const { administrator } = (await data.create(organizationPeople)).users;
          const { colleague_ben: ben } = (await data.create(colleagues)).users;
          await page.goto("/instance/users/" + ben.id);
          await page.getByRole("button", { name: "Set password" }).click();
          await page.getByLabel("New password", { exact: true }).fill(password);
          await page.getByLabel("Confirm new password").fill(password);
          await page.getByRole("checkbox", { name: "Temporary password" }).uncheck();
          await page.getByRole("dialog").getByRole("button", { name: "Set password", exact: true }).click();
          await expect(page.getByText("Password set successfully.")).toBeVisible();

          const organization = await api.post<Created>("organizations", {
            key: "revoke-" + unique,
            name: "Revoke " + unique,
            administratorIds: [administrator.id],
          });
          const params = { organizationId: organization.id };
          const type = await api.post<TicketType>("ticket-types", { key: "task", name: "Task", fields: [] }, params);
          const ticket = await api.post<Created>("tickets", { ticketTypeId: type.id, title, status: "Open" }, params);

          const statement = async (code: string, rest: object) =>
            (await api.post<Created>("statements", { code: `${code}_${unique}`, ...rest }, params)).id;
          const operations = await Promise.all(
            (["GET", "PATCH"] as const).flatMap((method) =>
              (["request", "object"] as const).map((scope) =>
                statement(`revoke_${method.toLowerCase()}_${scope}`, {
                  effect: "allow",
                  scope,
                  target: { api: { method, path: "/api/v0/tickets(/.*)?" } },
                  policy: scope === "object" ? "true" : "return true;",
                }),
              ),
            ),
          );
          const part = (code: string, resource: string) =>
            statement(code, { effect: "allow", scope: "ui", target: { ui: { resource } }, policy: "return true;" });
          const tickets = await part("revoke_page", "tickets.page");
          const edit = await part("revoke_edit", "tickets.detail.actions.edit");
          const history = await part("revoke_history", "tickets.detail.history");
          const discussions = await part("revoke_discussions", "tickets.detail.discussions");
          const { id: roleId } = await api.post<Created>(
            "roles",
            { code: "revocable_" + unique, displayName: "Revocable " + unique },
            params,
          );
          const allow = (parts: string[]) =>
            api.patch(`roles/${roleId}/statements`, { statementIds: [...operations, tickets, ...parts] }, params);
          await allow([edit, history, discussions]);
          await api.patch("grants/users/" + ben.id, { roleIds: [roleId] }, params);
          await personTab.web.signIn({ credentials: { username: ben.username, password } });

          return {
            address: `/org/revoke-${unique}/tickets/${ticket.id}`,
            allow,
            edit,
            history,
            discussions,
          };
        });

        const first = personTab.page;
        const second = (await personTab.openTab()).page;
        const editButton = (tab: typeof first) => tab.getByRole("button", { name: "Edit ticket" });
        const tabNamed = (tab: typeof first, name: string) => tab.getByRole("tab", { name, exact: true });

        await test.step("And has the Ticket open in two tabs", async () => {
          for (const tab of [first, second]) {
            await tab.goto(given.address);
            await expect(editButton(tab)).toBeVisible();
            await expect(tabNamed(tab, "History")).toBeVisible();
            await expect(tabNamed(tab, "Discussions")).toBeVisible();
          }
          // Gone after a reload, so it shows below that the first tab was never loaded again.
          await first.evaluate(() => Object.assign(globalThis, { loadedOnce: true }));
        });

        await test.step("When the history is revoked and the person returns to the window", async () => {
          await given.allow([given.edit, given.discussions]);
          // What a browser tells a page when its window is in front again.
          await first.evaluate(() => globalThis.dispatchEvent(new Event("visibilitychange")));
        });

        await test.step("Then the history is gone", async () => {
          await expect(tabNamed(first, "History")).toHaveCount(0);
          await expect(tabNamed(first, "Discussions")).toBeVisible();
        });

        await test.step("When the discussions are revoked and the person changes the Ticket", async () => {
          await given.allow([given.edit]);
          await editButton(first).click();
          await first.getByRole("textbox", { name: "Title" }).fill(changed);
          await first.getByRole("button", { name: "Save changes" }).click();
        });

        await test.step("Then the discussions are gone", async () => {
          await expect(tabNamed(first, "Discussions")).toHaveCount(0);
          await expect(editButton(first)).toBeVisible();
          expect(await first.evaluate(() => "loadedOnce" in globalThis)).toBe(true);
        });

        await test.step("When editing is revoked and the person opens another page in the second tab", async () => {
          await given.allow([]);
          await second.getByRole("navigation", { name: "breadcrumb" }).getByRole("link", { name: "Tickets" }).click();
          await expect(second).toHaveURL(/\/org\/revoke-[^/]+\/tickets$/);
          await second.getByRole("link", { name: changed, exact: true }).click();
        });

        await test.step("Then the action is gone there, without a release or restart", async () => {
          await expect(second.getByRole("heading", { level: 1, name: changed })).toBeVisible();
          await expect(editButton(second)).toHaveCount(0);
        });
      } finally {
        await personTab.context.close();
      }
    },
  );
});
