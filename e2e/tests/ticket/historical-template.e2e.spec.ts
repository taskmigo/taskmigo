import { expect, refusal, test, type Created, type TicketDetail, type TicketField, type TicketTemplate } from "#/sdk";
import { riskAssessment } from "#/fixtures/tickets.ts";

test.describe("Historical Template integrity", { tag: ["@feature/ticket-types", "@feature/tickets"] }, () => {
  test(
    "preserves historical values and constraints after Field archive and Template replacement",
    {
      annotation: [
        { type: "requirement", description: "TICKET-TEMPLATE-AC-0001" },
        { type: "requirement", description: "TICKET-TEMPLATE-FR-0007" },
        { type: "requirement", description: "TICKET-FIELD-FR-0006" },
        { type: "testcase", description: "TICKETS-TC-0029:41rnL9W1" },
        { type: "testcase", description: "TICKET-SCREENS-TC-0034:RFAaLpPJ" },
      ],
    },
    async ({ taskmigo }) => {
      const { api, page, data, web } = taskmigo;

      const original =
        await test.step("Given a Ticket pinned to a Template with a bounded required Field", async () => {
          await taskmigo.signIn();
          const { fields, type, tickets } = await data.create(riskAssessment);

          return { field: fields.risk, type, template: type.currentTemplate, ...tickets.warehouse };
        });

      const { title } = original;
      const { key } = original.field;
      const templates = `ticket-types/${original.type.id}/templates`;
      const readTicket = (id = original.id) => api.get<TicketDetail>(`tickets/${id}`);

      await test.step("When the registered Field is archived", async () => {
        const archived = await api.patch<TicketField>(`ticket-fields/${original.field.id}`, { status: "ARCHIVED" });
        expect(archived.status).toBe("ARCHIVED");
      });

      await test.step("Then the active historical Template still allows creation", async () => {
        const { id } = await api.post<Created>("tickets", {
          ticketTypeId: original.type.id,
          expectedTemplateVersionId: original.template.id,
          title: "Assess the office",
          status: "Open",
          customFields: { [key]: 0 },
        });
        const { ticket } = await readTicket(id);
        expect(ticket).toMatchObject({
          templateVersionId: original.template.id,
          customFields: { [key]: 0 },
        });
      });

      const rejected = await test.step("When activation attempts to reuse the archived Field", async () =>
        api.send("POST", templates, {
          data: {
            expectedTemplateVersionId: original.template.id,
            fields: [{ fieldId: original.field.id, required: true, constraints: { minimum: 0, maximum: 10 } }],
          },
        }));

      await test.step("Then no new Template is activated", async () => {
        expect(rejected).toMatchObject(refusal(409, "DOMAIN_CONFLICT"));
        expect(await api.get(templates)).toEqual([original.template]);
      });

      const replacement =
        await test.step("When the manager activates a Template without the archived Field", async () =>
          api.post<TicketTemplate>(templates, { expectedTemplateVersionId: original.template.id, fields: [] }));

      await test.step("Then new Tickets use version two and the historical Ticket retains its Field", async () => {
        expect(replacement).toMatchObject({ version: 2, status: "ACTIVE", fields: [] });
        const { id } = await api.post<Created>("tickets", {
          ticketTypeId: original.type.id,
          expectedTemplateVersionId: replacement.id,
          title: "Assess the garage",
          status: "Open",
        });
        const created = await readTicket(id);
        expect(created.ticket).toMatchObject({
          templateVersionId: replacement.id,
          customFields: {},
        });
        const historical = await readTicket();
        expect(historical.ticket).toMatchObject({
          templateVersionId: original.template.id,
          customFields: { [key]: 0 },
        });
        expect(historical.template).toMatchObject({
          id: original.template.id,
          status: "SUPERSEDED",
          fields: original.template.fields,
        });
        await web.ticket.open(original.id);
        await expect(web.ticket.heading(title)).toBeVisible();
        await expect(page.getByText("Risk score", { exact: true })).toBeVisible();
      });

      const invalid = await test.step("When a historical edit violates its original constraints", async () =>
        api.send("PATCH", `tickets/${original.id}`, {
          data: { title: "Must not persist", customFields: { [key]: 11 } },
        }));

      await test.step("Then the original rules still reject the edit without altering the Ticket", async () => {
        expect(invalid).toMatchObject(refusal(400, "INVALID_REQUEST"));
        const { ticket } = await readTicket();
        expect(ticket).toMatchObject({
          title,
          templateVersionId: original.template.id,
          customFields: { [key]: 0 },
        });
      });

      await test.step("When the editor changes the historical Field to an allowed value", async () => {
        await web.ticket.edit.click();
        const score = page.getByLabel("Risk score", { exact: true });
        await expect(score).toHaveValue("0");
        await expect(score).toHaveAttribute("max", "10");
        await score.fill("10");
        await web.ticket.save.click();
      });

      await test.step("Then the saved value changes but the original Template remains pinned", async () => {
        await expect(web.ticket.heading(title)).toBeVisible();
        const { ticket } = await readTicket();
        expect(ticket).toMatchObject({
          templateVersionId: original.template.id,
          customFields: { [key]: 10 },
        });
      });
    },
  );
});
