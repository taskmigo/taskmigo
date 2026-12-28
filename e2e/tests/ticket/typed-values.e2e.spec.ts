import { expect, test, type Taskmigo } from "#/sdk";

type Value = string | number | boolean;

type FieldCase = {
  dataType: string;
  constraints?: Record<string, unknown>;
  lower: Value;
  upper: Value;
  invalid: Value[];
};

async function prepareType(taskmigo: Taskmigo, definitions: FieldCase[]) {
  const { api } = taskmigo;
  const key = "typed_" + crypto.randomUUID().replaceAll("-", "_");
  const fieldsUrl = new URL("v0/ticket-fields", api.browserApiBaseUrl).href;
  const typesUrl = new URL("v0/ticket-types", api.browserApiBaseUrl).href;
  const ticketsUrl = new URL("v0/tickets", api.browserApiBaseUrl).href;
  const headers = { Origin: new URL(api.browserApiBaseUrl).origin, "Content-Type": "application/json" };

  await taskmigo.signIn();
  const fields = [];
  const cases = [];
  for (const definition of definitions) {
    const fieldKey = key + "_" + definition.dataType.toLowerCase();
    const registered = await api.request.post(fieldsUrl, {
      headers,
      data: { key: fieldKey, labels: { en: definition.dataType }, dataType: definition.dataType },
    });
    expect(registered.status()).toBe(201);
    const { data: field } = await registered.json();
    fields.push({ fieldId: field.id, required: false, constraints: definition.constraints ?? {} });
    cases.push({ ...definition, key: fieldKey });
  }
  const created = await api.request.post(typesUrl, { headers, data: { key, name: key, fields } });
  expect(created.status()).toBe(201);
  const { data: type } = await created.json();
  return { type, cases, ticketsUrl, headers };
}

