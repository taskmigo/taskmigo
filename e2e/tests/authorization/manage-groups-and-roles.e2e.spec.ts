import { expect, test, uniqueKey } from "#/sdk";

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
      const { page, api } = taskmigo;
      const key = uniqueKey("manage");
      const roleName = key + " role";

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

        const roles = await api.get<{ id: string }[]>("roles", { filterBy: "object.code == " + JSON.stringify(key) });
        expect(roles).toEqual([expect.objectContaining({ code: key, displayName: roleName, managed: false })]);
        const { id } = roles[0]!;
        await page.goto("/access/roles/" + id);
        await expect(page.getByText("ticket_update_object_allow", { exact: true })).toBeVisible();

        return id;
      });

      const groupPath = await test.step("And a Group with that Role", async () => {
        const { id } = await api.post<{ id: string }>("groups", { code: key, displayName: key, roleIds: [roleId] });

        return "/team/groups/" + id;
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
        await api.delete(`roles/${roleId}`);
        await page.reload();
        await expect(access.getByText("None", { exact: true })).toBeVisible();
        await expect(access.getByText(roleName, { exact: true })).toHaveCount(0);
      });
    },
  );
});
