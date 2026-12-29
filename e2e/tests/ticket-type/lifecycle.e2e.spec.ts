import { accepted, expect, refusal, test, type Created, type TicketDetail, type TicketType } from "#/sdk";
import { equipment } from "#/fixtures/tickets.ts";

test.describe("Lifecycle", () => {
  test(
    "manages a Ticket Type lifecycle and preserves existing Tickets",
    {
      annotation: [
        { type: "requirement", description: "TICKET-TYPE-FR-0003" },
        { type: "requirement", description: "TICKET-TYPE-FR-0004" },
        { type: "requirement", description: "TICKET-TYPE-UI-0001" },
        { type: "testcase", description: "TICKETS-TC-0025:A5Ts3Wpn" },
        { type: "testcase", description: "TICKET-SCREENS-TC-0110:ogpyHnh8" },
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

      const { type, template, typePage } =
        await test.step("Then the Type has an active initial Template and immutable key", async () => {
          const type = accepted(createdType, 201);
          const template = type.currentTemplate;
          expect(type).toMatchObject({ key, name: original, status: "ACTIVE" });
          expect(template).toMatchObject({
            version: 1,
            status: "ACTIVE",
            fields: [{ key: "description", labels: { en: "Description" }, dataType: "STRING", required: false }],
          });
          expect(template.fields).toHaveLength(1);
          await expect(page).toHaveURL(/\/work\/ticket-types\/[^/]+$/);
          const typePage = page.url();
          await expect(ticketType.key).toHaveValue(key);
          await expect(ticketType.key).toHaveAttribute("readonly", "");

          return { type, template, typePage };
        });

      const typePath = `ticket-types/${type.id}`;

      const readType = async (status: "ACTIVE" | "RETIRED") => {
        const stored = await api.get<TicketType>(typePath);
        expect(stored).toMatchObject({
          id: type.id,
          key,
          name: renamed,
          status,
          color: type.color,
          icon: type.icon,
        });
        expect(stored.currentTemplate).toEqual(template);
        expect(await api.get(`${typePath}/templates`)).toEqual([template]);
      };

      await test.step("When the manager renames the Type", async () => {
        await ticketType.name.fill(renamed);
        await ticketType.save.click();
      });

      await test.step("Then the Type is renamed without changing its Template", async () => {
        await expect(page.getByText("Ticket type saved.", { exact: true })).toBeVisible();
        await readType("ACTIVE");
      });

      const createdTicket = await test.step("When a Ticket is created using the renamed Type", async () => {
        await newTicket.fill(renamed, title);
        await newTicket.editMarkdown();
        await newTicket.description.fill("Historical description");

        return web.answerTo<Created>("POST", "tickets", () => newTicket.create.click());
      });

      const { payload, ticket } =
        await test.step("Then creation uses the active Template and preserves its values", async () => {
          const ticket = accepted(createdTicket, 201);
          const payload = createdTicket.sent as object;
          expect(payload).toMatchObject({
            ticketTypeId: type.id,
            expectedTemplateVersionId: template.id,
            title,
            status: "Open",
            customFields: { description: "Historical description" },
          });
          await expect(page).toHaveURL(/\/work\/tickets$/);

          return { payload, ticket };
        });

      await test.step("When the manager requests retirement", async () => {
        await page.goto(typePage);
        await ticketType.saveStatus("Retired");
      });

      await test.step("Then retirement requires confirmation and the Type remains active", async () => {
        await expect(page.getByRole("button", { name: "Confirm retirement" })).toBeVisible();
        await readType("ACTIVE");
      });

      await test.step("When the manager dismisses retirement and discards the edit", async () => {
        await page.getByRole("button", { name: "Keep editing" }).click();
        await page.getByRole("button", { name: "Cancel", exact: true }).click();
      });

      await test.step("Then retirement is canceled without changing persisted metadata", async () => {
        await expect(ticketType.save).toBeDisabled();
        await readType("ACTIVE");
      });

      await test.step("When the manager confirms retirement", async () => {
        await ticketType.saveStatus("Retired");
        await page.getByRole("button", { name: "Confirm retirement" }).click();
      });

      await test.step("Then retirement persists and the Type is unavailable for new Tickets", async () => {
        await expect(page.getByText("New Tickets cannot use a retired Type.", { exact: true })).toBeVisible();
        await page.reload();
        await expect(page.getByText("New Tickets cannot use a retired Type.", { exact: true })).toBeVisible();
        await readType("RETIRED");
        await expect(ticketType.name).toHaveValue(renamed);

        await newTicket.open();
        await newTicket.type.click();
        await expect(page.getByRole("option", { name: "Task", exact: true })).toBeVisible();
        await expect(page.getByRole("option", { name: renamed, exact: true })).toHaveCount(0);
      });

      const rejectedTitle = title + " after retirement";
      const rejectedPayload = { ...payload, title: rejectedTitle };

      const rejected = await test.step("When creation with the retired Type is attempted", async () =>
        api.send("POST", "tickets", { data: rejectedPayload }));

      await test.step("Then creation is rejected and the existing Ticket remains", async () => {
        expect(rejected).toMatchObject(refusal(409, "DOMAIN_CONFLICT"));
        expect(await api.get("tickets", { ticketTypeId: type.id })).toMatchObject([{ id: ticket.id, title }]);
      });

      const readTicket = async (expectedTitle: string) => {
        const stored = await api.get<TicketDetail>(`tickets/${ticket.id}`);
        expect(stored.ticket).toMatchObject({
          id: ticket.id,
          ticketTypeId: type.id,
          templateVersionId: template.id,
          title: expectedTitle,
          status: "Open",
          customFields: { description: "Historical description" },
        });
        expect(stored.template).toEqual(template);
      };

      await test.step("When the existing Ticket is opened", async () => {
        await web.ticket.open(ticket.id);
      });

      await test.step("Then the historical Ticket and its original values remain readable", async () => {
        await readTicket(title);
        await expect(web.ticket.heading(title)).toBeVisible();
        await expect(page.getByRole("region", { name: "Ticket description" })).toContainText("Historical description");
      });

      const editedTitle = title + " edited while retired";

      await test.step("When the existing Ticket is edited while its Type is retired", async () => {
        await web.ticket.edit.click();
        await web.ticket.title.fill(editedTitle);
        await web.ticket.save.click();
      });

      await test.step("Then the change persists without replacing its Template", async () => {
        await expect(web.ticket.heading(editedTitle)).toBeVisible();
        await readTicket(editedTitle);
      });

      await test.step("When the manager reactivates the Type", async () => {
        await page.goto(typePage);
        await ticketType.saveStatus("Active");
      });

      await test.step("Then the Type is active with its unchanged Template", async () => {
        await expect(page.getByText("Ticket type saved.", { exact: true })).toBeVisible();
        await readType("ACTIVE");
        await expect(page.getByText("New Tickets cannot use a retired Type.", { exact: true })).toHaveCount(0);
        await page.goto(typePage);
        await expect(ticketType.key).toHaveValue(key);
        const badge = page.locator("[data-ticket-type-badge]").filter({ hasText: renamed, visible: true }).first();
        await expect(badge).toHaveText(renamed);
        await expect(badge).toHaveAttribute("data-ticket-type-icon", type.icon);
        await expect
          .poll(() =>
            badge.evaluate((element) =>
              element instanceof HTMLElement ? element.style.getPropertyValue("--x-appearance-color") : "",
            ),
          )
          .toBe(type.color);
        await ticketType.openTemplates();
        await expect(page.getByRole("heading", { name: "Templates", exact: true })).toBeVisible();
        await expect(page.getByRole("button", { name: "View version 1" })).toBeVisible();
        await page.goto("/work/ticket-types");
        await expect(page.getByRole("link", { name: renamed, exact: true }).filter({ visible: true })).toBeVisible();
      });

      const another = await test.step("When another Ticket is created with the reactivated Type", async () => {
        await newTicket.open();
        await newTicket.type.click();
        await expect(page.getByRole("option", { name: renamed, exact: true })).toBeVisible();

        return api.send<Created>("POST", "tickets", { data: rejectedPayload });
      });

      await test.step("Then the new Ticket is accepted and historical values remain intact", async () => {
        const { id } = accepted(another, 201);
        const stored = await api.get<TicketDetail>(`tickets/${id}`);
        expect(stored.ticket).toMatchObject({
          ticketTypeId: type.id,
          templateVersionId: template.id,
          title: rejectedTitle,
        });
        await readTicket(editedTitle);
      });
    },
  );
});
