import { expect, test } from "#/sdk";

test.describe("Historical Template integrity", () => {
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
      test.setTimeout(90_000);
      const { api, page } = taskmigo;
      const key = "history_" + crypto.randomUUID().replaceAll("-", "_");
      const title = "Historical " + key;
      const fieldsUrl = new URL("v0/ticket-fields", api.browserApiBaseUrl).href;
      const typesUrl = new URL("v0/ticket-types", api.browserApiBaseUrl).href;
      const ticketsUrl = new URL("v0/tickets", api.browserApiBaseUrl).href;
      const headers = { Origin: new URL(api.browserApiBaseUrl).origin, "Content-Type": "application/json" };

      const fixture = await test.step("Given a Ticket pinned to a Template with a bounded required Field", async () => {
        await taskmigo.signIn();
        const registered = await api.request.post(fieldsUrl, {
          headers,
          data: { key, labels: { en: "Historical score" }, dataType: "NUMBER" },
        });
        expect(registered.status()).toBe(201);
        const { data: field } = await registered.json();
        const fields = [{ fieldId: field.id, required: true, constraints: { minimum: 0, maximum: 10 } }];
        const createdType = await api.request.post(typesUrl, { headers, data: { key, name: key, fields } });
        expect(createdType.status()).toBe(201);
        const { data: type } = await createdType.json();
        const template = type.currentTemplate;
        const payload = {
          ticketTypeId: type.id,
          expectedTemplateVersionId: template.id,
          title,
          status: "Open",
          customFields: { [key]: 0 },
        };
        const created = await api.request.post(ticketsUrl, { headers, data: payload });
        expect(created.status()).toBe(201);
        const { data: ticket } = await created.json();
        return { field, fields, type, template, payload, id: ticket.id };
      });

      const templatesUrl = typesUrl + "/" + fixture.type.id + "/templates";
      const ticketUrl = ticketsUrl + "/" + fixture.id;

      await test.step("When the registered Field is archived", async () => {
        const archived = await api.request.patch(fieldsUrl + "/" + fixture.field.id, {
          headers,
          data: { status: "ARCHIVED" },
        });
        expect(archived.status()).toBe(200);
        expect((await archived.json()).data.status).toBe("ARCHIVED");
      });

      await test.step("Then the active historical Template still allows creation", async () => {
        const created = await api.request.post(ticketsUrl, {
          headers,
          data: { ...fixture.payload, title: title + " after archive" },
        });
        expect(created.status()).toBe(201);
        const { data } = await created.json();
        const read = await api.request.get(ticketsUrl + "/" + data.id);
        expect(read.status()).toBe(200);
        expect((await read.json()).data.ticket).toMatchObject({
          templateVersionId: fixture.template.id,
          customFields: { [key]: 0 },
        });
      });

      const rejected = await test.step("When activation attempts to reuse the archived Field", async () =>
        api.request.post(templatesUrl, {
          headers,
          data: { expectedTemplateVersionId: fixture.template.id, fields: fixture.fields },
        }));

      await test.step("Then no new Template is activated", async () => {
        expect(rejected.status()).toBe(409);
        expect(await rejected.json()).toMatchObject({
          success: false,
          statusCode: 409,
          error: { code: "DOMAIN_CONFLICT" },
          data: null,
        });
        const history = await api.request.get(templatesUrl);
        expect(history.status()).toBe(200);
        expect((await history.json()).data).toEqual([fixture.template]);
      });

      const replacement =
        await test.step("When the manager activates a Template without the archived Field", async () => {
          const response = await api.request.post(templatesUrl, {
            headers,
            data: { expectedTemplateVersionId: fixture.template.id, fields: [] },
          });
          expect(response.status()).toBe(201);
          return (await response.json()).data;
        });

      await test.step("Then new Tickets use version two and the historical Ticket retains its Field", async () => {
        expect(replacement).toMatchObject({ version: 2, status: "ACTIVE", fields: [] });
        const created = await api.request.post(ticketsUrl, {
          headers,
          data: {
            ticketTypeId: fixture.type.id,
            expectedTemplateVersionId: replacement.id,
            title: title + " version two",
            status: "Open",
          },
        });
        expect(created.status()).toBe(201);
        const readNew = await api.request.get(ticketsUrl + "/" + (await created.json()).data.id);
        expect(readNew.status()).toBe(200);
        expect((await readNew.json()).data.ticket).toMatchObject({
          templateVersionId: replacement.id,
          customFields: {},
        });
        const readOld = await api.request.get(ticketUrl);
        expect(readOld.status()).toBe(200);
        const { data } = await readOld.json();
        expect(data.ticket).toMatchObject({ templateVersionId: fixture.template.id, customFields: { [key]: 0 } });
        expect(data.template).toMatchObject({
          id: fixture.template.id,
          status: "SUPERSEDED",
          fields: fixture.template.fields,
        });
        await page.goto("/work/tickets/" + fixture.id);
        await expect(page.getByRole("heading", { name: title, exact: true })).toBeVisible();
        await expect(page.getByText("Historical score", { exact: true })).toBeVisible();
      });

      const invalid = await test.step("When a historical edit violates its original constraints", async () =>
        api.request.patch(ticketUrl, {
          headers,
          data: { title: "Must not persist", customFields: { [key]: 11 } },
        }));

      await test.step("Then the original rules still reject the edit without altering the Ticket", async () => {
        expect(invalid.status()).toBe(400);
        expect(await invalid.json()).toMatchObject({ error: { code: "INVALID_REQUEST" }, data: null });
        const read = await api.request.get(ticketUrl);
        expect(read.status()).toBe(200);
        expect((await read.json()).data.ticket).toMatchObject({
          title,
          templateVersionId: fixture.template.id,
          customFields: { [key]: 0 },
        });
      });

      await test.step("When the editor changes the historical Field to an allowed value", async () => {
        await page.getByRole("button", { name: "Edit ticket" }).click();
        const score = page.getByLabel("Historical score", { exact: true });
        await expect(score).toHaveValue("0");
        await expect(score).toHaveAttribute("max", "10");
        await score.fill("10");
        await page.getByRole("button", { name: "Save changes" }).click();
      });

      await test.step("Then the saved value changes but the original Template remains pinned", async () => {
        await expect(page.getByRole("heading", { name: title, exact: true })).toBeVisible();
        const read = await api.request.get(ticketUrl);
        expect(read.status()).toBe(200);
        expect((await read.json()).data.ticket).toMatchObject({
          templateVersionId: fixture.template.id,
          customFields: { [key]: 10 },
        });
      });
    },
  );
});
