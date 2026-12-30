import { accepted, expect, refusal, test, type TicketField } from "#/sdk";
import { effort } from "#/fixtures/tickets.ts";

test.describe("Concurrent registration", { tag: "@feature/ticket-fields" }, () => {
  test(
    "registers a duplicate key at most once when requests compete",
    {
      annotation: [{ type: "requirement", description: "TICKET-FIELD-FR-0006" }],
    },
    async ({ taskmigo }) => {
      const { api, data } = taskmigo;
      const { key } = data.values(effort).fields.effort;
      const readRegistered = async () =>
        (await api.get<TicketField[]>("ticket-fields")).filter((field) => field.key === key);
      const requests = [
        { key, labels: { en: "First registration" }, dataType: "NUMBER" },
        { key, labels: { en: "Second registration" }, dataType: "STRING" },
      ];

      await test.step("Given an authenticated manager and an unused Field key", async () => {
        await taskmigo.signIn();
        expect(await readRegistered()).toEqual([]);
      });

      const answers = await test.step("When competing registrations submit the same key", async () =>
        Promise.all(requests.map((request) => api.send<TicketField>("POST", "ticket-fields", { data: request }))));

      await test.step("Then one Field is persisted exactly as accepted and the other request conflicts", async () => {
        const winnerIndex = answers[0]!.status === 201 ? 0 : 1;
        const winner = accepted(answers[winnerIndex]!, 201);
        expect(winner).toMatchObject({ ...requests[winnerIndex], status: "ACTIVE" });
        expect(answers[1 - winnerIndex]).toMatchObject(refusal(409, "DOMAIN_CONFLICT"));
        expect(await readRegistered()).toEqual([winner]);
        expect(await api.get(`ticket-fields/${winner.id}`)).toEqual(winner);
      });
    },
  );
});
