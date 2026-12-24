import { createClient } from "@taskmigo/sdk";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { connectKernel } from "#/index.ts";

const cleanups: (() => void)[] = [];
const draft = { effect: "deny", scope: "object", method: "PATCH", path: "/api/v0/tickets/.*", policy: "true" } as const;

beforeEach(() => vi.stubGlobal("location", new URL("https://taskmigo.test")));

afterEach(() => {
  for (const cleanup of cleanups.splice(0)) {
    cleanup();
  }
  vi.unstubAllGlobals();
});

/** A connected SDK whose backend answers every request alike and records what it was sent. */
function open(data: unknown, status = 200) {
  const requests: { method: string; path: string; body: unknown }[] = [];

  vi.stubGlobal(
    "fetch",
    vi.fn<typeof fetch>(async (input) => {
      if (!(input instanceof Request)) {
        throw new TypeError("Expected a native Request");
      }

      requests.push({
        method: input.method,
        path: new URL(input.url).pathname,
        body: input.method === "GET" ? undefined : await input.json(),
      });

      return Response.json({ success: status < 400, data, meta: {} }, { status });
    }),
  );

  const kernel = connectKernel();
  const client = createClient(kernel.port);
  cleanups.push(client.close, kernel.close);

  return { playground: client.sdk.statementPlayground, requests };
}

describe(
  "Statement playground transport",
  { meta: { requirement: ["AUTHORIZATION-FR-0010", "AUTHORIZATION-FR-0011"], issue: ["taskmigo/taskmigo#633"] } },
  () => {
    it("sends the inputs unchanged, with the null values a condition may read", async () => {
      const { playground, requests } = open({ statements: [], results: [] });

      const input = {
        user: "linh.tran",
        assumed: { id: "0198b1c2-0000-7000-8000-000000000002", roles: ["developer"], groups: [] },
        method: "PATCH" as const,
        path: "/api/v0/tickets/t-42",
        // oxlint-disable-next-line unicorn/no-null
        object: { severity: null },
      };

      await expect(playground.run({ draft, inputs: [input] })).resolves.toMatchObject({ ok: true });

      expect(requests).toEqual([
        { method: "POST", path: "/api/bff/v0/statement-playground/runs", body: { draft, inputs: [input] } },
      ]);
    });

    it("creates a Statement for the chosen Roles and keeps the reason of a refusal", async () => {
      const statement = { ...draft, roleIds: ["0198b1c2-0000-7000-8000-000000000001"] };
      const { playground, requests } = open({}, 409);

      await expect(playground.createStatement({ code: "ticket_deny", statement })).resolves.toEqual({
        ok: false,
        status: 409,
      });

      expect(requests).toEqual([
        {
          method: "POST",
          path: "/api/bff/v0/statement-playground/statements",
          body: { code: "ticket_deny", statement },
        },
      ]);
    });
  },
);
