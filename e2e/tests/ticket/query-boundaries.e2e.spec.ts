import { accepted, expect, refusal, test, type Created, type Ticket } from "#/sdk";
import { survey, surveys, surveyType } from "#/fixtures/tickets.ts";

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
      const { api, data } = taskmigo;
      const { type, fieldKey, id } =
        await test.step("Given a Type with a persisted Ticket and a numeric Field", async () => {
          await taskmigo.signIn();
          const { fields, type, tickets } = await data.load(survey);
          const { id } = tickets.kitchen;
          expect(await api.get("tickets", { ticketTypeId: type.id })).toEqual([expect.objectContaining({ id })]);

          return { type, fieldKey: fields.score.key, id };
        });

      const rejected = await test.step("When the caller requests unsupported query options", async () =>
        Promise.all(
          [
            { option: "filterBy", value: "object.unknownField == 1", code: "INVALID_FILTER" },
            { option: "filterBy", value: `object.${fieldKey} == "not a number"`, code: "INVALID_FILTER" },
            { option: "filterBy", value: "object.title ==", code: "INVALID_FILTER" },
            { option: "sortBy", value: "unknownField", code: "INVALID_SORT" },
          ].map(async ({ option, value, code }) => ({
            code,
            answer: await api.send("GET", "tickets", { params: { ticketTypeId: type.id, [option]: value } }),
          })),
        ));

      await test.step("Then each invalid query fails and the original permitted result remains available", async () => {
        for (const { code, answer } of rejected) {
          expect(answer).toMatchObject(refusal(400, code));
        }
        expect(await api.get("tickets", { ticketTypeId: type.id })).toEqual([expect.objectContaining({ id })]);
      });
    },
  );

  test(
    "accepts inclusive numeric bounds and rejects out-of-range or incompatible values",
    { annotation: { type: "requirement", description: "TICKET-FIELD-BR-0002" } },
    async ({ taskmigo }) => {
      const { api, data } = taskmigo;
      const { type, fieldKey } =
        await test.step("Given a numeric Field constrained to values from zero through ten", async () => {
          await taskmigo.signIn();
          const { fields, type } = await data.load(surveyType);

          return { type, fieldKey: fields.score.key };
        });

      // Earlier runs created Tickets of this Type too.
      const params = {
        ticketTypeId: type.id,
        filterBy: `contains(object.title, "${data.scenarioCode}")`,
        sortBy: fieldKey,
      };
      const ids = await test.step("When Tickets are created at both inclusive endpoints", async () => {
        const ids: string[] = [];
        for (const value of [0, 10]) {
          const { id } = await api.post<Created>("tickets", {
            ticketTypeId: type.id,
            title: `Accepted ${value} ${data.scenarioCode}`,
            status: "Open",
            customFields: { [fieldKey]: value },
          });
          ids.push(id);
        }
        return ids;
      });

      await test.step("Then both exact endpoint values are persisted", async () => {
        expect(await api.get("tickets", params)).toEqual([
          expect.objectContaining({ id: ids[0], customFields: { [fieldKey]: 0 } }),
          expect.objectContaining({ id: ids[1], customFields: { [fieldKey]: 10 } }),
        ]);
      });

      const invalid = await test.step("When out-of-range numbers and a numeric string are submitted", async () =>
        Promise.all(
          [-1, 11, "5"].map((value) =>
            api.send("POST", "tickets", {
              data: {
                ticketTypeId: type.id,
                title: `Rejected ${value} ${data.scenarioCode}`,
                status: "Open",
                customFields: { [fieldKey]: value },
              },
            }),
          ),
        ));

      await test.step("Then all invalid writes fail without creating any additional Tickets", async () => {
        for (const answer of invalid) {
          expect(answer).toMatchObject(refusal(400, "INVALID_REQUEST"));
        }
        expect(await api.get("tickets", params)).toEqual([
          expect.objectContaining({ id: ids[0], customFields: { [fieldKey]: 0 } }),
          expect.objectContaining({ id: ids[1], customFields: { [fieldKey]: 10 } }),
        ]);
      });
    },
  );

  test(
    "sorts missing numeric values last in both directions before pagination",
    { annotation: { type: "requirement", description: "QUERY-AC-0002" } },
    async ({ taskmigo }) => {
      const { api, data } = taskmigo;
      const { type, fieldKey, tickets } =
        await test.step("Given Tickets with zero, ten and a missing optional score", async () => {
          await taskmigo.signIn();
          const { fields, type, tickets } = await data.load(surveys);

          return { type, fieldKey: fields.score.key, tickets };
        });

      const pages = await test.step("When both sort directions are requested with a page size of two", async () => {
        const pages = [];
        for (const sortBy of [fieldKey, "-" + fieldKey]) {
          for (const page of [1, 2]) {
            const answer = await api.send<Ticket[]>("GET", "tickets", {
              params: { ticketTypeId: type.id, sortBy, page, pageSize: 2 },
            });
            pages.push({ page, tickets: accepted(answer), offset: answer.body.meta.pagination.offset });
          }
        }
        return pages;
      });

      await test.step("Then zero is present and missing values are last with stable matching totals", async () => {
        const { lowest, highest, unanswered } = tickets;
        const expected = [[lowest.id, highest.id], [unanswered.id], [highest.id, lowest.id], [unanswered.id]];
        expect(pages.map(({ tickets }) => tickets.map((ticket) => ticket.id))).toEqual(expected);
        for (const { page, tickets, offset } of pages) {
          expect(offset).toEqual({
            currentPage: page,
            pageSize: 2,
            totalItems: 3,
            totalPages: 2,
          });
          if (page === 2) {
            expect(tickets[0]!.customFields).not.toHaveProperty(fieldKey);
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
