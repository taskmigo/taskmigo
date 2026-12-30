import { expect, refusal, test, type TicketTemplate, type TicketType } from "#/sdk";
import { repairs, repairType } from "#/fixtures/tickets.ts";

test.describe("Stale creation", { tag: ["@feature/ticket-types", "@feature/tickets"] }, () => {
  test(
    "rejects a stale create form without losing its input or creating a Ticket",
    {
      annotation: [
        { type: "requirement", description: "TICKET-AC-0002" },
        { type: "requirement", description: "TICKET-UI-0002" },
        { type: "testcase", description: "TICKET-SCREENS-TC-0014:drh-iTge" },
      ],
    },
    async ({ taskmigo }) => {
      const { page, api, data } = taskmigo;
      const { newTicket } = taskmigo.web;
      const { title } = data.values(repairs).tickets.projector;

      const type = await test.step("Given an editor has filled a form for the current Template", async () => {
        await taskmigo.signIn();
        const { type } = await data.load(repairType);
        await newTicket.fill(type.name, title);
        await expect(newTicket.create).toBeEnabled();

        return type;
      });

      const replacement = await test.step("When a newer Template becomes active", async () => {
        const template = await api.post<TicketTemplate>(`ticket-types/${type.id}/templates`, {
          expectedTemplateVersionId: type.currentTemplate.id,
          fields: [],
        });
        expect(template).toMatchObject({ version: type.currentTemplate.version + 1, status: "ACTIVE" });
        expect(template.id).not.toBe(type.currentTemplate.id);

        return template;
      });

      const rejected = await test.step("And the editor submits the unchanged form", async () =>
        taskmigo.web.answerTo("POST", "tickets", () => newTicket.create.click()));

      await test.step("Then creation fails without silently substituting the new Template", async () => {
        expect(rejected.sent).toMatchObject({
          ticketTypeId: type.id,
          expectedTemplateVersionId: type.currentTemplate.id,
          title,
          status: "Open",
        });
        expect(rejected).toMatchObject(refusal(409, "DOMAIN_CONFLICT"));
        await expect(page.getByText("Unable to create ticket", { exact: true })).toBeVisible();
        await expect(page).toHaveURL(/\/org\/default\/tickets\/new$/);
        await expect(newTicket.title).toHaveValue(title);
        await expect(newTicket.status).toHaveValue("Open");
        await expect(newTicket.create).toBeEnabled();

        const filterBy = `object.title == "${title}"`;
        expect(await api.get("tickets", { ticketTypeId: type.id, filterBy })).toEqual([]);
        const { currentTemplate } = await api.get<TicketType>(`ticket-types/${type.id}`);
        expect(currentTemplate).toEqual(replacement);
      });
    },
  );
});
