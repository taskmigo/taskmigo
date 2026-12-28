import { accepted, expect, refusal, test, uniqueKey, type Taskmigo, type Ticket } from "#/sdk";

async function prepareType(taskmigo: Taskmigo) {
  const { seed } = taskmigo;
  const fieldKey = uniqueKey("score");

  await taskmigo.signIn();
  const field = await seed.field("NUMBER", { key: fieldKey, label: "Bounded score" });
  const type = await seed.ticketType({
    fields: [{ fieldId: field.id, required: false, constraints: { minimum: 0, maximum: 10 } }],
  });

  return { type, fieldKey };
}

test.describe("Query and value boundaries", () => {
  test(
    "rejects unsupported filters and sorts without exposing unrestricted results",
    {
      annotation: [
        { type: "requirement", description: "QUERY-AC-0001" },
        { type: "requirement", description: "QUERY-SORT-FR-0001" },
      ],
    },
    async ({ taskmigo }) => {
      const { api, seed } = taskmigo;
      const fixture = await test.step("Given a Type with a persisted Ticket and a numeric Field", async () => {
        const fixture = await prepareType(taskmigo);
        const { id } = await seed.ticket(fixture.type, {
          title: "Query boundary",
          customFields: { [fixture.fieldKey]: 5 },
        });
        expect(await api.get("tickets", { ticketTypeId: fixture.type.id })).toEqual([expect.objectContaining({ id })]);

        return { ...fixture, id };
      });

      const rejected = await test.step("When the caller requests unsupported query options", async () =>
        Promise.all(
          [
            { option: "filterBy", value: "object.unknownField == 1", code: "INVALID_FILTER" },
            { option: "filterBy", value: `object.${fixture.fieldKey} == "not a number"`, code: "INVALID_FILTER" },
            { option: "filterBy", value: "object.title ==", code: "INVALID_FILTER" },
            { option: "sortBy", value: "unknownField", code: "INVALID_SORT" },
          ].map(async ({ option, value, code }) => ({
            code,
            answer: await api.send("GET", "tickets", { params: { ticketTypeId: fixture.type.id, [option]: value } }),
          })),
        ));

      await test.step("Then each invalid query fails and the original permitted result remains available", async () => {
        for (const { code, answer } of rejected) {
          expect(answer).toMatchObject(refusal(400, code));
        }
        expect(await api.get("tickets", { ticketTypeId: fixture.type.id })).toEqual([
          expect.objectContaining({ id: fixture.id }),
        ]);
      });
    },
  );

  test(
    "accepts inclusive numeric bounds and rejects out-of-range or incompatible values",
    { annotation: { type: "requirement", description: "TICKET-FIELD-BR-0002" } },
    async ({ taskmigo }) => {
      const { api, seed } = taskmigo;
      const fixture = await test.step("Given a numeric Field constrained to values from zero through ten", async () =>
        prepareType(taskmigo));

      const ids = await test.step("When Tickets are created at both inclusive endpoints", async () => {
        const ids: string[] = [];
        for (const value of [0, 10]) {
          const { id } = await seed.ticket(fixture.type, {
            title: "Accepted " + value,
            customFields: { [fixture.fieldKey]: value },
          });
          ids.push(id);
        }
        return ids;
      });

      await test.step("Then both exact endpoint values are persisted", async () => {
        expect(await api.get("tickets", { ticketTypeId: fixture.type.id, sortBy: fixture.fieldKey })).toEqual([
          expect.objectContaining({ id: ids[0], customFields: { [fixture.fieldKey]: 0 } }),
          expect.objectContaining({ id: ids[1], customFields: { [fixture.fieldKey]: 10 } }),
        ]);
      });

      const invalid = await test.step("When out-of-range numbers and a numeric string are submitted", async () =>
        Promise.all(
          [-1, 11, "5"].map((value) =>
            api.send("POST", "tickets", {
              data: {
                ticketTypeId: fixture.type.id,
                title: "Rejected " + value,
                status: "Open",
                customFields: { [fixture.fieldKey]: value },
              },
            }),
          ),
        ));

      await test.step("Then all invalid writes fail without creating any additional Tickets", async () => {
        for (const answer of invalid) {
          expect(answer).toMatchObject(refusal(400, "INVALID_REQUEST"));
        }
        expect(await api.get("tickets", { ticketTypeId: fixture.type.id, sortBy: fixture.fieldKey })).toEqual([
          expect.objectContaining({ id: ids[0], customFields: { [fixture.fieldKey]: 0 } }),
          expect.objectContaining({ id: ids[1], customFields: { [fixture.fieldKey]: 10 } }),
        ]);
      });
    },
  );

  test(
    "sorts missing numeric values last in both directions before pagination",
    { annotation: { type: "requirement", description: "QUERY-AC-0002" } },
    async ({ taskmigo }) => {
      const { api, seed } = taskmigo;
      const fixture = await test.step("Given Tickets with zero, ten and a missing optional score", async () => {
        const fixture = await prepareType(taskmigo);
        const ids: string[] = [];
        for (const value of [0, 10, null]) {
          const { id } = await seed.ticket(fixture.type, {
            title: "Sort boundary " + value,
            customFields: { [fixture.fieldKey]: value },
          });
          ids.push(id);
        }
        return { ...fixture, ids };
      });

      const pages = await test.step("When both sort directions are requested with a page size of two", async () => {
        const pages = [];
        for (const sortBy of [fixture.fieldKey, "-" + fixture.fieldKey]) {
          for (const page of [1, 2]) {
            const answer = await api.send<Ticket[]>("GET", "tickets", {
              params: { ticketTypeId: fixture.type.id, sortBy, page, pageSize: 2 },
            });
            pages.push({ page, tickets: accepted(answer), offset: answer.body.meta.pagination.offset });
          }
        }
        return pages;
      });

      await test.step("Then zero is present and missing values are last with stable matching totals", async () => {
        const [zero, ten, missing] = fixture.ids;
        const expected = [[zero, ten], [missing], [ten, zero], [missing]];
        expect(pages.map(({ tickets }) => tickets.map((ticket) => ticket.id))).toEqual(expected);
        for (const { page, tickets, offset } of pages) {
          expect(offset).toEqual({
            currentPage: page,
            pageSize: 2,
            totalItems: 3,
            totalPages: 2,
          });
          if (page === 2) {
            expect(tickets[0]!.customFields).not.toHaveProperty(fixture.fieldKey);
          }
        }
      });
    },
  );

  test(
    "rejects invalid page numbers and sizes without returning a collection",
    {
      annotation: [
        { type: "requirement", description: "QUERY-PAGINATION-BR-0001" },
        { type: "testcase", description: "SEARCH-TC-0011:EnnXQ7s4" },
      ],
    },
    async ({ taskmigo }) => {
      const { api } = taskmigo;
      await test.step("Given an authenticated caller with a valid collection endpoint", async () => {
        await taskmigo.signIn();
        await api.get("tickets", { page: 1, pageSize: 1 });
      });

      const rejected = await test.step("When the caller requests invalid pagination boundaries", async () =>
        Promise.all(
          [{ page: 0 }, { pageSize: 0 }, { pageSize: 101 }].map((params: Record<string, number>) =>
            api.send("GET", "tickets", { params }),
          ),
        ));

      await test.step("Then invalid pagination fails with validation errors and no items", async () => {
        for (const answer of rejected) {
          expect(answer).toMatchObject(refusal(422, "VALIDATION_ERROR"));
        }
      });
    },
  );
});
