import { accepted, expect, refusal, test, type TicketTemplate, type TicketType } from "#/sdk";
import { repairType } from "#/fixtures/tickets.ts";

test.describe("Concurrent Template activation", { tag: "@feature/ticket-types" }, () => {
  test(
    "allows only one activation from the same starting Template",
    {
      annotation: [{ type: "requirement", description: "TICKET-TEMPLATE-FR-0004" }],
    },
    async ({ taskmigo }) => {
      const { api, data } = taskmigo;

      const { type, before } = await test.step("Given an active Type with an initial Template", async () => {
        await taskmigo.signIn();
        const { type } = await data.load(repairType);
        const before = await api.get<TicketTemplate[]>(`ticket-types/${type.id}/templates`);
        expect(before.at(-1)).toEqual(type.currentTemplate);
        expect(type.currentTemplate.status).toBe("ACTIVE");

        return { type, before };
      });

      const { version } = type.currentTemplate;
      const templates = `ticket-types/${type.id}/templates`;
      const answers = await test.step("When two activation requests use the same expected version", async () => {
        const template = { expectedTemplateVersionId: type.currentTemplate.id, fields: [] };
        const activate = () => api.send<TicketTemplate>("POST", templates, { data: template });

        return Promise.all([activate(), activate()]);
      });

      await test.step("Then exactly one activation commits and the other conflicts", async () => {
        const [activated, rejected] = answers.toSorted((left, right) => left.status - right.status);
        const winner = accepted(activated!, 201);
        expect(winner).toMatchObject({ version: version + 1, status: "ACTIVE", fields: [] });
        expect(winner.id).not.toBe(type.currentTemplate.id);
        expect(rejected).toMatchObject(refusal(409, "DOMAIN_CONFLICT"));

        expect(await api.get(templates)).toEqual([
          ...before.slice(0, -1),
          expect.objectContaining({ id: type.currentTemplate.id, version, status: "SUPERSEDED", fields: [] }),
          winner,
        ]);
        const { currentTemplate } = await api.get<TicketType>(`ticket-types/${type.id}`);
        expect(currentTemplate).toEqual(winner);
      });
    },
  );
});
