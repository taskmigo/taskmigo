import { expect, test, type Taskmigo } from "#/sdk";

async function prepareType(taskmigo: Taskmigo) {
  const { api } = taskmigo;
  const key = "boundary_" + crypto.randomUUID().replaceAll("-", "_");
  const fieldKey = "score_" + key;
  const fieldsUrl = new URL("v0/ticket-fields", api.browserApiBaseUrl).href;
  const typesUrl = new URL("v0/ticket-types", api.browserApiBaseUrl).href;
  const ticketsUrl = new URL("v0/tickets", api.browserApiBaseUrl).href;
  const headers = { Origin: new URL(api.browserApiBaseUrl).origin, "Content-Type": "application/json" };

  await taskmigo.signIn();
  const registered = await api.request.post(fieldsUrl, {
    headers,
    data: { key: fieldKey, labels: { en: "Bounded score" }, dataType: "NUMBER" },
  });
  expect(registered.status()).toBe(201);
  const { data: field } = await registered.json();
  const created = await api.request.post(typesUrl, {
    headers,
    data: {
      key,
      name: key,
      fields: [{ fieldId: field.id, required: false, constraints: { minimum: 0, maximum: 10 } }],
    },
  });
  expect(created.status()).toBe(201);
  const { data: type } = await created.json();
  return { type, fieldKey, ticketsUrl, headers };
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
      test.setTimeout(90_000);
      const { api } = taskmigo;
      const fixture = await test.step("Given a Type with a persisted Ticket and a numeric Field", async () => {
        const fixture = await prepareType(taskmigo);
        const created = await api.request.post(fixture.ticketsUrl, {
          headers: fixture.headers,
          data: {
            ticketTypeId: fixture.type.id,
            title: "Query boundary",
            status: "Open",
            customFields: { [fixture.fieldKey]: 5 },
          },
        });
        expect(created.status()).toBe(201);
        const { data } = await created.json();
        const baseline = await api.request.get(fixture.ticketsUrl, { params: { ticketTypeId: fixture.type.id } });
        expect(baseline.status()).toBe(200);
        expect((await baseline.json()).data).toEqual([expect.objectContaining({ id: data.id })]);
        return { ...fixture, id: data.id };
      });

      const responses = await test.step("When the caller requests unsupported query options", async () =>
        Promise.all(
          [
            { params: { filterBy: "object.unknownField == 1" }, code: "INVALID_FILTER" },
            { params: { filterBy: "object." + fixture.fieldKey + ' == "not a number"' }, code: "INVALID_FILTER" },
            { params: { filterBy: "object.title ==" }, code: "INVALID_FILTER" },
            { params: { sortBy: "unknownField" }, code: "INVALID_SORT" },
          ].map(async ({ params, code }) => ({
            code,
            response: await api.request.get(fixture.ticketsUrl, {
              params: { ticketTypeId: fixture.type.id, ...params },
            }),
          })),
        ));

      await test.step("Then each invalid query fails and the original permitted result remains available", async () => {
        for (const { code, response } of responses) {
          expect(response.status()).toBe(400);
          expect(await response.json()).toMatchObject({
            success: false,
            statusCode: 400,
            error: { code },
            data: null,
          });
        }
        const baseline = await api.request.get(fixture.ticketsUrl, { params: { ticketTypeId: fixture.type.id } });
        expect(baseline.status()).toBe(200);
        expect((await baseline.json()).data).toEqual([expect.objectContaining({ id: fixture.id })]);
      });
    },
  );

  test(
    "accepts inclusive numeric bounds and rejects out-of-range or incompatible values",
    { annotation: { type: "requirement", description: "TICKET-FIELD-BR-0002" } },
    async ({ taskmigo }) => {
      test.setTimeout(90_000);
      const { api } = taskmigo;
      const fixture = await test.step("Given a numeric Field constrained to values from zero through ten", async () =>
        prepareType(taskmigo));

      const ids = await test.step("When Tickets are created at both inclusive endpoints", async () => {
        const ids: string[] = [];
        for (const value of [0, 10]) {
          const response = await api.request.post(fixture.ticketsUrl, {
            headers: fixture.headers,
            data: {
              ticketTypeId: fixture.type.id,
              title: "Accepted " + value,
              status: "Open",
              customFields: { [fixture.fieldKey]: value },
            },
          });
          expect(response.status()).toBe(201);
          ids.push((await response.json()).data.id);
        }
        return ids;
      });

      await test.step("Then both exact endpoint values are persisted", async () => {
        const response = await api.request.get(fixture.ticketsUrl, {
          params: { ticketTypeId: fixture.type.id, sortBy: fixture.fieldKey },
        });
        expect(response.status()).toBe(200);
        expect((await response.json()).data).toEqual([
          expect.objectContaining({ id: ids[0], customFields: { [fixture.fieldKey]: 0 } }),
          expect.objectContaining({ id: ids[1], customFields: { [fixture.fieldKey]: 10 } }),
        ]);
      });

      const invalid = await test.step("When out-of-range numbers and a numeric string are submitted", async () =>
        Promise.all(
          [-1, 11, "5"].map((value) =>
            api.request.post(fixture.ticketsUrl, {
              headers: fixture.headers,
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
        for (const response of invalid) {
          expect(response.status()).toBe(400);
          expect(await response.json()).toMatchObject({
            success: false,
            statusCode: 400,
            error: { code: "INVALID_REQUEST" },
            data: null,
          });
        }
        const response = await api.request.get(fixture.ticketsUrl, {
          params: { ticketTypeId: fixture.type.id, sortBy: fixture.fieldKey },
        });
        expect(response.status()).toBe(200);
        expect((await response.json()).data).toEqual([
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
      test.setTimeout(90_000);
      const { api } = taskmigo;
      const fixture = await test.step("Given Tickets with zero, ten and a missing optional score", async () => {
        const fixture = await prepareType(taskmigo);
        const ids: string[] = [];
        for (const value of [0, 10, null]) {
          const response = await api.request.post(fixture.ticketsUrl, {
            headers: fixture.headers,
            data: {
              ticketTypeId: fixture.type.id,
              title: "Sort boundary " + value,
              status: "Open",
              customFields: { [fixture.fieldKey]: value },
            },
          });
          expect(response.status()).toBe(201);
          ids.push((await response.json()).data.id);
        }
        return { ...fixture, ids };
      });

      const pages = await test.step("When both sort directions are requested with a page size of two", async () => {
        const pages = [];
        for (const sortBy of [fixture.fieldKey, "-" + fixture.fieldKey]) {
          for (const page of [1, 2]) {
            const response = await api.request.get(fixture.ticketsUrl, {
              params: { ticketTypeId: fixture.type.id, sortBy, page, pageSize: 2 },
            });
            expect(response.status()).toBe(200);
            pages.push({ page, body: await response.json() });
          }
        }
        return pages;
      });

      await test.step("Then zero is present and missing values are last with stable matching totals", async () => {
        const [zero, ten, missing] = fixture.ids;
        const expected = [[zero, ten], [missing], [ten, zero], [missing]];
        expect(pages.map(({ body }) => body.data.map((item: { id: string }) => item.id))).toEqual(expected);
        for (const { page, body } of pages) {
          expect(body.meta.pagination.offset).toEqual({
            currentPage: page,
            pageSize: 2,
            totalItems: 3,
            totalPages: 2,
          });
          if (page === 2) {
            expect(body.data[0].customFields).not.toHaveProperty(fixture.fieldKey);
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
      const url = new URL("v0/tickets", api.browserApiBaseUrl).href;
      await test.step("Given an authenticated caller with a valid collection endpoint", async () => {
        await taskmigo.signIn();
        const response = await api.request.get(url, { params: { page: 1, pageSize: 1 } });
        expect(response.status()).toBe(200);
      });

      const responses = await test.step("When the caller requests invalid pagination boundaries", async () =>
        Promise.all(
          [{ page: 0 }, { pageSize: 0 }, { pageSize: 101 }].map((params) => api.request.get(url, { params })),
        ));

      await test.step("Then invalid pagination fails with validation errors and no items", async () => {
        for (const response of responses) {
          expect(response.status()).toBe(422);
          expect(await response.json()).toMatchObject({
            success: false,
            statusCode: 422,
            error: { code: "VALIDATION_ERROR" },
            data: null,
          });
        }
      });
    },
  );
});
