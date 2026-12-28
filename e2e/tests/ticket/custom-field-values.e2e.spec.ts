import { accepted, expect, test, uniqueKey, type TicketDetail } from "#/sdk";

test.describe("Custom field values", () => {
  test(
    "clears optional selections and preserves explicit false values",
    {
      annotation: [
        { type: "requirement", description: "TICKET-FR-0004" },
        { type: "requirement", description: "TICKET-FR-0006" },
      ],
    },
    async ({ taskmigo }) => {
      const { page, api, seed, web } = taskmigo;
      const { newTicket } = web;
      const key = uniqueKey("selection");
      const typeName = "Selection " + key;
      const title = typeName + " ticket";
      const optionalKey = key + "_optional";
      const requiredKey = key + "_required";
      const enumKey = key + "_enum";

      const { type, ticket } =
        await test.step("Given a Ticket with optional and required selection fields", async () => {
          await taskmigo.signIn();
          const optional = await seed.field("BOOLEAN", { key: optionalKey, label: "Optional flag" });
          const required = await seed.field("BOOLEAN", { key: requiredKey, label: "Required flag" });
          const severity = await seed.field("ENUM", { key: enumKey, label: "Severity" });
          const type = await seed.ticketType({
            key,
            name: typeName,
            fields: [
              { fieldId: optional.id, required: false },
              { fieldId: required.id, required: true },
              {
                fieldId: severity.id,
                required: false,
                constraints: {
                  options: [
                    { key: "low", labels: { en: "Low" } },
                    { key: "high", labels: { en: "High" } },
                  ],
                },
              },
            ],
          });
          const ticket = await seed.ticket(type, {
            title,
            customFields: { [optionalKey]: false, [requiredKey]: false, [enumKey]: "low" },
          });
          await web.ticket.open(ticket.id);
          await expect(web.ticket.heading(title)).toBeVisible();
          return { type, ticket };
        });

      const path = `tickets/${ticket.id}`;
      const flag = page.getByLabel("Optional flag", { exact: true });
      const severity = page.getByLabel("Severity", { exact: true });

      const readValues = async () => {
        const data = await api.get<TicketDetail>(path);
        expect(data.template).toEqual(type.currentTemplate);
        return data.ticket.customFields;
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
          customFields: { [optionalKey]: null, [enumKey]: "high" },
        });
      });

      await test.step("Then the optional value is absent and the required false value is unchanged", async () => {
        const values = await readValues();
        expect(values).not.toHaveProperty(optionalKey);
        expect(values).toEqual({ [requiredKey]: false, [enumKey]: "high" });
        await page.reload();
      });

      await test.step("When the editor explicitly selects No for the absent value", async () => {
        await web.ticket.edit.click();
        await expect(flag.locator('[data-slot="select-value"]')).toHaveText("Choose a value");
        await flag.click();
        await page.getByRole("option", { name: "No", exact: true }).click();
        const saved = await web.answerTo("PATCH", path, () => web.ticket.save.click());
        accepted(saved);
        expect(saved.sent).toEqual({ customFields: { [optionalKey]: false } });
      });

      await test.step("Then No is persisted as false rather than absence", async () => {
        expect(await readValues()).toEqual({ [optionalKey]: false, [requiredKey]: false, [enumKey]: "high" });
      });

      await test.step("When the editor prepares a new Ticket without a required selection", async () => {
        await newTicket.fill(typeName, title + " new");
      });

      const required = page.getByLabel("Required flag", { exact: true });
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
        expect(created.sent).toMatchObject({ customFields: { [requiredKey]: false } });
      });
    },
  );
});
