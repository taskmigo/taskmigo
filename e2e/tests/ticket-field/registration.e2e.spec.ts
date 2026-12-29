import { accepted, expect, refusal, test, type TicketField } from "#/sdk";
import { effort } from "#/fixtures/tickets.ts";

test.describe("Registration and default label", () => {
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
      const cancel = page.getByRole("button", { name: "Cancel", exact: true });
      const save = page.getByRole("button", { name: "Save changes", exact: true });
      const readRegistered = async () =>
        (await api.get<TicketField[]>("ticket-fields")).filter((field) => field.key === key);
      const readField = (id: string) => api.get<TicketField>(`ticket-fields/${id}`);

      await test.step("Given an authenticated Ticket Field manager", async () => {
        await taskmigo.signIn();
      });

      await test.step("When the manager cancels a valid registration", async () => {
        await page.goto("/work/ticket-fields");
        await create.click();
        await keyInput.fill(key);
        await label.fill("Canceled field");
        await dataType.click();
        await expect(page.getByRole("option")).toHaveCount(7);
        await page.getByRole("option", { name: type, exact: true }).click();
        await cancel.click();
      });

      await test.step("Then cancellation leaves the registry unchanged", async () => {
        expect(await readRegistered()).toEqual([]);
      });

      const created = await test.step("When the manager registers a numeric Field", async () => {
        await page.goto("/work/ticket-fields");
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
        await expect(page).toHaveURL(/\/work\/ticket-fields\/[^/]+$/);
        await expect(keyInput).toHaveValue(key);
        await expect(keyInput).toHaveAttribute("readonly", "");
        await expect(dataType).toHaveValue(type);
        await expect(dataType).toHaveAttribute("readonly", "");

        return field;
      });

      await test.step("When the manager cancels a label change", async () => {
        await expect(save).toBeDisabled();
        await label.fill("Discarded label");
        await cancel.click();
        await expect(label).toHaveValue(labels.en);
      });

      await test.step("Then the original label is still persisted", async () => {
        expect(await readField(field.id)).toEqual(field);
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

      await test.step("When the manager attempts to register the same key again", async () => {
        await page.goto("/work/ticket-fields");
        await create.click();
        await keyInput.fill(key);
        await label.fill("Duplicate");
        await dataType.click();
        await page.getByRole("option", { name: "STRING", exact: true }).click();
        const rejected = await web.answerTo("POST", "ticket-fields", () => create.click());
        expect(rejected).toMatchObject(refusal(409, "DOMAIN_CONFLICT"));
      });

      await test.step("Then the conflict preserves the input and the original registered Field", async () => {
        await expect(page.getByText("Unable to create ticket field")).toBeVisible();
        await expect(keyInput).toHaveValue(key);
        expect(await readRegistered()).toEqual([{ ...field, labels: { en: "Effort", vi: "Công sức" } }]);
      });
      await test.step("When the manager cancels archive and then confirms it with an unsaved label", async () => {
        await page.goto("/work/ticket-fields/" + field.id);
        await label.fill("Unsaved label");
        const trigger = page.getByRole("button", { name: "Archive ticket field" });
        await trigger.click();
        const dialog = page.getByRole("alertdialog");
        await expect(dialog.getByText(/irreversible/i)).toBeVisible();
        await dialog.getByRole("button", { name: "Cancel" }).click();
        await expect(trigger).toBeFocused();
        expect(await readField(field.id)).toMatchObject({
          status: "ACTIVE",
          labels: { en: "Effort", vi: "Công sức" },
        });
        await trigger.click();
        const archived = await web.answerTo("PATCH", `ticket-fields/${field.id}`, () =>
          dialog.getByRole("button", { name: "Archive field" }).click(),
        );
        accepted(archived);
        expect(archived.sent).toEqual({ status: "ARCHIVED" });
        await expect(page.getByText("Archived", { exact: true })).toBeVisible();
        await expect(label).toHaveValue("Unsaved label");
        expect(await readField(field.id)).toMatchObject({
          status: "ARCHIVED",
          labels: { en: "Effort", vi: "Công sức" },
        });
        await page.goto("/work/ticket-fields");
        await expect(
          page
            .getByRole("link", { name: "Effort", exact: true })
            .and(page.locator(`a[href="/work/ticket-fields/${field.id}"]`))
            .filter({ visible: true }),
        ).toBeVisible();
        await page.goto("/work/ticket-fields/" + field.id);
        await label.fill("Archived effort");
        await save.click();
      });

      await test.step("Then an archived Field can be renamed without changing its identity or status", async () => {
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
