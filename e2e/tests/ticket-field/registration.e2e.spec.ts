import { expect, test } from "#/sdk";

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
      test.setTimeout(90_000);
      const page = taskmigo.page;
      const api = taskmigo.api;
      const key = "registry_" + crypto.randomUUID().replaceAll("-", "_");
      const fieldsUrl = new URL("v0/ticket-fields", api.browserApiBaseUrl).href;

      await test.step("Given an authenticated Ticket Field manager", async () => {
        await taskmigo.signIn();
      });

      await test.step("When the manager cancels a valid registration", async () => {
        await page.goto("/work/ticket-fields");
        await page.getByRole("button", { name: "Create ticket field", exact: true }).click();
        await page.getByLabel("Key", { exact: true }).fill(key);
        await page.getByLabel(/^Field label/).fill("Canceled field");
        await page.getByLabel("Data type", { exact: true }).click();
        await expect(page.getByRole("option")).toHaveCount(7);
        await page.getByRole("option", { name: "NUMBER", exact: true }).click();
        await page.getByRole("button", { name: "Cancel", exact: true }).click();
      });

      await test.step("Then cancellation leaves the registry unchanged", async () => {
        const response = await api.request.get(fieldsUrl);
        expect(response.status()).toBe(200);
        const { data } = await response.json();
        expect(data.filter((item: { key: string }) => item.key === key)).toEqual([]);
      });

      const created = await test.step("When the manager registers a numeric Field", async () => {
        await page.goto("/work/ticket-fields");
        const create = page.getByRole("button", { name: "Create ticket field", exact: true });
        await create.click();
        await page.getByLabel("Key", { exact: true }).fill(key);
        await page.getByLabel(/^Field label/).fill("Estimated hours");
        await page.getByLabel("Data type", { exact: true }).click();
        await page.getByRole("option", { name: "NUMBER", exact: true }).click();
        const [response] = await Promise.all([
          page.waitForResponse((response) => response.request().method() === "POST" && response.url() === fieldsUrl),
          create.click(),
        ]);
        return response;
      });

      const field = await test.step("Then the new Field has a stable identity and immutable key and type", async () => {
        expect(created.status()).toBe(201);
        const { data } = await created.json();
        expect(data).toMatchObject({ key, labels: { en: "Estimated hours" }, dataType: "NUMBER", status: "ACTIVE" });
        await expect(page).toHaveURL(/\/work\/ticket-fields\/[^/]+$/);
        await expect(page.getByLabel("Key", { exact: true })).toHaveValue(key);
        await expect(page.getByLabel("Key", { exact: true })).toHaveAttribute("readonly", "");
        await expect(page.getByLabel("Data type", { exact: true })).toHaveValue("NUMBER");
        await expect(page.getByLabel("Data type", { exact: true })).toHaveAttribute("readonly", "");
        return data;
      });

      await test.step("When the manager cancels a label change", async () => {
        const name = page.getByLabel(/^Field label/);
        await expect(page.getByRole("button", { name: "Save changes", exact: true })).toBeDisabled();
        await name.fill("Discarded label");
        await page.getByRole("button", { name: "Cancel", exact: true }).click();
        await expect(name).toHaveValue("Estimated hours");
      });

      await test.step("Then the original label is still persisted", async () => {
        const response = await api.request.get(fieldsUrl + "/" + field.id);
        expect(response.status()).toBe(200);
        expect((await response.json()).data).toEqual(field);
      });

      await test.step("When the manager changes the default label and adds a translation", async () => {
        await page.getByLabel(/^Field label/).fill("Effort");
        await page.getByRole("button", { name: "Manage translations" }).click();
        const editor = page.getByRole("dialog", { name: "Translations" });
        await editor.getByRole("button", { name: /^Tiếng Việt/ }).click();
        await editor.getByLabel("Effort").fill("Công sức");
        await editor.getByRole("button", { name: "Done", exact: true }).click();
        await page.getByRole("button", { name: "Save changes", exact: true }).click();
      });

      await test.step("Then the renamed Field retains its identity and query capabilities", async () => {
        await expect(page.getByText("Ticket field saved.", { exact: true })).toBeVisible();
        await page.reload();
        await expect(page.getByLabel(/^Field label/)).toHaveValue("Effort");
        const response = await api.request.get(fieldsUrl + "/" + field.id);
        expect(response.status()).toBe(200);
        expect((await response.json()).data).toEqual({ ...field, labels: { en: "Effort", vi: "Công sức" } });
      });

      await test.step("When the manager attempts to register the same key again", async () => {
        await page.goto("/work/ticket-fields");
        const create = page.getByRole("button", { name: "Create ticket field", exact: true });
        await create.click();
        await page.getByLabel("Key", { exact: true }).fill(key);
        await page.getByLabel(/^Field label/).fill("Duplicate");
        await page.getByLabel("Data type", { exact: true }).click();
        await page.getByRole("option", { name: "STRING", exact: true }).click();
        const [response] = await Promise.all([
          page.waitForResponse((response) => response.request().method() === "POST" && response.url() === fieldsUrl),
          create.click(),
        ]);
        expect(response.status()).toBe(409);
        expect(await response.json()).toMatchObject({
          success: false,
          statusCode: 409,
          error: { code: "DOMAIN_CONFLICT" },
          data: null,
        });
      });

      await test.step("Then the conflict preserves the input and the original registered Field", async () => {
        await expect(page.getByText("Unable to create ticket field")).toBeVisible();
        await expect(page.getByLabel("Key", { exact: true })).toHaveValue(key);
        const response = await api.request.get(fieldsUrl);
        expect(response.status()).toBe(200);
        const { data } = await response.json();
        expect(data.filter((item: { key: string }) => item.key === key)).toEqual([
          { ...field, labels: { en: "Effort", vi: "Công sức" } },
        ]);
      });
      await test.step("When the manager cancels archive and then confirms it with an unsaved label", async () => {
        await page.goto("/work/ticket-fields/" + field.id);
        const name = page.getByLabel(/^Field label/);
        await name.fill("Unsaved label");
        const trigger = page.getByRole("button", { name: "Archive ticket field" });
        await trigger.click();
        const dialog = page.getByRole("alertdialog");
        await expect(dialog.getByText(/irreversible/i)).toBeVisible();
        await dialog.getByRole("button", { name: "Cancel" }).click();
        await expect(trigger).toBeFocused();
        expect((await (await api.request.get(fieldsUrl + "/" + field.id)).json()).data).toMatchObject({
          status: "ACTIVE",
          labels: { en: "Effort", vi: "Công sức" },
        });
        await trigger.click();
        const [response] = await Promise.all([
          page.waitForResponse(
            (result) => result.request().method() === "PATCH" && result.url() === fieldsUrl + "/" + field.id,
          ),
          dialog.getByRole("button", { name: "Archive field" }).click(),
        ]);
        expect(response.status()).toBe(200);
        expect(response.request().postDataJSON()).toEqual({ status: "ARCHIVED" });
        await expect(page.getByText("Archived", { exact: true })).toBeVisible();
        await expect(name).toHaveValue("Unsaved label");
        expect((await (await api.request.get(fieldsUrl + "/" + field.id)).json()).data).toMatchObject({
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
        await name.fill("Archived effort");
        await page.getByRole("button", { name: "Save changes", exact: true }).click();
      });

      await test.step("Then an archived Field can be renamed without changing its identity or status", async () => {
        await expect(page.getByText("Ticket field saved.", { exact: true })).toBeVisible();
        await page.reload();
        await expect(page.getByLabel(/^Field label/)).toHaveValue("Archived effort");
        const response = await api.request.get(fieldsUrl + "/" + field.id);
        expect(response.status()).toBe(200);
        expect((await response.json()).data).toEqual({
          ...field,
          labels: { en: "Archived effort", vi: "Công sức" },
          status: "ARCHIVED",
        });
      });

      await test.step("When the manager attempts to select the archived Field for a new Type", async () => {
        await page.goto("/work/ticket-types");
        await page.getByRole("button", { name: "Create ticket type", exact: true }).click();
        await page.getByRole("button", { name: "Add field", exact: true }).click();
      });

      await test.step("Then only active Fields are selectable", async () => {
        const picker = page.getByRole("dialog", { name: "Add fields" });
        await expect(picker.getByRole("checkbox", { name: /^Description\s*description · STRING$/ })).toBeVisible();
        await picker.getByLabel("Search by name or key").fill(key);
        await expect(picker.getByText("No matching fields.")).toBeVisible();
      });
    },
  );
});
