import { expect, refusal, test, uniqueKey, type TicketTemplate, type TicketType } from "#/sdk";

test.describe("Stale creation", () => {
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
      const { page, api, seed } = taskmigo;
      const { newTicket } = taskmigo.web;
      const title = uniqueKey("stale");

      const type = await test.step("Given an editor has filled a form for the current Template", async () => {
        await taskmigo.signIn();
        const type = await seed.ticketType();
        await newTicket.fill(type.name, title);
        await expect(newTicket.create).toBeEnabled();

        return type;
      });

      const replacement = await test.step("When a newer Template becomes active", async () => {
        const template = await api.post<TicketTemplate>(`ticket-types/${type.id}/templates`, {
          expectedTemplateVersionId: type.currentTemplate.id,
          fields: [],
        });
        expect(template).toMatchObject({ version: 2, status: "ACTIVE" });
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
        await expect(page).toHaveURL(/\/work\/tickets\/new$/);
        await expect(newTicket.title).toHaveValue(title);
        await expect(newTicket.status).toHaveValue("Open");
        await expect(newTicket.create).toBeEnabled();

        expect(await api.get("tickets", { ticketTypeId: type.id })).toEqual([]);
        const { currentTemplate } = await api.get<TicketType>(`ticket-types/${type.id}`);
        expect(currentTemplate).toEqual(replacement);
      });
    },
  );
});
