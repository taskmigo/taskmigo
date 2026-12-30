import { accepted, expect, refusal, test, type TicketField } from "#/sdk";
import { effort } from "#/fixtures/tickets.ts";

test.describe("Registration and default label", { tag: ["@feature/ticket-fields", "@feature/ticket-types"] }, () => {
  test(
    "Registers a field and renames it without changing identity or type",
    {
      annotation: [
        { type: "requirement", description: "TICKET-FIELD-FR-0004" },
        { type: "requirement", description: "TICKET-FIELD-FR-0005" },
        { type: "requirement", description: "TICKET-FIELD-FR-0006" },
        { type: "requirement", description: "TICKET-FIELD-FR-0007" },
        { type: "requirement", description: "TICKET-FIELD-UI-0001" },
        { type: "testcase", description: "TICKETS-TC-0002:ZIbEmL95" },
        { type: "testcase", description: "TICKET-SCREENS-TC-0124:v7d7YIrL" },
      ],
    },
    async ({ taskmigo }) => {
      const { page, api, data, web } = taskmigo;
      const effortField = data.values(effort).fields.effort;
      const { key, labels, dataType: type } = effortField;
      const create = page.getByRole("button", { name: "Create ticket field", exact: true });
      const keyInput = page.getByLabel("Key", { exact: true });
      const label = page.getByLabel(/^Field label/);
      const dataType = page.getByLabel("Data type", { exact: true });
      const save = page.getByRole("button", { name: "Save changes", exact: true });
      const readField = (id: string) => api.get<TicketField>(`ticket-fields/${id}`);

      await test.step("Given an authenticated Ticket Field manager", async () => {
        await taskmigo.signIn();
      });

      const created = await test.step("When the manager registers a numeric Field", async () => {
        await page.goto("/org/default/ticket-fields");
        await create.click();
        await keyInput.fill(key);
        await label.fill(labels.en);
        await dataType.click();
        await page.getByRole("option", { name: type, exact: true }).click();

        return web.answerTo<TicketField>("POST", "ticket-fields", () => create.click());
      });

      const field = await test.step("Then the new Field has a stable identity and immutable key and type", async () => {
        const field = accepted(created, 201);
        expect(field).toMatchObject({ ...effortField, status: "ACTIVE" });
        await expect(page).toHaveURL(/\/org\/default\/ticket-fields\/[^/]+$/);
        await expect(keyInput).toHaveValue(key);
        await expect(keyInput).toHaveAttribute("readonly", "");
        await expect(dataType).toHaveValue(type);
        await expect(dataType).toHaveAttribute("readonly", "");

        return field;
      });

      await test.step("When the manager changes the default label and adds a translation", async () => {
        await label.fill("Effort");
        await page.getByRole("button", { name: "Manage translations" }).click();
        const editor = page.getByRole("dialog", { name: "Translations" });
        await editor.getByRole("button", { name: /^Tiếng Việt/ }).click();
        await editor.getByLabel("Effort").fill("Công sức");
        await editor.getByRole("button", { name: "Done", exact: true }).click();
        await save.click();
      });

      await test.step("Then the renamed Field retains its identity and query capabilities", async () => {
        await expect(page.getByText("Ticket field saved.", { exact: true })).toBeVisible();
        await page.reload();
        await expect(label).toHaveValue("Effort");
        expect(await readField(field.id)).toEqual({ ...field, labels: { en: "Effort", vi: "Công sức" } });
      });

      const rejected = await test.step("When the manager attempts to register the same key again", async () => {
        await page.goto("/org/default/ticket-fields");
        await create.click();
        await keyInput.fill(key);
        await label.fill("Duplicate");
        await dataType.click();
        await page.getByRole("option", { name: "STRING", exact: true }).click();

        return web.answerTo("POST", "ticket-fields", () => create.click());
      });

      await test.step("Then the conflict keeps the input", async () => {
        expect(rejected).toMatchObject(refusal(409, "DOMAIN_CONFLICT"));
        await expect(page.getByText("Unable to create ticket field")).toBeVisible();
        await expect(keyInput).toHaveValue(key);
      });

      await test.step("When the manager archives the Field with an unsaved label", async () => {
        await page.goto("/org/default/ticket-fields/" + field.id);
        await label.fill("Unsaved label");
        await page.getByRole("button", { name: "Archive ticket field" }).click();
        const dialog = page.getByRole("alertdialog");
        const archived = await web.answerTo("PATCH", `ticket-fields/${field.id}`, () =>
          dialog.getByRole("button", { name: "Archive field" }).click(),
        );
        accepted(archived);
        expect(archived.sent).toEqual({ status: "ARCHIVED" });
      });

      await test.step("Then the Field is archived with its saved labels and stays in the list", async () => {
        await expect(page.getByText("Archived", { exact: true })).toBeVisible();
        await expect(label).toHaveValue("Unsaved label");
        expect(await readField(field.id)).toMatchObject({
          status: "ARCHIVED",
          labels: { en: "Effort", vi: "Công sức" },
        });
        await page.goto("/org/default/ticket-fields");
        await expect(
          page
            .getByRole("link", { name: "Effort", exact: true })
            .and(page.locator(`a[href="/org/default/ticket-fields/${field.id}"]`))
            .filter({ visible: true }),
        ).toBeVisible();
      });

      await test.step("When the manager renames the archived Field", async () => {
        await page.goto("/org/default/ticket-fields/" + field.id);
        await label.fill("Archived effort");
        await save.click();
      });

      await test.step("Then only its label changes", async () => {
        await expect(page.getByText("Ticket field saved.", { exact: true })).toBeVisible();
        await page.reload();
        await expect(label).toHaveValue("Archived effort");
        expect(await readField(field.id)).toEqual({
          ...field,
          labels: { en: "Archived effort", vi: "Công sức" },
          status: "ARCHIVED",
        });
      });

      await test.step("When the manager attempts to select the archived Field for a new Type", async () => {
        await web.ticketType.startCreating();
        await web.ticketType.openFieldPicker();
      });

      await test.step("Then only active Fields are selectable", async () => {
        const { fieldPicker, fieldSearch } = web.ticketType;
        await expect(fieldPicker.getByRole("checkbox", { name: /^Description\s*description · STRING$/ })).toBeVisible();
        await fieldSearch.fill(key);
        await expect(fieldPicker.getByText("No matching fields.")).toBeVisible();
      });
    },
  );
});
