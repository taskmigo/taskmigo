import { expect, refusal, test, type Taskmigo, type TicketDetail } from "#/sdk";
import { inspection } from "#/fixtures/tickets.ts";

async function loadInspection(taskmigo: Taskmigo) {
  const { api, data } = taskmigo;

  await taskmigo.signIn();
  const { fields, type, tickets } = await data.load(inspection);
  const { id, title } = tickets.kitchen;
  const before = await api.get<TicketDetail>(`tickets/${id}`);
  expect(before.ticket).toMatchObject({ id, title, status: "Open", templateVersionId: type.currentTemplate.id });
  expect(before.ticket.customFields).toEqual({
    [fields.finding.key]: "Loose cable",
    [fields.score.key]: 0,
    [fields.passed.key]: false,
  });

  return { path: `tickets/${id}`, before, ...fields };
}

test.describe("Atomic editing", () => {
  test(
    "rejects a mixed edit that clears a required value without persisting any changes",
    { annotation: { type: "requirement", description: "TICKET-AC-0003" } },
    async ({ taskmigo }) => {
      const { api } = taskmigo;
      const { path, before, score, passed, finding } =
        await test.step("Given a Ticket with a required value and optional zero and No values", async () =>
          loadInspection(taskmigo));

      const rejected = await test.step("When an edit clears the required value and changes other values", async () =>
        api.send("PATCH", path, {
          data: {
            title: "Must not persist",
            status: "Closed",
            customFields: { [score.key]: 7, [passed.key]: true, [finding.key]: null },
          },
        }));

      await test.step("Then the entire edit fails and the original values and timestamps remain unchanged", async () => {
        expect(rejected).toMatchObject(refusal(400, "INVALID_REQUEST"));
        expect(await api.get(path)).toEqual(before);
      });
    },
  );

  test(
    "preserves the Ticket when equivalent values and an absent optional field are submitted",
    { annotation: { type: "requirement", description: "TICKET-AC-0007" } },
    async ({ taskmigo }) => {
      const { api } = taskmigo;
      const { path, before, score, passed, note } =
        await test.step("Given a Ticket with saved zero and No values and an absent optional value", async () =>
          loadInspection(taskmigo));

      const saved = await test.step("When the editor submits the same values and clears the absent field", async () =>
        api.patch(path, {
          title: before.ticket.title,
          status: before.ticket.status,
          customFields: { [score.key]: 0, [passed.key]: false, [note.key]: null },
        }));

      await test.step("Then the confirmed Ticket and its update timestamp remain unchanged", async () => {
        expect(saved).toEqual(before.ticket);
        expect(await api.get(path)).toEqual(before);
      });
    },
  );
});
