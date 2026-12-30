import { accepted, expect, test, type Created, type Ticket, type TicketDetail, type TicketType } from "#/sdk";
import { productIssue } from "#/fixtures/tickets.ts";

test.describe("Multiple selections", { tag: ["@feature/ticket-fields", "@feature/tickets"] }, () => {
  test(
    "stores several ENUM options, finds Tickets by one of them and clears them",
    {
      annotation: [
        { type: "requirement", description: "TICKET-FIELD-FR-0008" },
        { type: "requirement", description: "TICKET-FIELD-FR-0009" },
        { type: "requirement", description: "TICKET-QUERY-FR-0006" },
      ],
    },
    async ({ taskmigo }) => {
      const { page, api, data, web } = taskmigo;
      const { newTicket, ticket, ticketType } = web;
      const values = data.values(productIssue);
      const { key } = values.fields.components;
      const { title } = values.tickets.login;

      const ticketTypeId =
        await test.step("Given a manager created a Type whose ENUM field allows several options", async () => {
          await taskmigo.signIn();
          await api.post("ticket-fields", values.fields.components);
          await ticketType.startCreating();
          await ticketType.key.fill(values.type.key);
          await ticketType.name.fill(values.type.name);
          await ticketType.addField(key, /^Components/);
          await page.getByRole("switch", { name: "Allow multiple selections" }).click();
          const options = [
            ["web", "Web application"],
            ["mobile", "Mobile application"],
            ["api", "Public API"],
          ] as const;
          for (const [index, [optionKey, label]] of options.entries()) {
            await page.getByRole("button", { name: "Add option", exact: true }).click();
            await page.getByLabel(`Key of option ${index + 1}`, { exact: true }).fill(optionKey);
            await page.getByLabel(`English label of option ${index + 1}`, { exact: true }).fill(label);
          }
          const created = await web.answerTo<TicketType>("POST", "ticket-types", () => ticketType.create.click());

          return accepted(created, 201).id;
        });

      const components = page.getByLabel("Components", { exact: true });

      const id = await test.step("When the editor selects options in another order", async () => {
        await newTicket.fill(values.type.name, title);
        await components.click();
        await page.getByRole("option", { name: "Public API", exact: true }).click();
        await page.getByRole("option", { name: "Web application", exact: true }).click();
        await page.keyboard.press("Escape");
        const created = await web.answerTo<Created>("POST", "tickets", () => newTicket.create.click());

        return accepted(created, 201).id;
      });

      const readValue = async () => {
        const { ticket } = await api.get<TicketDetail>(`tickets/${id}`);

        return ticket.customFields[key];
      };

      const matches = async (filterBy: string) => {
        const tickets = await api.get<Ticket[]>("tickets", { ticketTypeId, filterBy });

        return tickets.map((ticket) => ticket.title);
      };

      await test.step("Then the value follows the option order and each option finds the Ticket", async () => {
        expect(await readValue()).toEqual(["web", "api"]);
        expect(await matches(`contains(object.${key}, "api")`)).toEqual([title]);
        expect(await matches(`contains(object.${key}, "mobile")`)).toEqual([]);
        expect(await matches(`object.${key} == "api"`)).toEqual([]);
      });

      await test.step("When the editor removes every option", async () => {
        await ticket.open(id);
        await ticket.edit.click();
        await page.getByRole("button", { name: "Remove Web application" }).click();
        await page.getByRole("button", { name: "Remove Public API" }).click();
        await ticket.save.click();
        await expect(ticket.heading(title)).toBeVisible();
      });

      await test.step("Then the Ticket has no value for the field", async () => {
        expect(await readValue()).toBeUndefined();
        expect(await matches(`object.${key} == null`)).toEqual([title]);
      });
    },
  );
});
