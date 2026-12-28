import { expect, test, type Taskmigo } from "#/sdk";

async function createTicket(taskmigo: Taskmigo) {
  const { api } = taskmigo;
  const suffix = crypto.randomUUID().replaceAll("-", "_");
  const key = "atomic_" + suffix;
  const requiredKey = "required_" + suffix;
  const numberKey = "number_" + suffix;
  const booleanKey = "boolean_" + suffix;
  const optionalKey = "optional_" + suffix;
  const fieldsUrl = new URL("v0/ticket-fields", api.browserApiBaseUrl).href;
  const typesUrl = new URL("v0/ticket-types", api.browserApiBaseUrl).href;
  const ticketsUrl = new URL("v0/tickets", api.browserApiBaseUrl).href;
  const headers = { Origin: new URL(api.browserApiBaseUrl).origin, "Content-Type": "application/json" };

  await taskmigo.signIn();
  const definitions = [
    { key: requiredKey, labels: { en: "Required text" }, dataType: "STRING", required: true },
    { key: numberKey, labels: { en: "Optional number" }, dataType: "NUMBER", required: false },
    { key: booleanKey, labels: { en: "Optional Boolean" }, dataType: "BOOLEAN", required: false },
    { key: optionalKey, labels: { en: "Optional text" }, dataType: "STRING", required: false },
  ];
  const fields = [];
  for (const { required, ...data } of definitions) {
    const response = await api.request.post(fieldsUrl, { headers, data });
    expect(response.status()).toBe(201);
    const { data: field } = await response.json();
    fields.push({ fieldId: field.id, required });
  }

  const createdType = await api.request.post(typesUrl, { headers, data: { key, name: key, fields } });
  expect(createdType.status()).toBe(201);
  const { data: type } = await createdType.json();
  const customFields = { [requiredKey]: "Original", [numberKey]: 0, [booleanKey]: false };
  const title = "Atomic edit " + suffix;
  const createdTicket = await api.request.post(ticketsUrl, {
    headers,
    data: {
      ticketTypeId: type.id,
      expectedTemplateVersionId: type.currentTemplate.id,
      title,
      status: "Open",
      customFields,
    },
  });
  expect(createdTicket.status()).toBe(201);
  const { data: ticket } = await createdTicket.json();
  const url = ticketsUrl + "/" + ticket.id;
  const read = await api.request.get(url);
  expect(read.status()).toBe(200);
  const { data: before } = await read.json();
  expect(before.ticket).toMatchObject({
    id: ticket.id,
    title,
    status: "Open",
    templateVersionId: type.currentTemplate.id,
    customFields,
  });
  expect(before.ticket.customFields).toEqual(customFields);
  return { url, headers, before, requiredKey, numberKey, booleanKey, optionalKey };
}

test.describe("Atomic editing", () => {
  test(
    "rejects a mixed edit that clears a required value without persisting any changes",
    { annotation: { type: "requirement", description: "TICKET-AC-0003" } },
    async ({ taskmigo }) => {
      test.setTimeout(90_000);
      const fixture =
        await test.step("Given a Ticket with a required value and optional zero and No values", async () =>
          createTicket(taskmigo));

      const rejected = await test.step("When an edit clears the required value and changes other values", async () =>
        taskmigo.api.request.patch(fixture.url, {
          headers: fixture.headers,
          data: {
            title: "Must not persist",
            status: "Closed",
            customFields: {
              [fixture.numberKey]: 7,
              [fixture.booleanKey]: true,
              [fixture.requiredKey]: null,
            },
          },
        }));

      await test.step("Then the entire edit fails and the original values and timestamps remain unchanged", async () => {
        expect(rejected.status()).toBe(400);
        expect(await rejected.json()).toMatchObject({
          success: false,
          statusCode: 400,
          error: { code: "INVALID_REQUEST" },
          data: null,
        });
        const persisted = await taskmigo.api.request.get(fixture.url);
        expect(persisted.status()).toBe(200);
        expect((await persisted.json()).data).toEqual(fixture.before);
      });
    },
  );

  test(
    "preserves the Ticket when equivalent values and an absent optional field are submitted",
    { annotation: { type: "requirement", description: "TICKET-AC-0007" } },
    async ({ taskmigo }) => {
      test.setTimeout(90_000);
      const fixture =
        await test.step("Given a Ticket with saved zero and No values and an absent optional value", async () =>
          createTicket(taskmigo));

      const saved = await test.step("When the editor submits the same values and clears the absent field", async () =>
        taskmigo.api.request.patch(fixture.url, {
          headers: fixture.headers,
          data: {
            title: fixture.before.ticket.title,
            status: fixture.before.ticket.status,
            customFields: {
              [fixture.numberKey]: 0,
              [fixture.booleanKey]: false,
              [fixture.optionalKey]: null,
            },
          },
        }));

      await test.step("Then the confirmed Ticket and its update timestamp remain unchanged", async () => {
        expect(saved.status()).toBe(200);
        expect((await saved.json()).data).toEqual(fixture.before.ticket);
        const persisted = await taskmigo.api.request.get(fixture.url);
        expect(persisted.status()).toBe(200);
        expect((await persisted.json()).data).toEqual(fixture.before);
      });
    },
  );
});
