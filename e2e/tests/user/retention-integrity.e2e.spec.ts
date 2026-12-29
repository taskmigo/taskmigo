import { expect, refusal, test } from "#/sdk";
import { ana } from "#/fixtures/people.ts";

interface AuditEvent {
  entityId: string;
  operation: string;
  changes: object[];
}

test.describe("Retention integrity", () => {
  test(
    "rejects repeated deletion and grant changes without resetting retention or recording another audit",
    {
      annotation: [
        { type: "requirement", description: "USER-RETENTION-FR-0002" },
        { type: "requirement", description: "AUDIT-FR-0004" },
      ],
    },
    async ({ taskmigo }) => {
      const { api, data } = taskmigo;
      const { username } = data.values(ana).users.ana;
      const readUsers = () => api.get("users", { filterBy: `object.username == "${username}"` });
      const readEvents = async (id: string) => {
        const events = await api.get<AuditEvent[]>("audit/user/logs", { page: 1, pageSize: 100 });

        return events.filter((event) => event.entityId === id);
      };

      const id = await test.step("Given a new isolated User and positive retention configuration", async () => {
        await taskmigo.signIn();
        const { retention } = await api.get<{ retention: { user: string } }>("configuration");
        expect(retention.user).toMatch(/^P[1-9][0-9]*D$/);

        return (await data.create(ana)).users.ana.id;
      });

      await test.step("When the manager deletes the User", async () => {
        await api.delete(`users/${id}`);
      });

      const before = await test.step("Then retention starts and the deletion audit is recorded", async () => {
        const user = await readUsers();
        expect(user).toEqual([
          expect.objectContaining({ id, username, status: "RETAINED", retainedAt: expect.any(String) }),
        ]);
        const events = await readEvents(id);
        expect(events.map((event) => event.operation)).toEqual(["DELETE", "CREATE"]);
        expect(events[0]!.changes).toContainEqual(expect.objectContaining({ field: "status", after: "RETAINED" }));

        return { user, events };
      });

      await test.step("When another deletion is attempted and the removed direct Statement route is called", async () => {
        expect(await api.send("DELETE", `users/${id}`)).toMatchObject(refusal(404));

        const removed = await api.send("PATCH", `users/${id}/statements`, { data: { statementIds: [] } });
        expect(removed.status).toBe(404);
      });

      await test.step("Then the retained identity and its original audit events remain unchanged", async () => {
        expect(await readUsers()).toEqual(before.user);
        expect(await readEvents(id)).toEqual(before.events);
      });
    },
  );

  test(
    "rejects invalid retention settings without changing effective configuration",
    { annotation: { type: "requirement", description: "USER-RETENTION-BR-0008" } },
    async ({ taskmigo }) => {
      const { api } = taskmigo;

      const before =
        await test.step("Given an authorized manager and the current retention configuration", async () => {
          await taskmigo.signIn();

          return api.get("configuration");
        });

      const rejected = await test.step("When invalid durations or unknown settings are submitted", async () => {
        const changes = [
          { retention: { user: "-P1D" } },
          { retention: { user: "PT1H" } },
          { retention: { user: "PT36H" } },
          { retention: { user: "not-a-duration" } },
          { retention: { unknown: true } },
          { unknown: true },
        ];
        return Array.fromAsync(changes, (change) => api.send("PATCH", "configuration", { data: change }));
      });

      await test.step("Then every invalid change fails without changing the effective retention", async () => {
        for (const answer of rejected) {
          expect(answer).toMatchObject(refusal(400, "DOMAIN_BAD_REQUEST"));
        }
        expect(await api.get("configuration")).toEqual(before);
      });
    },
  );
});
