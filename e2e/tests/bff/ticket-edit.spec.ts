import { expect, test } from "#/sdk";

test("creates and edits a Ticket through the deployed workspace", { tag: "@bff" }, async ({ taskmigo }) => {
  await taskmigo.signIn();
  const page = taskmigo.page;
  const original = "Ticket editing E2E " + Date.now();
  await page.goto("/work/tickets/new");
  await page.getByLabel("Ticket type").click();
  await page.getByRole("option", { name: "Task", exact: true }).click();
  await page.getByLabel("Title", { exact: true }).fill(original);
  await page.getByLabel("Status", { exact: true }).fill("Open");
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  const descriptionSource = "## Original description\n\n- [x] Completed\n\n| Field | Value |\n| --- | --- |\n| Status | Open |";
  await page.getByLabel("Description", { exact: true }).fill(descriptionSource);

  const [created] = await Promise.all([
    page.waitForResponse(
      (response) =>
        response.request().method() === "POST" && new URL(response.url()).pathname === "/api/bff/v0/tickets",
    ),
    page.getByRole("button", { name: "Create ticket" }).click(),
  ]);
  expect(created.status()).toBe(201);
  await expect(page).toHaveURL(/\/work\/tickets$/);
  await page.getByLabel("Search by title").fill(original);
  await page.getByRole("link", { name: original, exact: true }).click();
  await expect(page.getByRole("heading", { name: original })).toBeVisible();
  const detailUrl = page.url();
  await expect(page.getByRole("button", { name: "Edit ticket" })).toBeVisible();
  await expect(page.getByLabel("Title", { exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Save changes" })).toHaveCount(0);
  await expect(page.getByRole("group", { name: "Markdown formatting" })).toHaveCount(0);
  const description = page.getByRole("region", { name: "Ticket description" });
  await expect(description.getByRole("heading", { name: "Original description" })).toBeVisible();
  await expect(description.getByRole("table")).toBeVisible();
  await expect(description.getByRole("checkbox")).toBeChecked();
  await expect(description.getByRole("checkbox")).toBeDisabled();
  await expect(description.locator("[contenteditable], [data-lexical-editor]")).toHaveCount(0);
  await page.getByRole("button", { name: "Edit ticket" }).click();
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  await expect(page.getByLabel("Description", { exact: true })).toHaveValue(descriptionSource);
  await page.getByLabel("Title", { exact: true }).fill("Cancelled title");
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByRole("heading", { name: original })).toBeVisible();
  await expect(page.getByLabel("Title", { exact: true })).toHaveCount(0);

  await page.getByRole("button", { name: "Edit ticket" }).click();
  const changed = original + " updated";
  await page.getByLabel("Title", { exact: true }).fill(changed);
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  await page.getByLabel("Description", { exact: true }).fill("");
  const [updated] = await Promise.all([
    page.waitForResponse(
      (response) => response.request().method() === "PATCH" && response.url().includes("/api/bff/v0/tickets/"),
    ),
    page.getByRole("button", { name: "Save changes" }).click(),
  ]);
  expect(updated.status()).toBe(200);
  expect(updated.request().postDataJSON()).toEqual({ title: changed, customFields: { description: null } });
  await expect(page.getByRole("heading", { name: changed })).toBeVisible();
  await expect(page.getByLabel("Title", { exact: true })).toHaveCount(0);

  const rejected = await taskmigo.api.request.patch(updated.url(), {
    headers: { Origin: "https://attacker.example", "Content-Type": "application/json" },
    data: { title: "Unauthorized change" },
  });
  expect(rejected.status()).toBe(403);
  await page.goto(detailUrl);
  await expect(page.getByRole("heading", { name: changed })).toBeVisible();
  await page.getByRole("button", { name: "Edit ticket" }).click();
  await expect(page.getByLabel("Status", { exact: true })).toHaveValue("Open");
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  await expect(page.getByLabel("Description", { exact: true })).toHaveValue("");
});
