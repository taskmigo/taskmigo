import { expect, test } from "#/sdk";

test.describe("Manage Groups and Roles", () => {
  test(
    "adds a Role, renames a Group that holds it, and deleting the Role removes it from the Group",
    {
      annotation: [
        { type: "requirement", description: "GROUP-AC-0001" },
        { type: "requirement", description: "AUTHORIZATION-UI-0002" },
        { type: "requirement", description: "AUTHORIZATION-AC-0018" },
      ],
    },
    async ({ taskmigo }) => {
      test.setTimeout(90_000);
      const { page, api } = taskmigo;
      const key = "manage_" + crypto.randomUUID().replaceAll("-", "_");
      const roleName = key + " role";
      const url = (path: string) => new URL("v0/" + path, api.browserApiBaseUrl).href;
      const headers = { Origin: new URL(api.browserApiBaseUrl).origin, "Content-Type": "application/json" };

      const roleId = await test.step("Given a Role added with a Statement", async () => {
        await taskmigo.signIn();
        await page.goto("/access/roles/new");
        await page.getByLabel(/^Name/).fill(roleName);
        await page.getByLabel(/^Code/).fill(key);
        await page.getByRole("button", { name: "Add statements" }).click();
        const picker = page.getByRole("dialog");
        await picker.getByRole("textbox").fill("ticket_update_object_allow");
        await picker.getByRole("checkbox", { name: /ticket_update_object_allow/ }).check();
        await picker.getByRole("button", { name: "Done", exact: true }).click();
        await page.getByRole("button", { name: "Add role", exact: true }).click();
        await expect(page).toHaveURL(/\/access\/roles$/);

        const found = await api.request.get(url("roles"), {
          params: { filterBy: "object.code == " + JSON.stringify(key) },
        });
        const { data } = await found.json();
        expect(data).toEqual([expect.objectContaining({ code: key, displayName: roleName, managed: false })]);
        await page.goto("/access/roles/" + data[0].id);
        await expect(page.getByText("ticket_update_object_allow", { exact: true })).toBeVisible();

        return data[0].id as string;
      });

      const groupPath = await test.step("And a Group with that Role", async () => {
        const created = await api.request.post(url("groups"), {
          headers,
          data: { code: key, displayName: key, roleIds: [roleId] },
        });
        expect(created.status()).toBe(201);

        return "/team/groups/" + (await created.json()).data.id;
      });

      await test.step("When the Group is renamed", async () => {
        await page.goto(groupPath);
        await page.getByRole("link", { name: "Edit", exact: true }).click();
        await page.getByLabel(/^Name/).fill("Renamed " + key);
        await page.getByRole("button", { name: "Save changes" }).click();
        await page.getByRole("dialog").getByRole("button", { name: "Confirm and save" }).click();
      });

      await test.step("Then its details show the new name, and the Role until it is deleted", async () => {
        await expect(page.getByRole("heading", { level: 1, name: "Renamed " + key })).toBeVisible();
        const access = page.getByRole("region", { name: "Access", exact: true });
        await expect(access.getByText(roleName, { exact: true })).toBeVisible();
        const deleted = await api.request.delete(url("roles/" + roleId), { headers });
        expect(deleted.status()).toBe(200);
        await page.reload();
        await expect(access.getByText("None", { exact: true })).toBeVisible();
        await expect(access.getByText(roleName, { exact: true })).toHaveCount(0);
      });
    },
  );
});
