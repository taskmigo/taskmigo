import { accepted, expect, refusal, test, uniqueKey } from "#/sdk";

test.describe("Invalid registration", () => {
  test(
    "rejects unknown initial assignments without creating a User or a successful audit",
    {
      // The scenario counts all audit events, so nothing else may record one meanwhile.
      lock: "-exclusive-",
      annotation: { type: "requirement", description: "USER-AC-0001" },
    },
    async ({ taskmigo }) => {
      const { api } = taskmigo;
      const username = uniqueKey("invalid");
      const filterBy = "object.username == " + JSON.stringify(username);
      const readUsers = () => api.get("users", { filterBy });
      const countAuditEvents = async () => {
        const audit = await api.send("GET", "audit/user/logs", { params: { page: 1, pageSize: 1 } });
        accepted(audit);

        return audit.body.meta.pagination.offset.totalItems;
      };

      const before = await test.step("Given an authorized manager and an unused username", async () => {
        await taskmigo.signIn();
        expect(await readUsers()).toEqual([]);

        return countAuditEvents();
      });

      const rejected = await test.step("When registration references an unknown Role or Group", async () => {
        const assignments = [{ roleIds: [crypto.randomUUID()] }, { groupIds: [crypto.randomUUID()] }];
        return Array.fromAsync(assignments, (assignment) =>
          api.send("POST", "users", {
            data: { username, firstName: "Invalid", lastName: "Assignment", ...assignment },
          }),
        );
      });

      await test.step("Then neither registration creates a User or a successful audit", async () => {
        for (const answer of rejected) {
          expect(answer).toMatchObject(refusal(400));
        }
        expect(await readUsers()).toEqual([]);
        expect(await countAuditEvents()).toBe(before);
      });
    },
  );
});
