import { accepted, expect, test, type Created, type TicketDetail } from "#/sdk";
import { ana } from "#/fixtures/people.ts";
import { release, repairs } from "#/fixtures/tickets.ts";

// Credential inputs must not enter Playwright traces, screenshots, or videos, even on failure.
test.use({ trace: "off", screenshot: "off", video: "off" });

test.describe("Date-times of a Ticket", { tag: ["@feature/audit", "@feature/general", "@feature/tickets"] }, () => {
  test(
    "are entered in the time zone of one account and read in the time zone of another",
    {
      annotation: [
        ...["GENERAL-FR-0004", "GENERAL-FR-0005", "TICKET-UI-0002"].map((description) => ({
          type: "requirement",
          description,
        })),
        { type: "testcase", description: "TICKET-SCREENS-TC-0057:dVefoUtF" },
        { type: "testcase", description: "TICKET-SCREENS-TC-0081:FS1-Pam9" },
      ],
    },
    async ({ taskmigo }) => {
      test.setTimeout(120_000);
      const { api, page, data } = taskmigo;
      const { username, ...profile } = data.values(ana).users.ana;
      const { title } = data.values(repairs).tickets.projector;
      const password = crypto.randomUUID();

      const { userId, type, key } =
        await test.step("Given a Ticket type with a date-time, and a second User", async () => {
          await taskmigo.signIn();
          const { fields, type } = await data.load(release);
          // Access to Tickets comes from the Organization that they belong to.
          const params = { organizationId: "00000000-0000-5000-8000-000000000001" };
          const filterBy = 'object.code == "organization-administrator"';
          const roles = await api.get<{ id: string }[]>("roles", { ...params, filterBy });
          expect(roles).toHaveLength(1);
          const roleIds = roles.map((role) => role.id);
          const { id } = await api.post<Created>("users", { ...profile, username });
          await api.patch(`grants/users/${id}`, { roleIds }, params);
          accepted(await api.send("POST", `users/${id}/password`, { data: { password, changeRequired: false } }));

          return { userId: id, type, key: fields.released_at.key };
        });

      const person = await taskmigo.openBrowser();
      const other = person.page;
      try {
        const local = other.getByText("Jul 1, 2026, 21:30 (UTC-04:00)").filter({ visible: true });

        await test.step("When that User chooses New York in Account", async () => {
          await person.web.signIn({ credentials: { username, password } });
          await person.web.account.menu.click();
          await other.getByRole("button", { name: "My account", exact: true }).click();
          await other.getByRole("combobox", { name: "Time zone" }).click();
          await other.getByRole("combobox", { name: "Search by city, region or offset" }).fill("new york");
          await other.getByRole("option", { name: /America\/New_York/ }).click();
          await expect(other.getByText("Time zone saved.")).toBeVisible();
        });

        const ticketId = await test.step("And enters a date-time in a new Ticket", async () => {
          const { newTicket } = person.web;
          await newTicket.fill(type.name, title);
          await other.getByLabel("Release, date").fill("2026-07-01");
          await other.getByLabel("Release, time").fill("21:30");
          await expect(other.getByRole("group", { name: "Release", exact: true })).toContainText("(UTC-04:00)");

          const created = await person.web.answerTo<Created>("POST", "tickets", () => newTicket.create.click());

          return accepted(created, 201).id;
        });

        await test.step("Then the Ticket holds that moment, and the User reads what they entered", async () => {
          const { ticket } = await api.get<TicketDetail>(`tickets/${ticketId}`);
          expect(Date.parse(String(ticket.customFields[key]))).toBe(Date.parse("2026-07-02T01:30:00Z"));
          await person.web.ticket.open(ticketId);
          await expect(local).toBeVisible();
          await other.reload();
          await expect(local).toBeVisible();
        });

        await test.step("And the same moment in another spelling adds nothing to the history", async () => {
          await api.patch(`tickets/${ticketId}`, {
            customFields: { [key]: "2026-07-01T21:30:00.000-04:00" },
          });
          expect(await api.get(`tickets/${ticketId}/history`)).toEqual([
            expect.objectContaining({ operation: "CREATE" }),
          ]);
        });

        await test.step("And a User who chose no time zone reads the same moment in UTC", async () => {
          await taskmigo.web.ticket.open(ticketId);
          await expect(page.getByText("Jul 2, 2026, 01:30 (UTC+00:00)").filter({ visible: true })).toBeVisible();
        });
      } finally {
        await person.context.close();
        await api.send("DELETE", `users/${userId}`);
      }
    },
  );
});