test.describe("Typed values", () => {
  test(
    "preserves all seven Field types and atomically rejects incompatible edits",
    { annotation: { type: "requirement", description: "TICKET-FIELD-BR-0002" } },
    async ({ taskmigo }) => {
      test.setTimeout(90_000);
      const { api } = taskmigo;
      const fixture = await test.step("Given a Template with all seven registered Field types", async () =>
        prepareType(taskmigo, [
          {
            dataType: "STRING",
            constraints: { minLength: 0, maxLength: 3 },
            lower: "",
            upper: "abc",
            invalid: ["abcd", 1],
          },
          { dataType: "NUMBER", constraints: { minimum: 0, maximum: 10 }, lower: 0, upper: 10, invalid: [-1, 11, "5"] },
          { dataType: "BOOLEAN", lower: false, upper: true, invalid: ["false", 0] },
          {
            dataType: "DATE",
            constraints: { minimum: "2026-10-10", maximum: "2026-10-20" },
            lower: "2026-10-10",
            upper: "2026-10-20",
            invalid: ["2026-10-09", "2026-10-21", "not-a-date"],
          },
          {
            dataType: "DATETIME",
            constraints: { minimum: "2026-10-10T00:00:00Z", maximum: "2026-10-20T00:00:00Z" },
            lower: "2026-10-10T00:00:00Z",
            upper: "2026-10-20T00:00:00Z",
            invalid: ["2026-10-09T23:59:59Z", "2026-10-20T00:00:01Z", "not-an-instant"],
          },
          { dataType: "UUID", lower: crypto.randomUUID(), upper: crypto.randomUUID(), invalid: ["not-a-uuid", 1] },
          {
            dataType: "ENUM",
            constraints: { options: ["LOW", "HIGH"].map((option) => ({ key: option, labels: { en: option } })) },
            lower: "LOW",
            upper: "HIGH",
            invalid: ["High", "OTHER"],
          },
        ]));

      const saved = await test.step("When the caller creates Tickets with both sets of valid values", async () => {
        const saved = [];
        for (const bound of ["lower", "upper"] as const) {
          const customFields = Object.fromEntries(fixture.cases.map((field) => [field.key, field[bound]]));
          const response = await api.request.post(fixture.ticketsUrl, {
            headers: fixture.headers,
            data: {
              ticketTypeId: fixture.type.id,
              expectedTemplateVersionId: fixture.type.currentTemplate.id,
              title: "Typed " + bound,
              status: "Open",
              customFields,
            },
          });
          expect(response.status()).toBe(201);
          const { data } = await response.json();
          saved.push({ id: data.id, customFields });
        }
        return saved;
      });

      const originals =
        await test.step("Then every valid value survives a persisted read without coercion", async () => {
          const originals = [];
          for (const ticket of saved) {
            const response = await api.request.get(fixture.ticketsUrl + "/" + ticket.id);
            expect(response.status()).toBe(200);
            const { data } = await response.json();
            expect(data.ticket.customFields).toEqual(ticket.customFields);
            originals.push(data);
          }
          return originals;
        });

      await test.step("When the caller submits invalid values for each of the seven Field types", async () => {
        const original = originals[0];
        for (const field of fixture.cases) {
          for (const invalid of field.invalid) {
            const response = await api.request.patch(fixture.ticketsUrl + "/" + original.ticket.id, {
              headers: fixture.headers,
              data: { title: "Must not persist", customFields: { [field.key]: invalid } },
            });
            expect(response.status(), field.dataType + ": " + invalid).toBe(400);
            expect(await response.json()).toMatchObject({
              success: false,
              statusCode: 400,
              error: { code: "INVALID_REQUEST" },
              data: null,
            });
            const persisted = await api.request.get(fixture.ticketsUrl + "/" + original.ticket.id);
            expect(persisted.status()).toBe(200);
            expect((await persisted.json()).data).toEqual(original);
          }
        }
      });

      await test.step("Then both Tickets retain their exact original values and timestamps", async () => {
        for (const original of originals) {
          const response = await api.request.get(fixture.ticketsUrl + "/" + original.ticket.id);
          expect(response.status()).toBe(200);
          expect((await response.json()).data).toEqual(original);
        }
      });
    },
  );

  test(
    "distinguishes a stored empty string from an absent custom value",
    { annotation: { type: "requirement", description: "TICKET-QUERY-FR-0002" } },
    async ({ taskmigo }) => {
      test.setTimeout(90_000);
      const { api } = taskmigo;
      const fixture = await test.step("Given an optional text Field", async () =>
        prepareType(taskmigo, [{ dataType: "STRING", lower: "", upper: "text", invalid: [] }]));

      const ids = await test.step("When Tickets are created with empty, nonempty and absent text", async () => {
        const field = fixture.cases[0]!;
        const ids: string[] = [];
        for (const value of ["", "text", null]) {
          const response = await api.request.post(fixture.ticketsUrl, {
            headers: fixture.headers,
            data: {
              ticketTypeId: fixture.type.id,
              title: "Text " + String(value),
              status: "Open",
              customFields: { [field.key]: value },
            },
          });
          expect(response.status()).toBe(201);
          ids.push((await response.json()).data.id);
        }
        return ids;
      });

      await test.step("Then exact empty-text and nonempty comparisons never match absence", async () => {
        const field = fixture.cases[0]!;
        for (const [operator, expected] of [
          ["==", ids[0]],
          ["!=", ids[1]],
        ] as const) {
          const response = await api.request.get(fixture.ticketsUrl, {
            params: { ticketTypeId: fixture.type.id, filterBy: "object." + field.key + " " + operator + ' ""' },
          });
          expect(response.status()).toBe(200);
          const { data, meta } = await response.json();
          expect(data.map((ticket: { id: string }) => ticket.id)).toEqual([expected]);
          expect(meta.pagination.offset.totalItems).toBe(1);
        }
        const absent = await api.request.get(fixture.ticketsUrl + "/" + ids[2]);
        expect(absent.status()).toBe(200);
        expect((await absent.json()).data.ticket.customFields).not.toHaveProperty(field.key);
        const empty = await api.request.get(fixture.ticketsUrl + "/" + ids[0]);
        expect(empty.status()).toBe(200);
        expect((await empty.json()).data.ticket.customFields).toEqual({ [field.key]: "" });
      });
    },
  );
});
