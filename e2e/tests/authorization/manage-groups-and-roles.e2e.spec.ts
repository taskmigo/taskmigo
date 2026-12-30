import { expect, test } from "#/sdk";
import { groups } from "#/fixtures/people.ts";

test.describe("Manage Groups and Roles", { tag: ["@feature/access", "@feature/people"] }, () => {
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
      const { page, api, data } = taskmigo;
      const role = { code: `office_${data.scenarioCode}`, displayName: `Office ${data.scenarioCode} role` };

      const roleId = await test.step("Given a Role added with a Statement", async () => {
        await taskmigo.signIn();
        await page.goto("/instance/roles/new");
        await page.getByLabel(/^Name/).fill(role.displayName);
        await page.getByLabel(/^Code/).fill(role.code);
        await page.getByRole("button", { name: "Add statements" }).click();
        const picker = page.getByRole("dialog");
        await picker.getByRole("searchbox").fill("ticket_update_object_allow");
        await picker.getByRole("checkbox", { name: /ticket_update_object_allow/ }).check();
        await picker.getByRole("button", { name: "Done", exact: true }).click();
        await page.getByRole("button", { name: "Add role", exact: true }).click();
        await expect(page).toHaveURL(/\/instance\/roles$/);

        const roles = await api.get<{ id: string }[]>("roles", {
          filterBy: `object.code == "${role.code}"`,
        });
        expect(roles).toEqual([expect.objectContaining({ ...role, managed: false })]);
        const { id } = roles[0]!;
        await page.goto("/instance/roles/" + id);
        await expect(page.getByText("ticket_update_object_allow", { exact: true })).toBeVisible();

        return id;
      });

      const office = await test.step("And a Group with that Role", async () => {
        const { office } = (await data.load(groups)).groups;
        await api.patch(`groups/${office.id}`, { roleIds: [roleId] });

        return office;
      });

      await test.step("When the Group is renamed", async () => {
        await page.goto("/instance/groups/" + office.id);
        await page.getByRole("link", { name: "Edit", exact: true }).click();
        await page.getByLabel(/^Name/).fill("Renamed " + office.displayName);
        await page.getByRole("button", { name: "Save changes" }).click();
        await page.getByRole("dialog").getByRole("button", { name: "Confirm and save" }).click();
      });

      await test.step("Then its details show the new name, and the Role until it is deleted", async () => {
        await expect(page.getByRole("heading", { level: 1, name: "Renamed " + office.displayName })).toBeVisible();
        const access = page.getByRole("region", { name: "Access", exact: true });
        await expect(access.getByText(role.displayName, { exact: true })).toBeVisible();
        await api.delete(`roles/${roleId}`);
        await page.reload();
        await expect(access.getByText("None", { exact: true })).toBeVisible();
        await expect(access.getByText(role.displayName, { exact: true })).toHaveCount(0);
      });
    },
  );
});
