import { expect, test } from "#/sdk";

test.describe("Separate work", () => {
  test(
    "Keeps the work of a second Organization apart",
    {
      annotation: [
        { type: "testcase", description: "WORKSPACE-TC-0151:73FFORzx" },
        { type: "testcase", description: "WORKSPACE-TC-0154:T3k0V9cY" },
        { type: "testcase", description: "WORKSPACE-TC-0155:wl1ykE0j" },
        { type: "testcase", description: "WORKSPACE-TC-0157:mbnnonxX" },
        { type: "testcase", description: "WORKSPACE-TC-0158:p8L3FGH5" },
        { type: "testcase", description: "WORKSPACE-TC-0159:ufmV3lSy" },
        { type: "testcase", description: "WORKSPACE-TC-0164:rdOpf3m1" },
        { type: "requirement", description: "WORKSPACE-FR-0003" },
        { type: "requirement", description: "WORKSPACE-FR-0005" },
        { type: "requirement", description: "WORKSPACE-AC-0009" },
        { type: "requirement", description: "WORKSPACE-UI-0007" },
        { type: "requirement", description: "WORKSPACE-UI-0010" },
        { type: "requirement", description: "WORKSPACE-UI-0011" },
      ],
    },
    async ({ taskmigo }) => {
      test.setTimeout(120_000);
      const { api, page } = taskmigo;
      const unique = crypto.randomUUID().slice(0, 8);
      const name = "Separate " + unique;
      const title = "Separate work E2E " + unique;
      const typeName = "Task " + unique;
      const url = (path: string) => new URL("v0/" + path, api.browserApiBaseUrl).href;
      const headers = { Origin: new URL(api.browserApiBaseUrl).origin, "Content-Type": "application/json" };

      const administrator = "separate_" + unique;

      await test.step("Given an authenticated manager in the settings, and a person to administer", async () => {
        await taskmigo.signIn();
        const person = await api.request.post(url("users"), {
          headers,
          data: {
            username: administrator,
            firstName: "Separate",
            lastName: "Administrator",
            emails: [administrator + "@example.com"],
          },
        });
        expect(person.status()).toBe(201);
        await page.goto("/settings");
      });

      const organization = await test.step("When the manager creates an Organization", async () => {
        await page
          .getByRole("main")
          .getByRole("link", { name: /^Organizations/ })
          .click();
        await page.getByRole("button", { name: "New organization" }).click();
        const dialog = page.getByRole("dialog", { name: "New organization" });
        await dialog.getByLabel("Name").fill(name);
        await expect(dialog.getByLabel("Key", { exact: true })).toHaveValue("separate-" + unique);
        // The manager is the System User, who cannot be an administrator and is therefore not suggested.
        await dialog.getByRole("button", { name: "Choose administrators" }).click();
        const people = page.getByRole("dialog", { name: "Choose people" });
        await people.getByRole("textbox", { name: "Search people" }).fill(administrator);
        await people.getByRole("checkbox", { name: /Separate Administrator/ }).check();
        await people.getByRole("button", { name: "Done" }).click();
        const [created] = await Promise.all([
          page.waitForResponse(
            (response) => response.request().method() === "POST" && response.url() === url("organizations"),
          ),
          dialog.getByRole("button", { name: "Create organization" }).click(),
        ]);
        expect(created.status()).toBe(201);
        return (await created.json()).data.id as string;
      });

      await test.step("Then it starts without any work", async () => {
        await page.getByRole("button", { name: "Organization: Default Organization" }).click();
        await page.getByRole("link", { name: new RegExp("^" + name) }).click();
        await expect(page).toHaveURL(new RegExp("/work/tickets\\?organization=" + organization + "$"));
        await expect(page.getByRole("button", { name: "Organization: " + name })).toBeVisible();
        const types = await api.request.get(url("ticket-types?organizationId=" + organization));
        expect((await types.json()).data).toEqual([]);
      });

      const ticket = await test.step("When a Ticket is created there", async () => {
        const type = await api.request.post(url("ticket-types?organizationId=" + organization), {
          headers,
          data: { key: "task", name: typeName, fields: [] },
        });
        expect(type.status()).toBe(201);

        // The open page does not know the Ticket Type that was just added through the API.
        await page.reload();
        await page.getByRole("link", { name: "Create ticket" }).click();
        await page.getByLabel("Ticket type").click();
        await page.getByRole("option", { name: typeName, exact: true }).click();
        await page.getByLabel("Title", { exact: true }).fill(title);
        await page.getByLabel("Status", { exact: true }).fill("Open");
        const [created] = await Promise.all([
          page.waitForResponse(
            (response) =>
              response.request().method() === "POST" && new URL(response.url()).pathname === "/api/bff/v0/tickets",
          ),
          page.getByRole("button", { name: "Create ticket" }).click(),
        ]);
        expect(created.status()).toBe(201);
        return (await created.json()).data.id as string;
      });

      const list = "/work/tickets?organization=" + organization;
      const detail = `/work/tickets/${ticket}?organization=${organization}`;
      const switcher = page.getByRole("button", { name: "Organization: " + name });

      // The breadcrumb of the Ticket is a link with its title too, so the address tells the two pages apart.
      await test.step("Then every page of it stays in the Organization", async () => {
        await expect(page).toHaveURL(list);
        await page.getByRole("link", { name: title, exact: true }).click();
        await expect(page).toHaveURL(detail);
        await expect(page.getByRole("heading", { name: title })).toBeVisible();
        await page.getByRole("navigation", { name: "breadcrumb" }).getByRole("link", { name: "Tickets" }).click();
        await expect(page).toHaveURL(list);
        await expect(page.getByRole("link", { name: title, exact: true })).toBeVisible();
        await page.goBack();
        await expect(page).toHaveURL(detail);
        await expect(page.getByRole("heading", { name: title })).toBeVisible();
        await page.reload();
        await expect(page).toHaveURL(detail);
        await expect(page.getByRole("heading", { name: title })).toBeVisible();
        await expect(switcher).toBeVisible();
      });

      const second = await test.step("When the default Organization is opened in a second tab", async () => {
        const second = await page.context().newPage();
        await second.goto("/work/tickets");
        await expect(second.getByRole("button", { name: "Organization: Default Organization" })).toBeVisible();
        return second;
      });

      await test.step("Then each tab saves in its own Organization", async () => {
        const saved = title + " saved";
        await page.getByRole("button", { name: "Edit ticket" }).click();
        await page.getByLabel("Title", { exact: true }).fill(saved);
        await page.getByRole("button", { name: "Save changes" }).click();
        await expect(page.getByRole("heading", { name: saved })).toBeVisible();

        await second.getByRole("link", { name: "Create ticket" }).click();
        await second.getByLabel("Ticket type").click();
        await second.getByRole("option", { name: "Task", exact: true }).click();
        await second.getByLabel("Title", { exact: true }).fill(title + " in the default Organization");
        await second.getByLabel("Status", { exact: true }).fill("Open");
        await second.getByRole("button", { name: "Create ticket" }).click();
        await expect(second).toHaveURL(/\/work\/tickets$/);
        await second.close();

        const tickets = await api.request.get(url("tickets?organizationId=" + organization));
        expect((await tickets.json()).data.map((item: { title: string }) => item.title)).toEqual([saved]);
        await page.reload();
        await expect(page.getByRole("heading", { name: saved })).toBeVisible();
        await expect(switcher).toBeVisible();
      });

      await test.step("When the manager opens the ticket types from the settings", async () => {
        await page.goto("/work/tickets?organization=" + organization);
        await page.getByRole("link", { name: "Settings", exact: true }).click();
        await page
          .getByRole("main")
          .getByRole("link", { name: /^Ticket types/ })
          .click();
      });

      await test.step("Then the pages of types and fields stay in the Organization", async () => {
        const address = (path: string) => new RegExp(path + "[?]organization=" + organization + "$");
        await expect(page).toHaveURL(address("/work/ticket-types"));
        await page.getByRole("link", { name: typeName, exact: true }).click();
        await expect(page).toHaveURL(address("/work/ticket-types/[^/]+"));
        await page.goBack();
        await expect(page).toHaveURL(address("/work/ticket-types"));
        await page.goForward();
        await page.reload();
        await expect(page).toHaveURL(address("/work/ticket-types/[^/]+"));
        await expect(page.getByRole("navigation", { name: "breadcrumb" })).toContainText(typeName);
        await expect(switcher).toBeVisible();
        await page.getByRole("navigation", { name: "breadcrumb" }).getByRole("link", { name: "Ticket types" }).click();
        await expect(page).toHaveURL(address("/work/ticket-types"));
        await page.getByRole("link", { name: "Settings", exact: true }).click();
        await page
          .getByRole("main")
          .getByRole("link", { name: /^Ticket fields/ })
          .click();
        await expect(page).toHaveURL(address("/work/ticket-fields"));
      });

      await test.step("When the manager switches with an unsaved title", async () => {
        await page.goto(detail);
        await page.getByRole("button", { name: "Edit ticket" }).click();
        await page.getByLabel("Title", { exact: true }).fill("Not saved");
        await switcher.click();
        await page.getByRole("link", { name: /^Default Organization/ }).click();
      });

      await test.step("Then Keep editing keeps the Organization and the title", async () => {
        const leaving = page.getByRole("alertdialog", { name: "Leave without saving?" });
        await leaving.getByRole("button", { name: "Keep editing" }).click();
        await expect(page).toHaveURL(detail);
        await expect(switcher).toBeVisible();
        await expect(page.getByLabel("Title", { exact: true })).toHaveValue("Not saved");
      });

      await test.step("And the default Organization does not know it", async () => {
        const read = await api.request.get(url("tickets/" + ticket));
        expect(read.status()).toBe(404);
        const count = async (name: string) => {
          const listed = await api.request.get(
            url("tickets?filterBy=" + encodeURIComponent(`object.title == "${name}"`)),
          );
          expect(listed.status()).toBe(200);
          return (await listed.json()).data.length as number;
        };
        expect(await count(title + " in the default Organization")).toBe(1);
        expect(await count(title + " saved")).toBe(0);
      });

      const offered = page.getByRole("option", { name: typeName, exact: true });

      await test.step("When the manager switches to the default Organization and opens Create ticket", async () => {
        page.once("dialog", (dialog) => dialog.accept());
        await page.goto(list);
        await expect(page.getByRole("link", { name: title + " saved", exact: true })).toBeVisible();
        await switcher.click();
        await page.getByRole("link", { name: /^Default Organization/ }).click();
        await expect(page).toHaveURL(/\/work\/tickets$/);
        await page.getByRole("link", { name: "Create ticket" }).click();
        await expect(page).toHaveURL(/\/work\/tickets\/new$/);
      });

      await test.step("Then neither the form nor the list shows anything of the other Organization", async () => {
        await page.getByLabel("Ticket type").click();
        await expect(page.getByRole("option").first()).toBeVisible();
        await expect(offered).toHaveCount(0);
        await page.keyboard.press("Escape");
        await page.goBack();
        await expect(page.getByRole("table")).toBeVisible();
        await expect(page.getByRole("link", { name: title + " saved", exact: true })).toHaveCount(0);
      });

      await test.step("And going Back further shows the other Organization with its own work", async () => {
        await page.goBack();
        await expect(page).toHaveURL(list);
        await expect(switcher).toBeVisible();
        await expect(page.getByRole("link", { name: title + " saved", exact: true })).toBeVisible();
        await page.getByRole("link", { name: "Create ticket" }).click();
        await page.getByLabel("Ticket type").click();
        await expect(offered).toBeVisible();
        await expect(page.getByRole("option")).toHaveCount(1);
      });
    },
  );
});
