import { expect, test } from "#/sdk";

test.describe("Multiple selections", () => {
  test(
    "stores several ENUM options, finds Tickets by one of them and clears them",
    {
      annotation: [
        { type: "requirement", description: "TICKET-FIELD-FR-0008" },
        { type: "requirement", description: "TICKET-FIELD-FR-0009" },
        { type: "requirement", description: "TICKET-QUERY-FR-0006" },
      ],
    },
    async ({ taskmigo }) => {
      test.setTimeout(90_000);
      const { page, api } = taskmigo;
      const key = "multiple_" + crypto.randomUUID().replaceAll("-", "");
      const title = key + " ticket";
      const fieldsUrl = new URL("v0/ticket-fields", api.browserApiBaseUrl).href;
      const typesUrl = new URL("v0/ticket-types", api.browserApiBaseUrl).href;
      const ticketsUrl = new URL("v0/tickets", api.browserApiBaseUrl).href;
      const headers = { Origin: new URL(api.browserApiBaseUrl).origin, "Content-Type": "application/json" };

      const ticketTypeId =
        await test.step("Given a manager created a Type whose ENUM field allows several options", async () => {
          await taskmigo.signIn();
          const registered = await api.request.post(fieldsUrl, {
            headers,
            data: { key, labels: { en: "Components" }, dataType: "ENUM" },
          });
          expect(registered.status()).toBe(201);
          await page.goto("/work/ticket-types");
          const createType = page.getByRole("button", { name: "Create ticket type", exact: true });
          await page.getByRole("link", { name: "Create ticket type", exact: true }).click();
          await page.getByLabel("Key", { exact: true }).fill(key);
          await page.getByLabel("Name", { exact: true }).fill(key);
          await page.getByRole("button", { name: "Add field", exact: true }).click();
          const picker = page.getByRole("dialog", { name: "Add fields" });
          await picker.getByLabel("Search by name or key").fill(key);
          await picker.getByRole("checkbox", { name: /^Components/ }).click();
          await picker.getByRole("button", { name: "Add 1 field", exact: true }).click();
          await page.getByRole("switch", { name: "Allow multiple selections" }).click();
          const options = [
            ["web", "Web application"],
            ["mobile", "Mobile application"],
            ["api", "Public API"],
          ] as const;
          for (const [index, [optionKey, label]] of options.entries()) {
            await page.getByRole("button", { name: "Add option", exact: true }).click();
            await page.getByLabel(`Key of option ${index + 1}`, { exact: true }).fill(optionKey);
            await page.getByLabel(`English label of option ${index + 1}`, { exact: true }).fill(label);
          }
          const [created] = await Promise.all([
            page.waitForResponse((value) => value.request().method() === "POST" && value.url() === typesUrl),
            createType.click(),
          ]);
          expect(created.status()).toBe(201);
          return (await created.json()).data.id;
        });

      const components = page.getByLabel("Components", { exact: true });

      const ticketUrl = await test.step("When the editor selects options in another order", async () => {
        await page.goto("/work/tickets/new");
        await page.getByLabel("Ticket type").click();
        await page.getByRole("option", { name: key, exact: true }).click();
        await page.getByLabel("Title", { exact: true }).fill(title);
        await page.getByLabel("Status", { exact: true }).fill("Open");
        await components.click();
        await page.getByRole("option", { name: "Public API", exact: true }).click();
        await page.getByRole("option", { name: "Web application", exact: true }).click();
        await page.keyboard.press("Escape");
        const [response] = await Promise.all([
          page.waitForResponse((value) => value.request().method() === "POST" && value.url() === ticketsUrl),
          page.getByRole("button", { name: "Create ticket", exact: true }).click(),
        ]);
        expect(response.status()).toBe(201);
        return ticketsUrl + "/" + (await response.json()).data.id;
      });

      const readValue = async () => {
        const response = await api.request.get(ticketUrl);
        expect(response.status()).toBe(200);
        return (await response.json()).data.ticket.customFields[key];
      };

      const matches = async (filterBy: string) => {
        const response = await api.request.get(ticketsUrl, { params: { ticketTypeId, filterBy } });
        expect(response.status()).toBe(200);
        return (await response.json()).data.map((ticket: { title: string }) => ticket.title);
      };

      await test.step("Then the value follows the option order and each option finds the Ticket", async () => {
        expect(await readValue()).toEqual(["web", "api"]);
        expect(await matches(`contains(object.${key}, "api")`)).toEqual([title]);
        expect(await matches(`contains(object.${key}, "mobile")`)).toEqual([]);
        expect(await matches(`object.${key} == "api"`)).toEqual([]);
      });

      await test.step("When the editor removes every option", async () => {
        await page.goto("/work/tickets/" + ticketUrl.slice(ticketUrl.lastIndexOf("/") + 1));
        await page.getByRole("button", { name: "Edit ticket" }).click();
        await page.getByRole("button", { name: "Remove Web application" }).click();
        await page.getByRole("button", { name: "Remove Public API" }).click();
        await page.getByRole("button", { name: "Save changes" }).click();
        await expect(page.getByRole("heading", { name: title, exact: true })).toBeVisible();
      });

      await test.step("Then the Ticket has no value for the field", async () => {
        expect(await readValue()).toBeUndefined();
        expect(await matches(`object.${key} == null`)).toEqual([title]);
      });
    },
  );
});
