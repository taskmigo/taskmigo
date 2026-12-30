import { accepted, expect, test, type TicketDetail } from "#/sdk";
import { accessRequest } from "#/fixtures/tickets.ts";

test.describe("Custom field values", { tag: ["@feature/ticket-fields", "@feature/tickets"] }, () => {
  test(
    "clears optional selections and preserves explicit false values",
    {
      annotation: [
        { type: "requirement", description: "TICKET-FR-0004" },
        { type: "requirement", description: "TICKET-FR-0006" },
      ],
    },
    async ({ taskmigo }) => {
      const { page, api, data, web } = taskmigo;
      const { newTicket } = web;

      const { fields, type, ticket } =
        await test.step("Given a Ticket with optional and required selection fields", async () => {
          await taskmigo.signIn();
          const { fields, type, tickets } = await data.load(accessRequest);
          await web.ticket.open(tickets.vpn.id);
          await expect(web.ticket.heading(tickets.vpn.title)).toBeVisible();

          return { fields, type, ticket: tickets.vpn };
        });

      const { remote, approved, urgency } = fields;
      const path = `tickets/${ticket.id}`;
      const flag = page.getByLabel("Remote work", { exact: true });
      const severity = page.getByLabel("Urgency", { exact: true });

      const readValues = async () => {
        const stored = await api.get<TicketDetail>(path);
        expect(stored.template).toEqual(type.currentTemplate);
        return stored.ticket.customFields;
      };

      await test.step("When the editor clears the optional flag and selects another severity", async () => {
        await web.ticket.edit.click();
        await expect(flag.locator('[data-slot="select-value"]')).toHaveText("No");
        await expect(severity.locator('[data-slot="select-value"]')).toHaveText("Low");
        await flag.click();
        await page.getByRole("option", { name: "Choose a value", exact: true }).click();
        await severity.click();
        await page.getByRole("option", { name: "High", exact: true }).click();
        const saved = await web.answerTo("PATCH", path, () => web.ticket.save.click());
        accepted(saved);
        expect(saved.sent).toEqual({
          customFields: { [remote.key]: null, [urgency.key]: "high" },
        });
      });

      await test.step("Then the optional value is absent and the required false value is unchanged", async () => {
        const values = await readValues();
        expect(values).not.toHaveProperty(remote.key);
        expect(values).toEqual({ [approved.key]: false, [urgency.key]: "high" });
        await page.reload();
      });

      await test.step("When the editor explicitly selects No for the absent value", async () => {
        await web.ticket.edit.click();
        await expect(flag.locator('[data-slot="select-value"]')).toHaveText("Choose a value");
        await flag.click();
        await page.getByRole("option", { name: "No", exact: true }).click();
        const saved = await web.answerTo("PATCH", path, () => web.ticket.save.click());
        accepted(saved);
        expect(saved.sent).toEqual({ customFields: { [remote.key]: false } });
      });

      await test.step("Then No is persisted as false rather than absence", async () => {
        expect(await readValues()).toEqual({ [remote.key]: false, [approved.key]: false, [urgency.key]: "high" });
      });

      await test.step("When the editor prepares a new Ticket without a required selection", async () => {
        await newTicket.fill(type.name, "Access to the archive");
      });

      const required = page.getByLabel("Approved", { exact: true });
      const form = page.locator("main form");

      await test.step("Then the required selection prevents a valid submission", async () => {
        await expect(required.locator('[data-slot="select-value"]')).toHaveText("Choose a value");
        expect(await form.evaluate((element) => (element as HTMLFormElement).checkValidity())).toBe(false);
        await required.click();
        await expect(page.getByRole("option", { name: "Choose a value", exact: true })).toBeDisabled();
      });

      await test.step("When the editor selects No for the required field", async () => {
        await page.getByRole("option", { name: "No", exact: true }).click();
      });

      await test.step("Then false satisfies the required field and is submitted unchanged", async () => {
        expect(await form.evaluate((element) => (element as HTMLFormElement).checkValidity())).toBe(true);
        const created = await web.answerTo("POST", "tickets", () => newTicket.create.click());
        accepted(created, 201);
        expect(created.sent).toMatchObject({ customFields: { [approved.key]: false } });
      });
    },
  );
});
