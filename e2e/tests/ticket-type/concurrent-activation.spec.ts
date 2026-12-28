import { expect, test } from "#/sdk";

test.describe("Concurrent Template activation", () => {
  test(
    "allows only one activation from the same starting Template",
    {
      annotation: [{ type: "requirement", description: "TICKET-TEMPLATE-FR-0004" }],
    },
    async ({ taskmigo }) => {
      const { api } = taskmigo;
      const key = "activation_" + crypto.randomUUID().replaceAll("-", "_");
      const typesUrl = new URL("v0/ticket-types", api.browserApiBaseUrl).href;
      const headers = { Origin: new URL(api.browserApiBaseUrl).origin, "Content-Type": "application/json" };

      const type = await test.step("Given an active Type with an initial Template", async () => {
        await taskmigo.signIn();
        const created = await api.request.post(typesUrl, {
          headers,
          data: { key, name: key, fields: [] },
        });
        expect(created.status()).toBe(201);
        const { data } = await created.json();
        expect(data.currentTemplate).toMatchObject({ version: 1, status: "ACTIVE" });
        return data;
      });

      const templatesUrl = typesUrl + "/" + type.id + "/templates";
      const responses = await test.step("When two activation requests use the same expected version", async () => {
        const data = { expectedTemplateVersionId: type.currentTemplate.id, fields: [] };
        return Promise.all([
          api.request.post(templatesUrl, { headers, data }),
          api.request.post(templatesUrl, { headers, data }),
        ]);
      });

      await test.step("Then exactly one activation commits and the other conflicts", async () => {
        expect(responses.map((response) => response.status()).sort()).toEqual([201, 409]);
        const accepted = responses.find((response) => response.status() === 201)!;
        const rejected = responses.find((response) => response.status() === 409)!;
        const { data: winner } = await accepted.json();
        expect(winner).toMatchObject({ version: 2, status: "ACTIVE", fields: [] });
        expect(winner.id).not.toBe(type.currentTemplate.id);
        expect(await rejected.json()).toMatchObject({
          success: false,
          statusCode: 409,
          error: { code: "DOMAIN_CONFLICT" },
          data: null,
        });

        const history = await api.request.get(templatesUrl);
        expect(history.status()).toBe(200);
        expect((await history.json()).data).toEqual([
          expect.objectContaining({ id: type.currentTemplate.id, version: 1, status: "SUPERSEDED", fields: [] }),
          winner,
        ]);
        const current = await api.request.get(typesUrl + "/" + type.id);
        expect(current.status()).toBe(200);
        expect((await current.json()).data.currentTemplate).toEqual(winner);
      });
    },
  );
});
