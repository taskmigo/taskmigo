import {
  accepted,
  defineFixture,
  expect,
  refusal,
  test,
  type Created,
  type TicketDetail,
  type TicketField,
  type TicketTemplate,
  type TicketType,
} from "#/sdk";
import { archive, inspectorField } from "#/fixtures/tickets.ts";

/** The scenario creates this Type itself, because it has the installed Field "description". */
const guide = defineFixture({
  type: { name: "Guide" },
  tickets: { original: { title: "Guide for new colleagues", customFields: { description: "Old" } } },
});

test.describe("Template versions", { tag: ["@feature/ticket-fields", "@feature/ticket-types"] }, () => {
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
      const { page, api, data, web } = taskmigo;
      const { ticketType } = web;
      const createVersion = page.getByRole("button", { name: "Create new version" });
      const label = page.getByLabel("Field label");
      const review = page.getByRole("button", { name: "Review changes" });

      const { type, field, originalTicket } =
        await test.step("Given a Type and a Ticket pinned to its first version", async () => {
          await taskmigo.signIn();
          const field = (await api.get<TicketField[]>("ticket-fields")).find(({ key }) => key === "description")!;
          expect(field).toBeDefined();
          const values = data.values(guide);
          const type = await api.post<TicketType>("ticket-types", {
            ...values.type,
            fields: [{ fieldId: field.id, required: false }],
          });
          const originalTicket = await api.post<Created>("tickets", {
            ...values.tickets.original,
            ticketTypeId: type.id,
          });

          return { type, field, originalTicket };
        });

      const templates = `ticket-types/${type.id}/templates`;
      const originalVersion = type.currentTemplate;
      const readOriginal = () => api.get<TicketDetail>(`tickets/${originalTicket.id}`);
      const activate = () =>
        web.answerTo<TicketTemplate>("POST", templates, () =>
          page.getByRole("button", { name: /^Activate version \d+$/ }).click(),
        );

      await test.step("When the manager reviews an edited field configuration and cancels", async () => {
        const { fields } = await data.load(inspectorField);
        await ticketType.open(type.id);
        await ticketType.openTemplates();
        await page.getByRole("button", { name: "View version 1" }).click();
        await expect(page.getByRole("heading", { name: "Description", exact: true })).toBeVisible();
        await createVersion.click();
        await expect(review).toBeDisabled();
        await ticketType.addField(fields.inspector.key, /^Inspector estimate/);
        await expect(label).toHaveValue("Inspector estimate");
        await page.getByRole("switch", { name: "Required" }).click();
        await page.getByLabel("Minimum", { exact: true }).fill("10");
        await page.getByLabel("Maximum", { exact: true }).fill("1");
        await page.getByRole("button", { name: "Edit Description" }).click();
        await expect(label).toHaveValue("Description");
        await expect(review).toBeDisabled();
        await page.getByRole("button", { name: "Edit Inspector estimate" }).click();
        await expect(page.getByRole("switch", { name: "Required" })).toHaveAttribute("aria-checked", "true");
        await expect(page.getByLabel("Minimum", { exact: true })).toHaveValue("10");
        await page.getByLabel("Maximum", { exact: true }).fill("20");
        await expect(review).toBeEnabled();
        await page.getByRole("button", { name: "Remove field" }).click();
        await expect(page.getByRole("button", { name: "Edit Inspector estimate" })).toHaveCount(0);
        await page.getByRole("button", { name: "Edit Description" }).click();
        await expect(label).toHaveValue("Description");
        await expect(review).toBeDisabled();
        await label.fill("Details");
        await page.getByRole("tab", { name: "General" }).click();
        await ticketType.openTemplates();
        await expect(label).toHaveValue("Details");
        await review.click();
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
        expect(await api.get(templates)).toEqual([originalVersion]);
      });

      const secondVersion = await test.step("When the manager activates a new label and minimum length", async () => {
        await createVersion.click();
        await page.getByRole("button", { name: "Edit Description" }).click();
        await label.fill("Details");
        await page.getByLabel("Minimum length").fill("5");
        await review.click();
        const activated = await activate();
        accepted(activated, 201);
        expect(activated.sent).toMatchObject({
          expectedTemplateVersionId: originalVersion.id,
          fields: [{ fieldId: field.id, labels: { en: "Details" }, required: false, constraints: { minLength: 5 } }],
        });

        return activated.body.data;
      });

      await test.step("Then the new version is active and the original Ticket retains its rules and value", async () => {
        await expect(page.getByText("Template activated.", { exact: true })).toBeVisible();
        expect(await api.get(templates)).toMatchObject([
          { id: originalVersion.id, status: "SUPERSEDED", fields: originalVersion.fields },
          {
            id: secondVersion.id,
            version: 2,
            status: "ACTIVE",
            fields: [{ labels: { en: "Details" }, constraints: { minLength: 5 } }],
          },
        ]);
        expect(await readOriginal()).toMatchObject({
          ticket: { templateVersionId: originalVersion.id, customFields: { description: "Old" } },
          template: { id: originalVersion.id, fields: originalVersion.fields },
        });
        const invalid = await api.send("POST", "tickets", {
          data: {
            ticketTypeId: type.id,
            expectedTemplateVersionId: secondVersion.id,
            title: "Too short",
            status: "Open",
            customFields: { description: "Old" },
          },
        });
        expect(invalid).toMatchObject(refusal(400));
        const valid = await api.post<Created>("tickets", {
          ticketTypeId: type.id,
          expectedTemplateVersionId: secondVersion.id,
          title: "Long enough",
          status: "Open",
          customFields: { description: "New content" },
        });
        expect(await api.get(`tickets/${valid.id}`)).toMatchObject({
          ticket: { templateVersionId: secondVersion.id, customFields: { description: "New content" } },
          template: { id: secondVersion.id },
        });
        await api.patch(`tickets/${originalTicket.id}`, { customFields: { description: "OK" } });
        expect(await readOriginal()).toMatchObject({
          ticket: { templateVersionId: originalVersion.id, customFields: { description: "OK" } },
          template: { id: originalVersion.id, fields: originalVersion.fields },
        });
      });

      const concurrent =
        await test.step("When another manager activates a version while the editor has unsaved changes", async () => {
          await createVersion.click();
          await page.getByRole("button", { name: "Edit Details" }).click();
          await label.fill("My draft");
          const template = await api.post<TicketTemplate>(templates, {
            expectedTemplateVersionId: secondVersion.id,
            fields: [],
          });
          await review.click();
          expect(await activate()).toMatchObject(refusal(409));

          return template;
        });

      await test.step("Then the stale editor preserves its draft and requires an explicit review before retry", async () => {
        await expect(label).toHaveValue("My draft");
        await expect(review).toBeDisabled();
        await page.getByRole("button", { name: "Refresh current version" }).click();
        await expect(page.getByText("No fields in this version.")).toBeVisible();
        await expect(review).toBeDisabled();
        await page.getByRole("button", { name: "Use reviewed version as base" }).click();
        await expect(label).toHaveValue("My draft");
        await expect(review).toBeEnabled();
        const { currentTemplate } = await api.get<TicketType>(`ticket-types/${type.id}`);
        expect(currentTemplate).toEqual(concurrent);
      });

      await test.step("When the manager explicitly confirms activation against the reviewed version", async () => {
        await review.click();
        const activated = await activate();
        accepted(activated, 201);
        expect(activated.sent).toMatchObject({
          expectedTemplateVersionId: concurrent.id,
          fields: [{ fieldId: field.id, labels: { en: "My draft" }, constraints: { minLength: 5 } }],
        });
      });

      await test.step("Then the reviewed draft becomes the next version", async () => {
        await expect(page.getByText("Template activated.", { exact: true })).toBeVisible();
        const history = await api.get<TicketTemplate[]>(templates);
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
      const { page, api, data, web } = taskmigo;
      const { ticketType } = web;
      const createVersion = page.getByRole("button", { name: "Create new version" });
      const review = page.getByRole("button", { name: "Review changes" });

      const { field, type } = await test.step("Given a type with its own registered field", async () => {
        await taskmigo.signIn();
        const { fields, type } = await data.create(archive);

        return { field: fields.candidate, type };
      });

      const typePath = `ticket-types/${type.id}`;
      const templates = `${typePath}/templates`;
      const original = type.currentTemplate;

      await test.step("When the field is archived and activation is attempted", async () => {
        await api.patch(`ticket-fields/${field.id}`, { status: "ARCHIVED" });
        const rejected = await api.send("POST", templates, {
          data: { expectedTemplateVersionId: original.id, fields: [{ fieldId: field.id, required: false }] },
        });
        expect(rejected).toMatchObject(refusal(409));
      });

      await test.step("Then the original snapshot survives and the editor requires removal of the archived field", async () => {
        expect(await api.get(templates)).toEqual([original]);
        await ticketType.open(type.id);
        await ticketType.openTemplates();
        await createVersion.click();
        await expect(page.getByText("This field is archived or unavailable.")).toBeVisible();
        await expect(review).toBeDisabled();
        await page.getByRole("button", { name: "Edit Archive candidate" }).click();
        await page.getByRole("button", { name: "Remove field" }).click();
        await expect(review).toBeEnabled();
      });

      await test.step("When a cross-origin write is attempted and the type is retired", async () => {
        const denied = await api.send("POST", templates, {
          origin: "https://attacker.example",
          data: { expectedTemplateVersionId: original.id, fields: [] },
        });
        expect(denied.status).toBe(403);
        const retired = await api.patch<TicketType>(typePath, { status: "RETIRED" });
        expect(retired.currentTemplate).toEqual(original);
      });

      await test.step("Then a manager can activate a corrected snapshot without reactivating the type", async () => {
        await review.click();
        const activated = await web.answerTo("POST", templates, () =>
          page.getByRole("button", { name: /^Activate version \d+$/ }).click(),
        );
        accepted(activated, 201);
        await expect(page.getByText("Template activated.", { exact: true })).toBeVisible();
        expect(await api.get(typePath)).toMatchObject({
          status: "RETIRED",
          currentTemplate: { version: 2, status: "ACTIVE", fields: [] },
        });
        expect(await api.get(templates)).toMatchObject([
          { id: original.id, status: "SUPERSEDED", fields: original.fields },
          { version: 2, status: "ACTIVE", fields: [] },
        ]);
      });
    },
  );
});
