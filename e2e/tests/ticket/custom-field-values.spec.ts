import { expect, test } from "#/sdk";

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
      test.setTimeout(90_000);
      const { page, api } = taskmigo;
      const key = "selection_" + crypto.randomUUID().replaceAll("-", "");
      const typeName = "Selection " + key;
      const title = typeName + " ticket";
      const optionalKey = key + "_optional";
      const requiredKey = key + "_required";
      const enumKey = key + "_enum";
      const fieldsUrl = new URL("v0/ticket-fields", api.browserApiBaseUrl).href;
      const typesUrl = new URL("v0/ticket-types", api.browserApiBaseUrl).href;
      const ticketsUrl = new URL("v0/tickets", api.browserApiBaseUrl).href;
      const headers = { Origin: new URL(api.browserApiBaseUrl).origin, "Content-Type": "application/json" };

      const { type, ticket } =
        await test.step("Given a Ticket with optional and required selection fields", async () => {
          await taskmigo.signIn();
          const register = async (key: string, label: string, dataType: "BOOLEAN" | "ENUM") => {
            const response = await api.request.post(fieldsUrl, {
              headers,
              data: { key, labels: { en: label }, dataType },
            });
            expect(response.status()).toBe(201);
            return (await response.json()).data;
          };
          const optional = await register(optionalKey, "Optional flag", "BOOLEAN");
          const required = await register(requiredKey, "Required flag", "BOOLEAN");
          const severity = await register(enumKey, "Severity", "ENUM");
          const created = await api.request.post(typesUrl, {
            headers,
            data: {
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
            },
          });
          expect(created.status()).toBe(201);
          const { data: type } = await created.json();
          const createdTicket = await api.request.post(ticketsUrl, {
            headers,
            data: {
              ticketTypeId: type.id,
              expectedTemplateVersionId: type.currentTemplate.id,
              title,
              status: "Open",
              customFields: { [optionalKey]: false, [requiredKey]: false, [enumKey]: "low" },
            },
          });
          expect(createdTicket.status()).toBe(201);
          const { data: ticket } = await createdTicket.json();
          await page.goto("/work/tickets/" + ticket.id);
          await expect(page.getByRole("heading", { name: title, exact: true })).toBeVisible();
          return { type, ticket };
        });

      const ticketUrl = ticketsUrl + "/" + ticket.id;
      const flag = page.getByLabel("Optional flag", { exact: true });
      const severity = page.getByLabel("Severity", { exact: true });
      const save = page.getByRole("button", { name: "Save changes" });

      const readValues = async () => {
        const response = await api.request.get(ticketUrl);
        expect(response.status()).toBe(200);
        const { data } = await response.json();
        expect(data.template).toEqual(type.currentTemplate);
        return data.ticket.customFields;
      };

      await test.step("When the editor clears the optional flag and selects another severity", async () => {
        await page.getByRole("button", { name: "Edit ticket" }).click();
        await expect(flag.locator('[data-slot="select-value"]')).toHaveText("No");
        await expect(severity.locator('[data-slot="select-value"]')).toHaveText("Low");
        await flag.click();
        await page.getByRole("option", { name: "Choose a value", exact: true }).click();
        await severity.click();
        await page.getByRole("option", { name: "High", exact: true }).click();
        const [response] = await Promise.all([
          page.waitForResponse((value) => value.request().method() === "PATCH" && value.url() === ticketUrl),
          save.click(),
        ]);
        expect(response.status()).toBe(200);
        expect(response.request().postDataJSON()).toEqual({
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
        await page.getByRole("button", { name: "Edit ticket" }).click();
        await expect(flag.locator('[data-slot="select-value"]')).toHaveText("Choose a value");
        await flag.click();
        await page.getByRole("option", { name: "No", exact: true }).click();
        const [response] = await Promise.all([
          page.waitForResponse((value) => value.request().method() === "PATCH" && value.url() === ticketUrl),
          save.click(),
        ]);
        expect(response.status()).toBe(200);
        expect(response.request().postDataJSON()).toEqual({ customFields: { [optionalKey]: false } });
      });

      await test.step("Then No is persisted as false rather than absence", async () => {
        expect(await readValues()).toEqual({ [optionalKey]: false, [requiredKey]: false, [enumKey]: "high" });
      });

      await test.step("When the editor prepares a new Ticket without a required selection", async () => {
        await page.goto("/work/tickets/new");
        await page.getByLabel("Ticket type").click();
        await page.getByRole("option", { name: typeName, exact: true }).click();
        await page.getByLabel("Title", { exact: true }).fill(title + " new");
        await page.getByLabel("Status", { exact: true }).fill("Open");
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
        expect(
          await form.evaluate(
            (element, field) => new FormData(element as HTMLFormElement).get("field:" + field),
            requiredKey,
          ),
        ).toBe("false");
        const [response] = await Promise.all([
          page.waitForResponse((value) => value.request().method() === "POST" && value.url() === ticketsUrl),
          page.getByRole("button", { name: "Create ticket", exact: true }).click(),
        ]);
        expect(response.status()).toBe(201);
        expect(response.request().postDataJSON()).toMatchObject({ customFields: { [requiredKey]: false } });
      });
    },
  );
});
