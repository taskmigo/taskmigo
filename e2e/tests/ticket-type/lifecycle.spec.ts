import { expect, test } from "#/sdk";

test.describe("Lifecycle", () => {
  test(
    "manages a Ticket Type lifecycle and preserves existing Tickets",
    {
      annotation: [
        { type: "requirement", description: "TICKET-TYPE-FR-0003" },
        { type: "requirement", description: "TICKET-TYPE-FR-0004" },
        { type: "requirement", description: "TICKET-TYPE-UI-0001" },
      ],
    },
    async ({ taskmigo }) => {
      test.setTimeout(90_000);
      const page = taskmigo.page;
      const api = taskmigo.api;
      const key = "lifecycle_" + Date.now();
      const original = "Lifecycle " + key;
      const renamed = original + " renamed";
      const title = original + " ticket";
      const typesUrl = new URL("v0/ticket-types", api.browserApiBaseUrl).href;
      const ticketsUrl = new URL("v0/tickets", api.browserApiBaseUrl).href;
      const headers = { Origin: new URL(api.browserApiBaseUrl).origin, "Content-Type": "application/json" };

      await test.step("Given an authenticated Ticket Type manager", async () => {
        await taskmigo.signIn();
      });

      const createdType = await test.step("When the manager creates a Ticket Type with an initial field", async () => {
        await page.goto("/work/ticket-types");
        const createType = page.getByRole("button", { name: "Create ticket type", exact: true });
        await page.getByRole("link", { name: "Create ticket type", exact: true }).click();
        await page.getByLabel("Key", { exact: true }).fill(key);
        await page.getByLabel("Name", { exact: true }).fill(original);
        await page.getByRole("button", { name: "Add field", exact: true }).click();
        const picker = page.getByRole("dialog", { name: "Add fields" });
        await picker.getByLabel("Search by name or key").fill("description");
        await picker.getByRole("checkbox", { name: /^Description\s*description · STRING$/ }).click();
        await picker.getByRole("button", { name: "Add 1 field", exact: true }).click();

        const [createdType] = await Promise.all([
          page.waitForResponse((response) => response.request().method() === "POST" && response.url() === typesUrl),
          createType.click(),
        ]);
        return createdType;
      });

      const { type, template, typePage } =
        await test.step("Then the Type has an active initial Template and immutable key", async () => {
          expect(createdType.status()).toBe(201);
          const { data: type } = await createdType.json();
          const template = type.currentTemplate;
          expect(type).toMatchObject({ key, name: original, status: "ACTIVE" });
          expect(template).toMatchObject({
            version: 1,
            status: "ACTIVE",
            fields: [{ key: "description", labels: { en: "Description" }, dataType: "STRING", required: false }],
          });
          expect(template.fields).toHaveLength(1);
          await expect(page).toHaveURL(/\/work\/ticket-types\/(?!new$)[^/]+$/);
          const typePage = page.url();
          await expect(page.getByLabel("Key", { exact: true })).toHaveValue(key);
          await expect(page.getByLabel("Key", { exact: true })).toHaveAttribute("readonly", "");
          return { type, template, typePage };
        });

      const typeUrl = typesUrl + "/" + type.id;

      const readType = async (status: "ACTIVE" | "RETIRED") => {
        const response = await api.request.get(typeUrl);
        expect(response.status()).toBe(200);
        const { data } = await response.json();
        expect(data).toMatchObject({
          id: type.id,
          key,
          name: renamed,
          status,
          color: type.color,
          icon: type.icon,
        });
        expect(data.currentTemplate).toEqual(template);
        const history = await api.request.get(typeUrl + "/templates");
        expect(history.status()).toBe(200);
        expect((await history.json()).data).toEqual([template]);
      };

      await test.step("When the manager renames the Type", async () => {
        await page.getByLabel("Name", { exact: true }).fill(renamed);
        await page.getByRole("button", { name: "Save changes", exact: true }).click();
      });

      await test.step("Then the Type is renamed without changing its Template", async () => {
        await expect(page.getByText("Ticket type saved.", { exact: true })).toBeVisible();
        await readType("ACTIVE");
      });

      const createdTicket = await test.step("When a Ticket is created using the renamed Type", async () => {
        await page.goto("/work/tickets/new");
        await page.getByLabel("Ticket type", { exact: true }).click();
        await page.getByRole("option", { name: renamed, exact: true }).click();
        await page.getByLabel("Title", { exact: true }).fill(title);
        await page.getByLabel("Status", { exact: true }).fill("Open");
        await page.getByRole("button", { name: "Markdown", exact: true }).click();
        await page.getByLabel("Description", { exact: true }).fill("Historical description");

        const [createdTicket] = await Promise.all([
          page.waitForResponse((response) => response.request().method() === "POST" && response.url() === ticketsUrl),
          page.getByRole("button", { name: "Create ticket", exact: true }).click(),
        ]);
        return createdTicket;
      });

      const { payload, ticket } =
        await test.step("Then creation uses the active Template and preserves its values", async () => {
          expect(createdTicket.status()).toBe(201);
          const payload = createdTicket.request().postDataJSON();
          expect(payload).toMatchObject({
            ticketTypeId: type.id,
            expectedTemplateVersionId: template.id,
            title,
            status: "Open",
            customFields: { description: "Historical description" },
          });
          const { data: ticket } = await createdTicket.json();
          await expect(page).toHaveURL(/\/work\/tickets$/);
          return { payload, ticket };
        });

      const ticketUrl = ticketsUrl + "/" + ticket.id;
      const ticketPage = "/work/tickets/" + ticket.id;

      await test.step("When the manager requests retirement", async () => {
        await page.goto(typePage);
        await page.getByLabel("Status", { exact: true }).click();
        await page.getByRole("option", { name: "Retired", exact: true }).click();
        await page.getByRole("button", { name: "Save changes", exact: true }).click();
      });

      await test.step("Then retirement requires confirmation and the Type remains active", async () => {
        await expect(page.getByRole("button", { name: "Confirm retirement" })).toBeVisible();
        await readType("ACTIVE");
      });

      await test.step("When the manager dismisses retirement and discards the edit", async () => {
        await page.getByRole("button", { name: "Keep editing" }).click();
        await page
          .getByRole("region", { name: "Properties", exact: true })
          .getByRole("button", { name: "Cancel", exact: true })
          .click();
      });

      await test.step("Then retirement is canceled without changing persisted metadata", async () => {
        await expect(page.getByRole("button", { name: "Save changes", exact: true })).toBeDisabled();
        await readType("ACTIVE");
      });

      await test.step("When the manager confirms retirement", async () => {
        await page.getByLabel("Status", { exact: true }).click();
        await page.getByRole("option", { name: "Retired", exact: true }).click();
        await page.getByRole("button", { name: "Save changes", exact: true }).click();
        await page.getByRole("button", { name: "Confirm retirement" }).click();
      });

      await test.step("Then retirement persists and the Type is unavailable for new Tickets", async () => {
        await expect(page.getByText("New Tickets cannot use a retired Type.", { exact: true })).toBeVisible();
        await page.reload();
        await expect(page.getByText("New Tickets cannot use a retired Type.", { exact: true })).toBeVisible();
        await readType("RETIRED");
        await expect(page.getByLabel("Name", { exact: true })).toHaveValue(renamed);

        await page.goto("/work/tickets/new");
        await page.getByLabel("Ticket type", { exact: true }).click();
        await expect(page.getByRole("option", { name: "Task", exact: true })).toBeVisible();
        await expect(page.getByRole("option", { name: renamed, exact: true })).toHaveCount(0);
      });

      const rejectedTitle = title + " after retirement";
      const rejectedPayload = { ...payload, title: rejectedTitle };

      const rejected = await test.step("When creation with the retired Type is attempted", async () => {
        return api.request.post(ticketsUrl, { headers, data: rejectedPayload });
      });

      await test.step("Then creation is rejected and the existing Ticket remains", async () => {
        expect(rejected.status()).toBe(409);
        expect(await rejected.json()).toMatchObject({
          success: false,
          statusCode: 409,
          error: { code: "DOMAIN_CONFLICT" },
          data: null,
        });
        const scopedTickets = await api.request.get(ticketsUrl, { params: { ticketTypeId: type.id } });
        expect(scopedTickets.status()).toBe(200);
        expect((await scopedTickets.json()).data).toMatchObject([{ id: ticket.id, title }]);
      });

      const readTicket = async (expectedTitle: string) => {
        const response = await api.request.get(ticketUrl);
        expect(response.status()).toBe(200);
        const { data } = await response.json();
        expect(data.ticket).toMatchObject({
          id: ticket.id,
          ticketTypeId: type.id,
          templateVersionId: template.id,
          title: expectedTitle,
          status: "Open",
          customFields: { description: "Historical description" },
        });
        expect(data.template).toEqual(template);
      };

      await test.step("When the existing Ticket is opened", async () => {
        await page.goto(ticketPage);
      });

      await test.step("Then the historical Ticket and its original values remain readable", async () => {
        await readTicket(title);
        await expect(page.getByRole("heading", { name: title, exact: true })).toBeVisible();
        await expect(page.getByRole("region", { name: "Ticket description" })).toContainText("Historical description");
      });

      const editedTitle = title + " edited while retired";

      await test.step("When the existing Ticket is edited while its Type is retired", async () => {
        await page.getByRole("button", { name: "Edit ticket" }).click();
        await page.getByLabel("Title", { exact: true }).fill(editedTitle);
        await page.getByRole("button", { name: "Save changes", exact: true }).click();
      });

      await test.step("Then the change persists without replacing its Template", async () => {
        await expect(page.getByRole("heading", { name: editedTitle, exact: true })).toBeVisible();
        await readTicket(editedTitle);
      });

      await test.step("When the manager reactivates the Type", async () => {
        await page.goto(typePage);
        await page.getByLabel("Status", { exact: true }).click();
        await page.getByRole("option", { name: "Active", exact: true }).click();
        await page.getByRole("button", { name: "Save changes", exact: true }).click();
      });

      await test.step("Then the Type is active with its unchanged Template", async () => {
        await expect(page.getByText("Ticket type saved.", { exact: true })).toBeVisible();
        await readType("ACTIVE");
        await expect(page.getByText("New Tickets cannot use a retired Type.", { exact: true })).toHaveCount(0);
        await page.goto(typePage);
        await expect(page.getByLabel("Key", { exact: true })).toHaveValue(key);
        const badge = page.locator("[data-appearance-badge]").filter({ hasText: renamed, visible: true }).first();
        await expect(badge).toHaveText(renamed);
        await expect(badge).toHaveAttribute("data-appearance-icon", type.icon);
        await expect
          .poll(() =>
            badge.evaluate((element) =>
              element instanceof HTMLElement ? element.style.getPropertyValue("--x-appearance-color") : "",
            ),
          )
          .toBe(type.color);
        await page.getByRole("tab", { name: "Templates" }).click();
        await expect(page.getByRole("heading", { name: "Templates", exact: true })).toBeVisible();
        await expect(page.getByRole("button", { name: "View version 1" })).toBeVisible();
        await page.goto("/work/ticket-types");
        await expect(page.getByRole("link", { name: renamed, exact: true }).filter({ visible: true })).toBeVisible();
      });

      const accepted = await test.step("When another Ticket is created with the reactivated Type", async () => {
        await page.goto("/work/tickets/new");
        await page.getByLabel("Ticket type", { exact: true }).click();
        await expect(page.getByRole("option", { name: renamed, exact: true })).toBeVisible();
        const accepted = await api.request.post(ticketsUrl, { headers, data: rejectedPayload });
        return accepted;
      });

      await test.step("Then the new Ticket is accepted and historical values remain intact", async () => {
        expect(accepted.status()).toBe(201);
        const { data: newTicket } = await accepted.json();
        const newDetail = await api.request.get(ticketsUrl + "/" + newTicket.id);
        expect(newDetail.status()).toBe(200);
        expect((await newDetail.json()).data.ticket).toMatchObject({
          ticketTypeId: type.id,
          templateVersionId: template.id,
          title: rejectedTitle,
        });
        await readTicket(editedTitle);
      });
    },
  );
});
