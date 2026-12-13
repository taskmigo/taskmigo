import { expect, test } from "#/sdk";

test("manages a Ticket Type lifecycle and preserves existing Tickets", { tag: "@bff" }, async ({ taskmigo }) => {
  test.setTimeout(90_000);
  await taskmigo.signIn();
  const page = taskmigo.page;
  const api = taskmigo.api;
  const key = "lifecycle_" + Date.now();
  const original = "Lifecycle " + key;
  const renamed = original + " renamed";
  const title = original + " ticket";
  const typesUrl = new URL("v0/ticket-types", api.browserApiBaseUrl).href;
  const ticketsUrl = new URL("v0/tickets", api.browserApiBaseUrl).href;
  const headers = { Origin: new URL(api.browserApiBaseUrl).origin, "Content-Type": "application/json" };

  await page.goto("/work/ticket-types");
  const createType = page.getByRole("button", { name: "Create ticket type", exact: true });
  await createType.click();
  await page.getByLabel("Key", { exact: true }).fill(key);
  await page.getByLabel("Name", { exact: true }).fill(original);
  await page.getByLabel("Ticket field", { exact: true }).click();
  await page.getByRole("option", { name: "Description (description)", exact: true }).click();
  await page.getByRole("button", { name: "Add field", exact: true }).click();

  const [createdType] = await Promise.all([
    page.waitForResponse((response) => response.request().method() === "POST" && response.url() === typesUrl),
    createType.click(),
  ]);
  expect(createdType.status()).toBe(201);
  const { data: type } = await createdType.json();
  const template = type.currentTemplate;
  expect(type).toMatchObject({ key, name: original, status: "ACTIVE" });
  expect(template).toMatchObject({
    version: 1,
    status: "ACTIVE",
    fields: [{ key: "description", label: "Description", dataType: "STRING", required: false }],
  });
  expect(template.fields).toHaveLength(1);
  await expect(page).toHaveURL(/\/work\/ticket-types\/[^/]+$/);
  const typePage = page.url();
  const typeUrl = typesUrl + "/" + type.id;
  await expect(page.getByLabel("Key", { exact: true })).toHaveValue(key);
  await expect(page.getByLabel("Key", { exact: true })).toHaveAttribute("readonly", "");

  await page.getByLabel("Name", { exact: true }).fill(renamed);
  await page.getByRole("button", { name: "Save changes", exact: true }).click();
  await expect(page.getByText("Ticket type saved.", { exact: true })).toBeVisible();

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

  await readType("ACTIVE");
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
  const ticketUrl = ticketsUrl + "/" + ticket.id;
  const ticketPage = "/work/tickets/" + ticket.id;
  await expect(page).toHaveURL(/\/work\/tickets$/);

  await page.goto(typePage);
  await page.getByLabel("Status", { exact: true }).click();
  await page.getByRole("option", { name: "Retired", exact: true }).click();
  await page.getByRole("button", { name: "Save changes", exact: true }).click();
  await expect(page.getByRole("button", { name: "Confirm retirement" })).toBeVisible();
  await readType("ACTIVE");
  await page.getByRole("button", { name: "Confirm retirement" }).click();
  await expect(page.getByText("New Tickets cannot use a retired Type.")).toBeVisible();
  await page.reload();
  await expect(page.getByText("New Tickets cannot use a retired Type.")).toBeVisible();
  await readType("RETIRED");

  await page.goto("/work/tickets/new");
  await page.getByLabel("Ticket type", { exact: true }).click();
  await expect(page.getByRole("option", { name: "Task", exact: true })).toBeVisible();
  await expect(page.getByRole("option", { name: renamed, exact: true })).toHaveCount(0);
  const rejectedTitle = title + " after retirement";
  const rejectedPayload = { ...payload, title: rejectedTitle };
  const rejected = await api.request.post(ticketsUrl, { headers, data: rejectedPayload });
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

  await readTicket(title);
  await page.goto(ticketPage);
  await expect(page.getByRole("heading", { name: title, exact: true })).toBeVisible();
  await expect(page.getByRole("region", { name: "Ticket description" })).toContainText("Historical description");
  await page.getByRole("button", { name: "Edit ticket" }).click();
  const editedTitle = title + " edited while retired";
  await page.getByLabel("Title", { exact: true }).fill(editedTitle);
  await page.getByRole("button", { name: "Save changes", exact: true }).click();
  await expect(page.getByRole("heading", { name: editedTitle, exact: true })).toBeVisible();
  await readTicket(editedTitle);

  await page.goto(typePage);
  await page.getByLabel("Status", { exact: true }).click();
  await page.getByRole("option", { name: "Active", exact: true }).click();
  await page.getByRole("button", { name: "Save changes", exact: true }).click();
  await expect(page.getByText("Ticket type saved.", { exact: true })).toBeVisible();
  await readType("ACTIVE");

  await page.goto("/work/tickets/new");
  await page.getByLabel("Ticket type", { exact: true }).click();
  await expect(page.getByRole("option", { name: renamed, exact: true })).toBeVisible();
  const accepted = await api.request.post(ticketsUrl, { headers, data: rejectedPayload });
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
