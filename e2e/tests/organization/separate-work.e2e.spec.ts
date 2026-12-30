import { accepted, expect, refusal, test, type Created, type Ticket, type TicketType } from "#/sdk";
import { organizer } from "#/fixtures/people.ts";

test.describe(
  "Separate work",
  { tag: ["@feature/organizations", "@feature/ticket-fields", "@feature/ticket-types", "@feature/tickets"] },
  () => {
    test(
      "Keeps the work of a second Organization apart",
      {
        annotation: [
          { type: "testcase", description: "WORKSPACE-TC-0151:73FFORzx" },
          { type: "testcase", description: "WORKSPACE-TC-0154:QpDQwWPy" },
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
        const { api, page, data, web } = taskmigo;
        const { newTicket, ticket } = web;
        const unique = data.scenarioCode;
        const name = "Separate " + unique;
        const title = "Separate work " + unique;
        const typeName = "Task " + unique;

        const username =
          await test.step("Given an authenticated manager in the settings, and a person to administer", async () => {
            await taskmigo.signIn();
            const { users } = await data.load(organizer);
            await page.goto("/instance/settings");

            return users.organizer.username;
          });

        const organization = await test.step("When the manager creates an Organization", async () => {
          await page
            .getByRole("navigation", { name: "Workspace navigation" })
            .getByRole("link", { name: "Organizations", exact: true })
            .click();
          await page.getByRole("button", { name: "New organization" }).click();
          const dialog = page.getByRole("dialog", { name: "New organization" });
          await dialog.getByLabel("Name").fill(name);
          await expect(dialog.getByLabel("Key", { exact: true })).toHaveValue("separate-" + unique);
          // The manager is the System User, who cannot be an administrator and is therefore not suggested.
          await dialog.getByRole("button", { name: "Choose administrators" }).click();
          const people = page.getByRole("dialog", { name: "Choose people" });
          await people.getByRole("searchbox", { name: "Search people" }).fill(username);
          await people.getByRole("checkbox", { name: new RegExp(username) }).check();
          await people.getByRole("button", { name: "Done" }).click();
          const created = await web.answerTo<Created>("POST", "organizations", () =>
            dialog.getByRole("button", { name: "Create organization" }).click(),
          );

          return accepted(created, 201).id;
        });

        await test.step("Then it starts without any work", async () => {
          // Organizations are managed in Instance administration, so the switcher shows that scope.
          await page.getByRole("button", { name: "Instance administration", exact: true }).click();
          await page.getByRole("link", { name: new RegExp("^" + name) }).click();
          await expect(page).toHaveURL(new RegExp("/org/separate-" + unique + "/tickets$"));
          await expect(page.getByRole("button", { name: "Organization: " + name })).toBeVisible();
          expect(await api.get("ticket-types", { organizationId: organization })).toEqual([]);
        });

        const id = await test.step("When a Ticket is created there", async () => {
          await api.post<TicketType>(
            "ticket-types",
            { key: "task", name: typeName, fields: [] },
            { organizationId: organization },
          );

          // The open page does not know the Ticket Type that was just added through the API.
          await page.reload();
          await page.getByRole("link", { name: "Create ticket" }).click();
          await newTicket.type.click();
          await page.getByRole("option", { name: typeName, exact: true }).click();
          await newTicket.title.fill(title);
          await newTicket.status.fill("Open");
          const created = await web.answerTo<Created>("POST", "tickets?organizationId=" + organization, () =>
            newTicket.create.click(),
          );

          return accepted(created, 201).id;
        });

        const work = "/org/separate-" + unique;
        const list = work + "/tickets";
        const detail = `${list}/${id}`;
        const switcher = page.getByRole("button", { name: "Organization: " + name });

        // The breadcrumb of the Ticket is a link with its title too, so the address tells the two pages apart.
        await test.step("Then every page of it stays in the Organization", async () => {
          await expect(page).toHaveURL(list);
          await page.getByRole("link", { name: title, exact: true }).click();
          await expect(page).toHaveURL(detail);
          await expect(ticket.heading(title)).toBeVisible();
          await ticket.breadcrumb.getByRole("link", { name: "Tickets" }).click();
          await expect(page).toHaveURL(list);
          await expect(page.getByRole("link", { name: title, exact: true })).toBeVisible();
          await page.goBack();
          await expect(page).toHaveURL(detail);
          await expect(ticket.heading(title)).toBeVisible();
          await page.reload();
          await expect(page).toHaveURL(detail);
          await expect(ticket.heading(title)).toBeVisible();
          await expect(switcher).toBeVisible();
        });

        const second = await test.step("When the default Organization is opened in a second tab", async () => {
          const second = await taskmigo.openTab();
          await second.web.tickets.open();
          await expect(second.page.getByRole("button", { name: "Organization: Default Organization" })).toBeVisible();
          return second;
        });

        await test.step("Then each tab saves in its own Organization", async () => {
          const saved = title + " saved";
          await ticket.edit.click();
          await ticket.title.fill(saved);
          await ticket.save.click();
          await expect(ticket.heading(saved)).toBeVisible();

          await second.page.getByRole("link", { name: "Create ticket" }).click();
          await second.web.newTicket.type.click();
          await second.page.getByRole("option", { name: "Task", exact: true }).click();
          await second.web.newTicket.title.fill(title + " in the default Organization");
          await second.web.newTicket.status.fill("Open");
          await second.web.newTicket.create.click();
          await expect(second.page).toHaveURL(/\/org\/default\/tickets$/);
          await second.page.close();

          const tickets = await api.get<Ticket[]>("tickets", { organizationId: organization });
          expect(tickets.map((item) => item.title)).toEqual([saved]);
          await page.reload();
          await expect(ticket.heading(saved)).toBeVisible();
          await expect(switcher).toBeVisible();
        });

        await test.step("When the manager opens the ticket types from the settings", async () => {
          await page.goto(list);
          await page.getByRole("link", { name: "Organization settings", exact: true }).click();
          await page
            .getByRole("main")
            .getByRole("link", { name: /^Ticket types/ })
            .click();
        });

        await test.step("Then the pages of types and fields stay in the Organization", async () => {
          const address = (path: string) => new RegExp(work + path + "$");
          await expect(page).toHaveURL(address("/ticket-types"));
          await page.getByRole("link", { name: typeName, exact: true }).click();
          await expect(page).toHaveURL(address("/ticket-types/[^/]+"));
          await page.goBack();
          await expect(page).toHaveURL(address("/ticket-types"));
          await page.goForward();
          await page.reload();
          await expect(page).toHaveURL(address("/ticket-types/[^/]+"));
          await expect(ticket.breadcrumb).toContainText(typeName);
          await expect(switcher).toBeVisible();
          await ticket.breadcrumb.getByRole("link", { name: "Ticket types" }).click();
          await expect(page).toHaveURL(address("/ticket-types"));
          await page.getByRole("link", { name: "Organization settings", exact: true }).click();
          await page
            .getByRole("main")
            .getByRole("link", { name: /^Ticket fields/ })
            .click();
          await expect(page).toHaveURL(address("/ticket-fields"));
        });

        await test.step("When the manager switches with an unsaved title", async () => {
          await page.goto(detail);
          await ticket.edit.click();
          await ticket.title.fill("Not saved");
          await switcher.click();
          await page.getByRole("link", { name: /^Default Organization/ }).click();
        });

        await test.step("Then Keep editing keeps the Organization and the title", async () => {
          const leaving = page.getByRole("alertdialog", { name: "Leave without saving?" });
          await leaving.getByRole("button", { name: "Keep editing" }).click();
          await expect(page).toHaveURL(detail);
          await expect(switcher).toBeVisible();
          await expect(ticket.title).toHaveValue("Not saved");
        });

        await test.step("And the default Organization does not know it", async () => {
          expect(await api.send("GET", "tickets/" + id)).toMatchObject(refusal(404));
          const count = async (name: string) =>
            (await api.get<Ticket[]>("tickets", { filterBy: `object.title == "${name}"` })).length;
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
          await expect(page).toHaveURL(/\/org\/default\/tickets$/);
          await page.getByRole("link", { name: "Create ticket" }).click();
          await expect(page).toHaveURL(/\/org\/default\/tickets\/new$/);
        });

        await test.step("Then neither the form nor the list shows anything of the other Organization", async () => {
          await newTicket.type.click();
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
          await newTicket.type.click();
          await expect(offered).toBeVisible();
          await expect(page.getByRole("option")).toHaveCount(1);
        });
      },
    );
  },
);
