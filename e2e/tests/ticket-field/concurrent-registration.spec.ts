import { expect, test } from "#/sdk";

test.describe("Concurrent registration", () => {
  test(
    "registers a duplicate key at most once when requests compete",
    {
      annotation: [{ type: "requirement", description: "TICKET-FIELD-FR-0006" }],
    },
    async ({ taskmigo }) => {
      const { api } = taskmigo;
      const key = "concurrent_" + crypto.randomUUID().replaceAll("-", "_");
      const fieldsUrl = new URL("v0/ticket-fields", api.browserApiBaseUrl).href;
      const headers = { Origin: new URL(api.browserApiBaseUrl).origin, "Content-Type": "application/json" };

      await test.step("Given an authenticated manager and an unused Field key", async () => {
        await taskmigo.signIn();
        const fields = await api.request.get(fieldsUrl);
        expect(fields.status()).toBe(200);
        expect((await fields.json()).data.filter((item: { key: string }) => item.key === key)).toEqual([]);
      });

      const responses = await test.step("When competing registrations submit the same key", async () =>
        Promise.all([
          api.request.post(fieldsUrl, {
            headers,
            data: { key, labels: { en: "First registration" }, dataType: "NUMBER" },
          }),
          api.request.post(fieldsUrl, {
            headers,
            data: { key, labels: { en: "Second registration" }, dataType: "STRING" },
          }),
        ]));

      await test.step("Then one Field is persisted exactly as accepted and the other request conflicts", async () => {
        expect(responses.map((response) => response.status()).sort()).toEqual([201, 409]);
        const winnerIndex = responses.findIndex((response) => response.status() === 201);
        const { data: winner } = await responses[winnerIndex]!.json();
        expect(winner).toMatchObject({
          key,
          labels: { en: winnerIndex === 0 ? "First registration" : "Second registration" },
          dataType: winnerIndex === 0 ? "NUMBER" : "STRING",
          status: "ACTIVE",
        });
        expect(await responses[1 - winnerIndex]!.json()).toMatchObject({
          success: false,
          statusCode: 409,
          error: { code: "DOMAIN_CONFLICT" },
          data: null,
        });
        const fields = await api.request.get(fieldsUrl);
        expect(fields.status()).toBe(200);
        expect((await fields.json()).data.filter((item: { key: string }) => item.key === key)).toEqual([winner]);
        const persisted = await api.request.get(fieldsUrl + "/" + winner.id);
        expect(persisted.status()).toBe(200);
        expect((await persisted.json()).data).toEqual(winner);
      });
    },
  );
});
