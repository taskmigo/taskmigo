import { expect, test } from "#/sdk";

test.describe("Template versions", () => {
  test(
    "activates field rules without rewriting Tickets and requires review after a stale activation",
    {
      annotation: [
        { type: "requirement", description: "TICKET-TEMPLATE-FR-0004" },
        { type: "requirement", description: "TICKET-TEMPLATE-FR-0007" },
        { type: "requirement", description: "TICKET-TEMPLATE-AC-0002" },
        { type: "requirement", description: "TICKET-FIELD-UI-0001" },
        { type: "testcase", description: "TICKET-SCREENS-TC-0129:xYhnn0JG" },
      ],
    },
    async ({ taskmigo }) => {
      test.setTimeout(90_000);
      const { page, api } = taskmigo;
      const typesUrl = new URL("v0/ticket-types", api.browserApiBaseUrl).href;
      const ticketsUrl = new URL("v0/tickets", api.browserApiBaseUrl).href;
      const fieldsUrl = new URL("v0/ticket-fields", api.browserApiBaseUrl).href;
      const headers = { Origin: new URL(api.browserApiBaseUrl).origin, "Content-Type": "application/json" };
      const key = "template_" + crypto.randomUUID().replaceAll("-", "");

      const { type, field, originalTicket } =
        await test.step("Given a Type and a Ticket pinned to its first version", async () => {
          await taskmigo.signIn();
          const registry = await api.request.get(fieldsUrl);
          expect(registry.status()).toBe(200);
          const field = (await registry.json()).data.find((item: { key: string }) => item.key === "description");
          expect(field).toBeDefined();
          const createType = await api.request.post(typesUrl, {
            headers,
            data: { key, name: key, fields: [{ fieldId: field.id, required: false }] },
          });
          expect(createType.status()).toBe(201);
          const type = (await createType.json()).data;
          const createTicket = await api.request.post(ticketsUrl, {
            headers,
            data: {
              ticketTypeId: type.id,
              expectedTemplateVersionId: type.currentTemplate.id,
              title: key + " original",
              status: "Open",
              customFields: { description: "Old" },
            },
          });
          expect(createTicket.status()).toBe(201);
          return { type, field, originalTicket: (await createTicket.json()).data };
        });

      const typeUrl = typesUrl + "/" + type.id;
      const templatesUrl = typeUrl + "/templates";
      const originalVersion = type.currentTemplate;
      const route = "/work/ticket-types/" + type.id;

      await test.step("When the manager reviews an edited field configuration and cancels", async () => {
        const extraKey = "inspector_" + crypto.randomUUID().replaceAll("-", "");
        const registered = await api.request.post(fieldsUrl, {
          headers,
          data: { key: extraKey, labels: { en: "Inspector estimate" }, dataType: "NUMBER" },
        });
        expect(registered.status()).toBe(201);
        await page.goto(route);
        await page.getByRole("tab", { name: "Templates" }).click();
        await page.getByRole("button", { name: "View version 1" }).click();
        await expect(page.getByRole("heading", { name: "Description", exact: true })).toBeVisible();
        await page.getByRole("button", { name: "Create new version" }).click();
        await expect(page.getByRole("button", { name: "Review changes" })).toBeDisabled();
        await page.getByRole("button", { name: "Add field", exact: true }).click();
        const picker = page.getByRole("dialog", { name: "Add fields" });
        await picker.getByLabel("Search by name or key").fill(extraKey);
        await picker.getByRole("checkbox", { name: /^Inspector estimate/ }).click();
        await picker.getByRole("button", { name: "Add 1 field", exact: true }).click();
        await expect(page.getByLabel("Field label")).toHaveValue("Inspector estimate");
        await page.getByRole("switch", { name: "Required" }).click();
        await page.getByLabel("Minimum", { exact: true }).fill("10");
        await page.getByLabel("Maximum", { exact: true }).fill("1");
        await page.getByRole("button", { name: "Edit Description" }).click();
        await expect(page.getByLabel("Field label")).toHaveValue("Description");
        await expect(page.getByRole("button", { name: "Review changes" })).toBeDisabled();
        await page.getByRole("button", { name: "Edit Inspector estimate" }).click();
        await expect(page.getByRole("switch", { name: "Required" })).toHaveAttribute("aria-checked", "true");
        await expect(page.getByLabel("Minimum", { exact: true })).toHaveValue("10");
        await page.getByLabel("Maximum", { exact: true }).fill("20");
        await expect(page.getByRole("button", { name: "Review changes" })).toBeEnabled();
        await page.getByRole("button", { name: "Remove field" }).click();
        await expect(page.getByRole("button", { name: "Edit Inspector estimate" })).toHaveCount(0);
        await page.getByRole("button", { name: "Edit Description" }).click();
        await expect(page.getByLabel("Field label")).toHaveValue("Description");
        await expect(page.getByRole("button", { name: "Review changes" })).toBeDisabled();
        await page.getByLabel("Field label").fill("Details");
        await page.getByRole("tab", { name: "General" }).click();
        await page.getByRole("tab", { name: "Templates" }).click();
        await expect(page.getByLabel("Field label")).toHaveValue("Details");
        await page.getByRole("button", { name: "Review changes" }).click();
        const confirmation = page.getByRole("dialog", { name: "Review changes" });
        await expect(confirmation).toContainText("Description");
        await expect(confirmation).toContainText("Details");
        await page.getByRole("button", { name: "Keep editing" }).click();
        await page
          .getByRole("region", { name: "Create new version" })
          .getByRole("button", { name: "Cancel", exact: true })
          .click();
      });

      await test.step("Then cancel leaves the original version active", async () => {
        const history = await api.request.get(templatesUrl);
        expect(history.status()).toBe(200);
        expect((await history.json()).data).toEqual([originalVersion]);
      });

      const secondVersion = await test.step("When the manager activates a new label and minimum length", async () => {
        await page.getByRole("button", { name: "Create new version" }).click();
        await page.getByRole("button", { name: "Edit Description" }).click();
        await page.getByLabel("Field label").fill("Details");
        await page.getByLabel("Minimum length").fill("5");
        await page.getByRole("button", { name: "Review changes" }).click();
        const [response] = await Promise.all([
          page.waitForResponse((result) => result.url() === templatesUrl && result.request().method() === "POST"),
          page.getByRole("button", { name: /^Activate version \d+$/ }).click(),
        ]);
        expect(response.status()).toBe(201);
        expect(response.request().postDataJSON()).toMatchObject({
          expectedTemplateVersionId: originalVersion.id,
          fields: [{ fieldId: field.id, labels: { en: "Details" }, required: false, constraints: { minLength: 5 } }],
        });
        return (await response.json()).data;
      });

      await test.step("Then the new version is active and the original Ticket retains its rules and value", async () => {
        await expect(page.getByText("Template activated.", { exact: true })).toBeVisible();
        const history = await api.request.get(templatesUrl);
        expect(history.status()).toBe(200);
        expect((await history.json()).data).toMatchObject([
          { id: originalVersion.id, status: "SUPERSEDED", fields: originalVersion.fields },
          {
            id: secondVersion.id,
            version: 2,
            status: "ACTIVE",
            fields: [{ labels: { en: "Details" }, constraints: { minLength: 5 } }],
          },
        ]);
        const oldTicket = await api.request.get(ticketsUrl + "/" + originalTicket.id);
        expect(oldTicket.status()).toBe(200);
        expect((await oldTicket.json()).data).toMatchObject({
          ticket: { templateVersionId: originalVersion.id, customFields: { description: "Old" } },
          template: { id: originalVersion.id, fields: originalVersion.fields },
        });
        const invalid = await api.request.post(ticketsUrl, {
          headers,
          data: {
            ticketTypeId: type.id,
            expectedTemplateVersionId: secondVersion.id,
            title: key + " invalid",
            status: "Open",
            customFields: { description: "Old" },
          },
        });
        expect(invalid.status()).toBe(400);
        const valid = await api.request.post(ticketsUrl, {
          headers,
          data: {
            ticketTypeId: type.id,
            expectedTemplateVersionId: secondVersion.id,
            title: key + " valid",
            status: "Open",
            customFields: { description: "New content" },
          },
        });
        expect(valid.status()).toBe(201);
        const newTicket = await api.request.get(ticketsUrl + "/" + (await valid.json()).data.id);
        expect(newTicket.status()).toBe(200);
        expect((await newTicket.json()).data).toMatchObject({
          ticket: { templateVersionId: secondVersion.id, customFields: { description: "New content" } },
          template: { id: secondVersion.id },
        });
        const edited = await api.request.patch(ticketsUrl + "/" + originalTicket.id, {
          headers,
          data: { customFields: { description: "OK" } },
        });
        expect(edited.status()).toBe(200);
        const persisted = await api.request.get(ticketsUrl + "/" + originalTicket.id);
        expect(persisted.status()).toBe(200);
        expect((await persisted.json()).data).toMatchObject({
          ticket: { templateVersionId: originalVersion.id, customFields: { description: "OK" } },
          template: { id: originalVersion.id, fields: originalVersion.fields },
        });
      });

      const concurrent =
        await test.step("When another manager activates a version while the editor has unsaved changes", async () => {
          await page.getByRole("button", { name: "Create new version" }).click();
          await page.getByRole("button", { name: "Edit Details" }).click();
          await page.getByLabel("Field label").fill("My draft");
          const result = await api.request.post(templatesUrl, {
            headers,
            data: { expectedTemplateVersionId: secondVersion.id, fields: [] },
          });
          expect(result.status()).toBe(201);
          await page.getByRole("button", { name: "Review changes" }).click();
          const [response] = await Promise.all([
            page.waitForResponse((item) => item.url() === templatesUrl && item.request().method() === "POST"),
            page.getByRole("button", { name: /^Activate version \d+$/ }).click(),
          ]);
          expect(response.status()).toBe(409);
          return (await result.json()).data;
        });

      await test.step("Then the stale editor preserves its draft and requires an explicit review before retry", async () => {
        await expect(page.getByLabel("Field label")).toHaveValue("My draft");
        await expect(page.getByRole("button", { name: "Review changes" })).toBeDisabled();
        await page.getByRole("button", { name: "Refresh current version" }).click();
        await expect(page.getByText("No fields in this version.")).toBeVisible();
        await expect(page.getByRole("button", { name: "Review changes" })).toBeDisabled();
        await page.getByRole("button", { name: "Use reviewed version as base" }).click();
        await expect(page.getByLabel("Field label")).toHaveValue("My draft");
        await expect(page.getByRole("button", { name: "Review changes" })).toBeEnabled();
        const saved = await api.request.get(typeUrl);
        expect(saved.status()).toBe(200);
        expect((await saved.json()).data.currentTemplate).toEqual(concurrent);
      });

      await test.step("When the manager explicitly confirms activation against the reviewed version", async () => {
        await page.getByRole("button", { name: "Review changes" }).click();
        const [response] = await Promise.all([
          page.waitForResponse((item) => item.url() === templatesUrl && item.request().method() === "POST"),
          page.getByRole("button", { name: /^Activate version \d+$/ }).click(),
        ]);
        expect(response.status()).toBe(201);
        expect(response.request().postDataJSON()).toMatchObject({
          expectedTemplateVersionId: concurrent.id,
          fields: [{ fieldId: field.id, labels: { en: "My draft" }, constraints: { minLength: 5 } }],
        });
      });

      await test.step("Then the reviewed draft becomes the next version", async () => {
        await expect(page.getByText("Template activated.", { exact: true })).toBeVisible();
        const response = await api.request.get(templatesUrl);
        expect(response.status()).toBe(200);
        const history = (await response.json()).data;
        expect(history).toHaveLength(4);
        expect(history[2]).toMatchObject({ id: concurrent.id, status: "SUPERSEDED" });
        expect(history[3]).toMatchObject({
          version: 4,
          status: "ACTIVE",
          fields: [{ fieldId: field.id, labels: { en: "My draft" }, constraints: { minLength: 5 } }],
        });
      });
    },
  );

  test(
    "blocks archived field activation and preserves a retired type",
    {
      annotation: [
        { type: "requirement", description: "TICKET-TEMPLATE-FR-0004" },
        { type: "requirement", description: "TICKET-TEMPLATE-FR-0007" },
        { type: "requirement", description: "TICKET-TYPE-FR-0003" },
        { type: "requirement", description: "TICKET-FIELD-UI-0001" },
        { type: "testcase", description: "TICKET-SCREENS-TC-0130:owhwHUCB" },
      ],
    },
    async ({ taskmigo }) => {
      test.setTimeout(90_000);
      const { page, api } = taskmigo;
      const fieldsUrl = new URL("v0/ticket-fields", api.browserApiBaseUrl).href;
      const typesUrl = new URL("v0/ticket-types", api.browserApiBaseUrl).href;
      const headers = { Origin: new URL(api.browserApiBaseUrl).origin, "Content-Type": "application/json" };
      const key = "archive_" + crypto.randomUUID().replaceAll("-", "");

      const { field, type } = await test.step("Given a type with its own registered field", async () => {
        await taskmigo.signIn();
        const registered = await api.request.post(fieldsUrl, {
          headers,
          data: { key, labels: { en: "Archive candidate" }, dataType: "STRING" },
        });
        expect(registered.status()).toBe(201);
        const field = (await registered.json()).data;
        const created = await api.request.post(typesUrl, {
          headers,
          data: { key, name: key, fields: [{ fieldId: field.id, required: false }] },
        });
        expect(created.status()).toBe(201);
        return { field, type: (await created.json()).data };
      });

      const typeUrl = typesUrl + "/" + type.id;
      const templatesUrl = typeUrl + "/templates";
      const original = type.currentTemplate;

      await test.step("When the field is archived and activation is attempted", async () => {
        const archive = await api.request.patch(fieldsUrl + "/" + field.id, {
          headers,
          data: { status: "ARCHIVED" },
        });
        expect(archive.status()).toBe(200);
        const rejected = await api.request.post(templatesUrl, {
          headers,
          data: { expectedTemplateVersionId: original.id, fields: [{ fieldId: field.id, required: false }] },
        });
        expect(rejected.status()).toBe(409);
      });

      await test.step("Then the original snapshot survives and the editor requires removal of the archived field", async () => {
        const history = await api.request.get(templatesUrl);
        expect(history.status()).toBe(200);
        expect((await history.json()).data).toEqual([original]);
        await page.goto("/work/ticket-types/" + type.id);
        await page.getByRole("tab", { name: "Templates" }).click();
        await page.getByRole("button", { name: "Create new version" }).click();
        await expect(page.getByText("This field is archived or unavailable.")).toBeVisible();
        await expect(page.getByRole("button", { name: "Review changes" })).toBeDisabled();
        await page.getByRole("button", { name: "Edit Archive candidate" }).click();
        await page.getByRole("button", { name: "Remove field" }).click();
        await expect(page.getByRole("button", { name: "Review changes" })).toBeEnabled();
      });

      await test.step("When a cross-origin write is attempted and the type is retired", async () => {
        const denied = await api.request.post(templatesUrl, {
          headers: { ...headers, Origin: "https://attacker.example" },
          data: { expectedTemplateVersionId: original.id, fields: [] },
        });
        expect(denied.status()).toBe(403);
        const retired = await api.request.patch(typeUrl, { headers, data: { status: "RETIRED" } });
        expect(retired.status()).toBe(200);
        expect((await retired.json()).data.currentTemplate).toEqual(original);
      });

      await test.step("Then a manager can activate a corrected snapshot without reactivating the type", async () => {
        await page.getByRole("button", { name: "Review changes" }).click();
        const [response] = await Promise.all([
          page.waitForResponse((item) => item.url() === templatesUrl && item.request().method() === "POST"),
          page.getByRole("button", { name: /^Activate version \d+$/ }).click(),
        ]);
        expect(response.status()).toBe(201);
        await expect(page.getByText("Template activated.", { exact: true })).toBeVisible();
        const saved = await api.request.get(typeUrl);
        expect(saved.status()).toBe(200);
        expect((await saved.json()).data).toMatchObject({
          status: "RETIRED",
          currentTemplate: { version: 2, status: "ACTIVE", fields: [] },
        });
        const history = await api.request.get(templatesUrl);
        expect(history.status()).toBe(200);
        expect((await history.json()).data).toMatchObject([
          { id: original.id, status: "SUPERSEDED", fields: original.fields },
          { version: 2, status: "ACTIVE", fields: [] },
        ]);
      });
    },
  );
});
