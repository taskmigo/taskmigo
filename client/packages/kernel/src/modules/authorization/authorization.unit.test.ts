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
  const queries: URLSearchParams[] = [];

  vi.stubGlobal(
    "fetch",
    vi.fn<typeof fetch>(async (input) => {
      if (!(input instanceof Request)) {
        throw new TypeError("Expected a native Request");
      }

      const url = new URL(input.url);
      queries.push(url.searchParams);

      requests.push({
        method: input.method,
        path: url.pathname,
        body: input.method === "GET" ? undefined : await input.json(),
      });

      return Response.json({ success: status < 400, data, meta: {} }, { status });
    }),
  );

  const kernel = connectKernel();
  const client = createClient(kernel.port);
  cleanups.push(client.close, kernel.close);

  return { playground: client.sdk.statementPlayground, logs: client.sdk.aclLogs, requests, queries };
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

describe(
  "ACL log transport",
  { meta: { requirement: ["AUTHORIZATION-FR-0015"], issue: ["taskmigo/taskmigo#633"] } },
  () => {
    const id = "0198b1c2-0000-7000-8000-000000000001";
    const page = { page: 1, pageSize: 20 };

    it("turns the basic fields into one escaped expression and keeps the order of the sorts", async () => {
      const { logs, requests, queries } = open([]);

      await logs.list({
        ...page,
        basic: { id, actorName: ' li"nh ', method: "PATCH", path: "/tickets", allowed: "false" },
        sorts: [
          { field: "allowed", direction: "asc" },
          { field: "occurredAt", direction: "desc" },
        ],
      });

      expect(requests).toEqual([{ method: "GET", path: "/api/bff/v0/acl-logs", body: undefined }]);

      expect(queries[0]?.get("filterBy")).toBe(
        `object.id == "${id}"` +
          String.raw` && (contains(object.actorName, "li\"nh") || contains(object.actorUsername, "li\"nh"))` +
          ' && object.method == "PATCH" && contains(object.path, "/tickets") && object.allowed == false',
      );

      expect(queries[0]?.getAll("sortBy")).toEqual(["allowed", "-occurredAt"]);
    });

    it("an expression replaces the basic fields, and an empty search sends no filter", async () => {
      const { logs, queries } = open([]);

      await logs.list({ ...page, basic: { method: "GET" }, expression: "object.status == 403" });
      await logs.list({ ...page, basic: { actorName: " " } });

      expect(queries.map((query) => query.getAll("filterBy"))).toEqual([["object.status == 403"], []]);
    });

    it("asks for one side of the Statements of a request", async () => {
      const { logs, requests, queries } = open([]);

      await logs.statements({
        ...page,
        id,
        tookPart: false,
        basic: { code: "ticket", effect: "DENY", result: "OTHER_PATH" },
      });

      expect(requests[0]?.path).toBe(`/api/bff/v0/acl-logs/${id}/statements`);
      expect(queries[0]?.get("tookPart")).toBe("false");

      expect(queries[0]?.get("filterBy")).toBe(
        'contains(object.code, "ticket") && object.effect == "DENY" && object.result == "OTHER_PATH"',
      );
    });
  },
);
