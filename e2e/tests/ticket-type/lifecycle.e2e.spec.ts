import { accepted, expect, test, type Created, type TicketDetail, type TicketType } from "#/sdk";
import { equipment } from "#/fixtures/tickets.ts";

test.describe("Lifecycle", { tag: ["@feature/ticket-types", "@feature/tickets"] }, () => {
  test(
    "manages a Ticket Type lifecycle and preserves existing Tickets",
    {
      annotation: [
        { type: "requirement", description: "TICKET-TYPE-FR-0003" },
        { type: "requirement", description: "TICKET-TYPE-FR-0004" },
        { type: "requirement", description: "TICKET-TYPE-UI-0001" },
        { type: "testcase", description: "TICKETS-TC-0025:A5Ts3Wpn" },
      ],
    },
    async ({ taskmigo }) => {
      const { page, api, data, web } = taskmigo;
      const { newTicket, ticketType } = web;
      const values = data.values(equipment);
      const { key, name: original } = values.type;
      const renamed = original + " renamed";
      const { title } = values.tickets.drill;

      await test.step("Given an authenticated Ticket Type manager", async () => {
        await taskmigo.signIn();
      });

      const createdType = await test.step("When the manager creates a Ticket Type with an initial field", async () => {
        await ticketType.startCreating();
        await ticketType.key.fill(key);
        await ticketType.name.fill(original);
        await ticketType.addField("description", /^Description\s*description · STRING$/);

        return web.answerTo<TicketType>("POST", "ticket-types", () => ticketType.create.click());
      });

      const type = await test.step("Then the Type has an active initial Template and immutable key", async () => {
        const type = accepted(createdType, 201);
        expect(type).toMatchObject({ key, name: original, status: "ACTIVE" });
        expect(type.currentTemplate).toMatchObject({
          version: 1,
          status: "ACTIVE",
          fields: [{ key: "description", labels: { en: "Description" }, dataType: "STRING", required: false }],
        });
        expect(type.currentTemplate.fields).toHaveLength(1);
        await expect(page).toHaveURL(new RegExp(`/org/default/ticket-types/${type.id}$`));
        await expect(ticketType.key).toHaveValue(key);
        await expect(ticketType.key).toHaveAttribute("readonly", "");

        return type;
      });

      const template = type.currentTemplate;
      const typePath = `ticket-types/${type.id}`;
      const saved = page.getByText("Ticket type saved.", { exact: true });
      const expectStored = async (status: "ACTIVE" | "RETIRED") => {
        expect(await api.get<TicketType>(typePath)).toMatchObject({
          key,
          name: renamed,
          status,
          color: type.color,
          icon: type.icon,
          currentTemplate: template,
        });
        expect(await api.get(`${typePath}/templates`)).toEqual([template]);
      };

      await test.step("When the manager renames the Type", async () => {
        await ticketType.name.fill(renamed);
        await ticketType.save.click();
      });

      await test.step("Then the Type is renamed without changing its Template", async () => {
        await expect(saved).toBeVisible();
        await expectStored("ACTIVE");
      });

      const createdTicket = await test.step("When a Ticket is created using the renamed Type", async () => {
        await newTicket.fill(renamed, title);
        await newTicket.editMarkdown();
        await newTicket.description.fill("Historical description");

        return web.answerTo<Created>("POST", "tickets", () => newTicket.create.click());
      });

      const ticket = await test.step("Then creation uses the active Template", async () => {
        const ticket = accepted(createdTicket, 201);
        expect(createdTicket.sent).toMatchObject({
          ticketTypeId: type.id,
          expectedTemplateVersionId: template.id,
          title,
          status: "Open",
          customFields: { description: "Historical description" },
        });
        await expect(page).toHaveURL(/\/org\/default\/tickets$/);

        return ticket;
      });

      await test.step("When the manager retires the Type", async () => {
        await ticketType.open(type.id);
        await ticketType.saveStatus("Retired");
        await page.getByRole("button", { name: "Confirm retirement" }).click();
      });

      await test.step("Then the Type stays retired and is unavailable for new Tickets", async () => {
        await expect(page.getByText("New Tickets cannot use a retired Type.", { exact: true })).toBeVisible();
        await page.reload();
        await expect(page.getByText("New Tickets cannot use a retired Type.", { exact: true })).toBeVisible();
        await expectStored("RETIRED");

        await newTicket.open();
        await newTicket.type.click();
        await expect(page.getByRole("option", { name: "Task", exact: true })).toBeVisible();
        await expect(page.getByRole("option", { name: renamed, exact: true })).toHaveCount(0);
      });

      const edited = title + " edited while retired";

      await test.step("When its existing Ticket is opened and edited", async () => {
        await web.ticket.open(ticket.id);
        await expect(web.ticket.heading(title)).toBeVisible();
        await expect(page.getByRole("region", { name: "Ticket description" })).toContainText("Historical description");
        await web.ticket.edit.click();
        await web.ticket.title.fill(edited);
        await web.ticket.save.click();
      });

      const whileRetired = await test.step("Then the change persists without replacing its Template", async () => {
        await expect(web.ticket.heading(edited)).toBeVisible();
        const stored = await api.get<TicketDetail>(`tickets/${ticket.id}`);
        expect(stored.ticket).toMatchObject({
          ticketTypeId: type.id,
          templateVersionId: template.id,
          title: edited,
          status: "Open",
          customFields: { description: "Historical description" },
        });
        expect(stored.template).toEqual(template);

        return stored;
      });

      await test.step("When the manager reactivates the Type", async () => {
        await ticketType.open(type.id);
        await ticketType.saveStatus("Active");
      });

      await test.step("Then the Ticket is unchanged and new Tickets can use the Type again", async () => {
        await expect(saved).toBeVisible();
        await expectStored("ACTIVE");
        expect(await api.get(`tickets/${ticket.id}`)).toEqual(whileRetired);
        await newTicket.open();
        await newTicket.type.click();
        await expect(page.getByRole("option", { name: renamed, exact: true })).toBeVisible();
        await page.goto("/org/default/ticket-types");
        await expect(page.getByRole("link", { name: renamed, exact: true }).filter({ visible: true })).toBeVisible();
      });
    },
  );
});
