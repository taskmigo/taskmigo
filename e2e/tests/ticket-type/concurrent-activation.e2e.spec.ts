import { accepted, expect, refusal, test, type TicketTemplate, type TicketType } from "#/sdk";

test.describe("Concurrent Template activation", () => {
  test(
    "allows only one activation from the same starting Template",
    {
      annotation: [{ type: "requirement", description: "TICKET-TEMPLATE-FR-0004" }],
    },
    async ({ taskmigo }) => {
      const { api, seed } = taskmigo;

      const type = await test.step("Given an active Type with an initial Template", async () => {
        await taskmigo.signIn();
        const type = await seed.ticketType();
        expect(type.currentTemplate).toMatchObject({ version: 1, status: "ACTIVE" });

        return type;
      });

      const templates = `ticket-types/${type.id}/templates`;
      const answers = await test.step("When two activation requests use the same expected version", async () => {
        const data = { expectedTemplateVersionId: type.currentTemplate.id, fields: [] };
        const activate = () => api.send<TicketTemplate>("POST", templates, { data });

        return Promise.all([activate(), activate()]);
      });

      await test.step("Then exactly one activation commits and the other conflicts", async () => {
        const [activated, rejected] = answers.toSorted((left, right) => left.status - right.status);
        const winner = accepted(activated!, 201);
        expect(winner).toMatchObject({ version: 2, status: "ACTIVE", fields: [] });
        expect(winner.id).not.toBe(type.currentTemplate.id);
        expect(rejected).toMatchObject(refusal(409, "DOMAIN_CONFLICT"));

        expect(await api.get(templates)).toEqual([
          expect.objectContaining({ id: type.currentTemplate.id, version: 1, status: "SUPERSEDED", fields: [] }),
          winner,
        ]);
        const { currentTemplate } = await api.get<TicketType>(`ticket-types/${type.id}`);
        expect(currentTemplate).toEqual(winner);
      });
    },
  );
});
