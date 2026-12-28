import { accepted, expect, refusal, test, uniqueKey, type Taskmigo, type Ticket, type TicketDetail } from "#/sdk";

type Value = string | number | boolean;

type FieldCase = {
  dataType: string;
  constraints?: Record<string, unknown>;
  lower: Value;
  upper: Value;
  invalid: Value[];
};

async function prepareType(taskmigo: Taskmigo, definitions: FieldCase[]) {
  const { seed } = taskmigo;
  const key = uniqueKey("typed");

  await taskmigo.signIn();
  const fields = [];
  const cases = [];
  for (const definition of definitions) {
    const fieldKey = key + "_" + definition.dataType.toLowerCase();
    const field = await seed.field(definition.dataType, { key: fieldKey });
    fields.push({ fieldId: field.id, required: false, constraints: definition.constraints ?? {} });
    cases.push({ ...definition, key: fieldKey });
  }

  return { type: await seed.ticketType({ key, fields }), cases };
}

test.describe("Typed values", () => {
  test(
    "preserves all seven Field types and atomically rejects incompatible edits",
    { annotation: { type: "requirement", description: "TICKET-FIELD-BR-0002" } },
    async ({ taskmigo }) => {
      const { api, seed } = taskmigo;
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
          const { id } = await seed.ticket(fixture.type, { title: "Typed " + bound, customFields });
          saved.push({ id, customFields });
        }
        return saved;
      });

      const originals =
        await test.step("Then every valid value survives a persisted read without coercion", async () => {
          const originals = [];
          for (const { id, customFields } of saved) {
            const original = await api.get<TicketDetail>(`tickets/${id}`);
            expect(original.ticket.customFields).toEqual(customFields);
            originals.push(original);
          }
          return originals;
        });

      await test.step("When the caller submits invalid values for each of the seven Field types", async () => {
        const original = originals[0]!;
        const path = `tickets/${original.ticket.id}`;
        for (const field of fixture.cases) {
          for (const invalid of field.invalid) {
            const answer = await api.send("PATCH", path, {
              data: { title: "Must not persist", customFields: { [field.key]: invalid } },
            });
            expect(answer, field.dataType + ": " + invalid).toMatchObject(refusal(400, "INVALID_REQUEST"));
            expect(await api.get(path)).toEqual(original);
          }
        }
      });

      await test.step("Then both Tickets retain their exact original values and timestamps", async () => {
        for (const original of originals) {
          expect(await api.get(`tickets/${original.ticket.id}`)).toEqual(original);
        }
      });
    },
  );

  test(
    "distinguishes a stored empty string from an absent custom value",
    { annotation: { type: "requirement", description: "TICKET-QUERY-FR-0002" } },
    async ({ taskmigo }) => {
      const { api } = taskmigo;
      const fixture = await test.step("Given an optional text Field", async () =>
        prepareType(taskmigo, [{ dataType: "STRING", lower: "", upper: "text", invalid: [] }]));

      const ids = await test.step("When Tickets are created with empty, nonempty and absent text", async () => {
        const field = fixture.cases[0]!;
        const ids: string[] = [];
        for (const value of ["", "text", null]) {
          // Without a Template version the server uses the current one.
          const { id } = await api.post<Ticket>("tickets", {
            ticketTypeId: fixture.type.id,
            title: "Text " + String(value),
            status: "Open",
            customFields: { [field.key]: value },
          });
          ids.push(id);
        }
        return ids;
      });

      await test.step("Then exact empty-text and nonempty comparisons never match absence", async () => {
        const field = fixture.cases[0]!;
        for (const [operator, expected] of [
          ["==", ids[0]],
          ["!=", ids[1]],
        ] as const) {
          const listed = await api.send<Ticket[]>("GET", "tickets", {
            params: { ticketTypeId: fixture.type.id, filterBy: "object." + field.key + " " + operator + ' ""' },
          });
          expect(accepted(listed).map((ticket) => ticket.id)).toEqual([expected]);
          expect(listed.body.meta.pagination.offset.totalItems).toBe(1);
        }
        const absent = await api.get<TicketDetail>(`tickets/${ids[2]}`);
        expect(absent.ticket.customFields).not.toHaveProperty(field.key);
        const empty = await api.get<TicketDetail>(`tickets/${ids[0]}`);
        expect(empty.ticket.customFields).toEqual({ [field.key]: "" });
      });
    },
  );
});
