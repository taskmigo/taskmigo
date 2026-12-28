import { expect, refusal, test, uniqueKey, type Taskmigo, type TicketDetail } from "#/sdk";

async function createTicket(taskmigo: Taskmigo) {
  const { api, seed } = taskmigo;

  await taskmigo.signIn();
  const required = await seed.field("STRING", { label: "Required text" });
  const number = await seed.field("NUMBER", { label: "Optional number" });
  const boolean = await seed.field("BOOLEAN", { label: "Optional Boolean" });
  const optional = await seed.field("STRING", { label: "Optional text" });
  const type = await seed.ticketType({
    fields: [required, number, boolean, optional].map((field) => ({
      fieldId: field.id,
      required: field === required,
    })),
  });
  const title = uniqueKey("atomic");
  const customFields = { [required.key]: "Original", [number.key]: 0, [boolean.key]: false };
  const { id } = await seed.ticket(type, { title, customFields });
  const before = await api.get<TicketDetail>(`tickets/${id}`);
  expect(before.ticket).toMatchObject({ id, title, status: "Open", templateVersionId: type.currentTemplate.id });
  expect(before.ticket.customFields).toEqual(customFields);

  return { path: `tickets/${id}`, before, required, number, boolean, optional };
}

test.describe("Atomic editing", () => {
  test(
    "rejects a mixed edit that clears a required value without persisting any changes",
    { annotation: { type: "requirement", description: "TICKET-AC-0003" } },
    async ({ taskmigo }) => {
      const { api } = taskmigo;
      const fixture =
        await test.step("Given a Ticket with a required value and optional zero and No values", async () =>
          createTicket(taskmigo));

      const rejected = await test.step("When an edit clears the required value and changes other values", async () =>
        api.send("PATCH", fixture.path, {
          data: {
            title: "Must not persist",
            status: "Closed",
            customFields: { [fixture.number.key]: 7, [fixture.boolean.key]: true, [fixture.required.key]: null },
          },
        }));

      await test.step("Then the entire edit fails and the original values and timestamps remain unchanged", async () => {
        expect(rejected).toMatchObject(refusal(400, "INVALID_REQUEST"));
        expect(await api.get(fixture.path)).toEqual(fixture.before);
      });
    },
  );

  test(
    "preserves the Ticket when equivalent values and an absent optional field are submitted",
    { annotation: { type: "requirement", description: "TICKET-AC-0007" } },
    async ({ taskmigo }) => {
      const { api } = taskmigo;
      const fixture =
        await test.step("Given a Ticket with saved zero and No values and an absent optional value", async () =>
          createTicket(taskmigo));

      const saved = await test.step("When the editor submits the same values and clears the absent field", async () =>
        api.patch(fixture.path, {
          title: fixture.before.ticket.title,
          status: fixture.before.ticket.status,
          customFields: { [fixture.number.key]: 0, [fixture.boolean.key]: false, [fixture.optional.key]: null },
        }));

      await test.step("Then the confirmed Ticket and its update timestamp remain unchanged", async () => {
        expect(saved).toEqual(fixture.before.ticket);
        expect(await api.get(fixture.path)).toEqual(fixture.before);
      });
    },
  );
});
