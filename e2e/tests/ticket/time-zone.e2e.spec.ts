import { expect, test } from "#/sdk";
import { taskmigoConfigFromEnvironment } from "../../sdk/config.js";
import { AuthorizationPage } from "../../sdk/web/authorization-page.js";

// Credential inputs must not enter Playwright traces, screenshots, or videos, even on failure.
test.use({ trace: "off", screenshot: "off", video: "off" });

test.describe("Date-times of a Ticket", () => {
  test(
    "are entered in the time zone of one account and read in the time zone of another",
    {
      annotation: [
        ...["GENERAL-FR-0004", "GENERAL-FR-0005", "TICKET-UI-0002"].map((description) => ({
          type: "requirement",
          description,
        })),
        { type: "testcase", description: "TICKET-SCREENS-TC-0057:dVefoUtF" },
        { type: "testcase", description: "TICKET-SCREENS-TC-0081:FS1-Pam9" },
      ],
    },
    async ({ taskmigo, browser }) => {
      test.setTimeout(120_000);
      const config = taskmigoConfigFromEnvironment();
      const { api, page } = taskmigo;
      const key = "zone_" + crypto.randomUUID().replaceAll("-", "_");
      const password = crypto.randomUUID();
      const headers = { Origin: config.appUrl.origin, "Content-Type": "application/json" };
      const url = (path: string) => new URL("v0/" + path, api.browserApiBaseUrl).href;

      const organizationId = "00000000-0000-5000-8000-000000000001";
      const post = async (path: string, data: object) => {
        const response = await api.request.post(url(path), { headers, data });
        expect(response.ok(), path).toBe(true);

        return (await response.json()).data;
      };

      const userId = await test.step("Given a Ticket type with a date-time, and a second User", async () => {
        await taskmigo.signIn();
        const field = await post("ticket-fields", { key, labels: { en: "Release" }, dataType: "DATETIME" });
        const fields = [{ fieldId: field.id, required: false, constraints: {} }];
        await post("ticket-types", { key, name: key, fields });
        // Access to Tickets comes from the Organization that they belong to.
        const roles = await api.request.get(url("roles"), {
          params: { organizationId, filterBy: 'object.code == "organization-administrator"' },
        });
        const roleIds = (await roles.json()).data.map((role: { id: string }) => role.id);
        expect(roleIds).toHaveLength(1);
        const user = await api.v0.users.create({ username: key, firstName: "Time", lastName: "Zone" });
        const granted = await api.request.patch(url("grants/users/" + user.data.id), {
          headers,
          params: { organizationId },
          data: { roleIds },
        });
        expect(granted.ok()).toBe(true);
        await post("users/" + user.data.id + "/password", { password, changeRequired: false });

        return user.data.id;
      });

      const context = await browser.newContext({ baseURL: config.appUrl.href });
      try {
        const other = await context.newPage();
        const local = other.getByText("Jul 1, 2026, 21:30 (UTC-04:00)").filter({ visible: true });

        await test.step("When that User chooses New York in Account", async () => {
          await other.goto("/overview");
          await new AuthorizationPage(other, config.authorizationOrigin).signIn(
            key,
            password,
            new URL("/overview", config.appUrl).href,
          );
          await other.getByRole("button", { name: "Account menu" }).filter({ visible: true }).click();
          await other.getByRole("button", { name: "My account", exact: true }).click();
          await other.getByRole("combobox", { name: "Time zone" }).click();
          await other.getByRole("combobox", { name: "Search by city, region or offset" }).fill("new york");
          await other.getByRole("option", { name: /America\/New_York/ }).click();
          await expect(other.getByText("Time zone saved.")).toBeVisible();
        });

        const ticketId = await test.step("And enters a date-time in a new Ticket", async () => {
          await other.goto("/work/tickets/new");
          await other.getByLabel("Ticket type").click();
          await other.getByRole("option", { name: key, exact: true }).click();
          await other.getByLabel("Title", { exact: true }).fill(key);
          await other.getByLabel("Status", { exact: true }).fill("Open");
          await other.getByLabel("Release, date").fill("2026-07-01");
          await other.getByLabel("Release, time").fill("21:30");
          await expect(other.getByRole("group", { name: "Release", exact: true })).toContainText("(UTC-04:00)");

          const [created] = await Promise.all([
            other.waitForResponse(
              (response) =>
                response.request().method() === "POST" && new URL(response.url()).pathname === "/api/bff/v0/tickets",
            ),
            other.getByRole("button", { name: "Create ticket" }).click(),
          ]);
          expect(created.status()).toBe(201);

          return (await created.json()).data.id as string;
        });

        await test.step("Then the Ticket holds that moment, and the User reads what they entered", async () => {
          const stored = await api.request.get(url("tickets/" + ticketId));
          const { customFields } = (await stored.json()).data.ticket;
          expect(Date.parse(customFields[key])).toBe(Date.parse("2026-07-02T01:30:00Z"));
          await other.goto("/work/tickets/" + ticketId);
          await expect(local).toBeVisible();
          await other.reload();
          await expect(local).toBeVisible();
        });

        await test.step("And the same moment in another spelling adds nothing to the history", async () => {
          const patched = await api.request.patch(url("tickets/" + ticketId), {
            headers,
            data: { customFields: { [key]: "2026-07-01T21:30:00.000-04:00" } },
          });
          expect(patched.status()).toBe(200);
          const history = await api.request.get(url("tickets/" + ticketId + "/history"));
          expect((await history.json()).data).toEqual([expect.objectContaining({ operation: "CREATE" })]);
        });

        await test.step("And a User who chose no time zone reads the same moment in UTC", async () => {
          await page.goto("/work/tickets/" + ticketId);
          await expect(page.getByText("Jul 2, 2026, 01:30 (UTC+00:00)").filter({ visible: true })).toBeVisible();
        });
      } finally {
        await context.close();
        await api.request.delete(url("users/" + userId), { headers });
      }
    },
  );
});
