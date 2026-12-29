import { accepted, expect, refusal, test, type Created, type Ticket, type TicketDetail } from "#/sdk";
import { everyDataType, remarkType } from "#/fixtures/tickets.ts";

/** The outermost values that the limits of each Field allow. */
const validValues = {
  text: ["", "abc"],
  number: [0, 10],
  flag: [false, true],
  date: ["2026-10-10", "2026-10-20"],
  time: ["2026-10-10T00:00:00Z", "2026-10-20T00:00:00Z"],
  uuid: ["1b4e28ba-2fa1-41d2-883f-0016d3cca427", "9f8b6c5d-4e3a-4b2c-a1d0-e9f8a7b6c5d4"],
  level: ["LOW", "HIGH"],
};
const names = Object.keys(validValues) as (keyof typeof validValues)[];

const invalidValues = {
  text: ["abcd", 1],
  number: [-1, 11, "5"],
  flag: ["false", 0],
  date: ["2026-10-09", "2026-10-21", "not-a-date"],
  time: ["2026-10-09T23:59:59Z", "2026-10-20T00:00:01Z", "not-an-instant"],
  uuid: ["not-a-uuid", 1],
  level: ["High", "OTHER"],
};

test.describe("Typed values", () => {
  test(
    "preserves all seven Field types and atomically rejects incompatible edits",
    { annotation: { type: "requirement", description: "TICKET-FIELD-BR-0002" } },
    async ({ taskmigo }) => {
      const { api, data } = taskmigo;
      const { fields, type } = await test.step("Given a Template with all seven registered Field types", async () => {
        await taskmigo.signIn();

        return data.load(everyDataType);
      });

      const saved = await test.step("When the caller creates Tickets with both sets of valid values", async () => {
        return Array.fromAsync([0, 1], async (bound) => {
          const customFields = Object.fromEntries(names.map((name) => [fields[name].key, validValues[name][bound]]));
          const { id } = await api.post<Created>("tickets", {
            ticketTypeId: type.id,
            expectedTemplateVersionId: type.currentTemplate.id,
            title: "Measurement " + bound,
            status: "Open",
            customFields,
          });

          return { id, customFields };
        });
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
        for (const name of names) {
          const { key, dataType } = fields[name];
          for (const invalid of invalidValues[name]) {
            const answer = await api.send("PATCH", path, {
              data: { title: "Must not persist", customFields: { [key]: invalid } },
            });
            expect(answer, dataType + ": " + invalid).toMatchObject(refusal(400, "INVALID_REQUEST"));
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
      const { api, data } = taskmigo;
      const { fields, type } = await test.step("Given an optional text Field", async () => {
        await taskmigo.signIn();

        return data.load(remarkType);
      });

      const ids = await test.step("When Tickets are created with empty, nonempty and absent text", async () => {
        const ids: string[] = [];
        for (const value of ["", "text", null]) {
          // Without a Template version the server uses the current one.
          const { id } = await api.post<Created>("tickets", {
            ticketTypeId: type.id,
            title: `Text ${value} ${data.scenarioCode}`,
            status: "Open",
            customFields: { [fields.remark.key]: value },
          });
          ids.push(id);
        }
        return ids;
      });

      await test.step("Then exact empty-text and nonempty comparisons never match absence", async () => {
        for (const [operator, expected] of [
          ["==", ids[0]],
          ["!=", ids[1]],
        ] as const) {
          const listed = await api.send<Ticket[]>("GET", "tickets", {
            // Earlier runs created Tickets of this Type too.
            params: {
              ticketTypeId: type.id,
              filterBy: `contains(object.title, "${data.scenarioCode}") && object.${fields.remark.key} ${operator} ""`,
            },
          });
          expect(accepted(listed).map((ticket) => ticket.id)).toEqual([expected]);
          expect(listed.body.meta.pagination.offset.totalItems).toBe(1);
        }
        const absent = await api.get<TicketDetail>(`tickets/${ids[2]}`);
        expect(absent.ticket.customFields).not.toHaveProperty(fields.remark.key);
        const empty = await api.get<TicketDetail>(`tickets/${ids[0]}`);
        expect(empty.ticket.customFields).toEqual({ [fields.remark.key]: "" });
      });
    },
  );
});
