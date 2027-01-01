import { createClient } from "@taskmigo/sdk";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { connectKernel } from "#/index.ts";
import { Features } from "../../../../../test/tags";

const cleanups: (() => void)[] = [];

beforeEach(() => vi.stubGlobal("location", new URL("https://taskmigo.test")));

afterEach(() => {
  for (const cleanup of cleanups.splice(0)) {
    cleanup();
  }
  vi.unstubAllGlobals();
});

function open(respond: (request: Request) => Response) {
  const fetcher = vi.fn<typeof fetch>(async (request) => {
    if (!(request instanceof Request)) {
      throw new TypeError("Expected a native Request");
    }

    return respond(request);
  });

  vi.stubGlobal("fetch", fetcher);
  const kernel = connectKernel();
  const client = createClient(kernel.port);
  cleanups.push(client.close, kernel.close);

  const requests = () =>
    fetcher.mock.calls.map(([request]) => {
      if (!(request instanceof Request)) {
        throw new TypeError("Expected a native Request");
      }

      return new URL(request.url);
    });

  return { sdk: client.sdk, requests };
}

const list = () => Response.json({ success: true, data: [], meta: {} });
const id = "6f1b3c36-3b43-4d6e-9c64-8f6c1a2f7b10";

test(
  "basic filters become one escaped AND expression and sorts keep priority",
  { tags: [Features.Access, Features.People, Features.Search], meta: { testcase: ["SEARCH-TC-0005:9cz4YN0d"] } },
  async () => {
    const { sdk, requests } = open(list);

    await sdk.users.list({
      page: 1,
      pageSize: 20,
      basic: { firstName: 'a"b', lastName: " ", username: String.raw`c\d`, status: "ACTIVE" },
      sorts: [
        { field: "lastName", direction: "desc" },
        { field: "username", direction: "asc" },
      ],
    });

    const url = requests()[0];

    expect(url?.searchParams.get("filterBy")).toBe(
      String.raw`contains(object.firstName, "a\"b") && contains(object.username, "c\\d") && object.status == "ACTIVE"`,
    );

    expect(url?.searchParams.getAll("sortBy")).toEqual(["-lastName", "username"]);
  },
);

test(
  "an expression replaces the basic fields",
  { tags: [Features.Access, Features.People, Features.Search] },
  async () => {
    const { sdk, requests } = open(list);

    await sdk.users.list({ page: 1, pageSize: 20, basic: { username: "x" }, expression: 'object.status == "ACTIVE"' });

    expect(requests()[0]?.searchParams.get("filterBy")).toBe('object.status == "ACTIVE"');
  },
);

test(
  "Group and Role search covers display name and code",
  { tags: [Features.Access, Features.People, Features.Search] },
  async () => {
    const { sdk, requests } = open(list);

    await sdk.groups.list({ page: 1, pageSize: 10, search: "qa" });
    await sdk.roles.list({ page: 1, pageSize: 10 });

    expect(requests()[0]?.searchParams.get("filterBy")).toBe(
      'contains(object.displayName, "qa") || contains(object.code, "qa")',
    );

    expect(requests()[1]?.searchParams.has("filterBy")).toBe(false);
  },
);

test(
  "create sends the registration body and delete targets one User",
  { tags: [Features.Access, Features.People, Features.Search] },
  async () => {
    const { sdk, requests } = open((request) => {
      if (request.method === "POST") {
        return Response.json({ success: true, data: { id }, meta: {} });
      }

      return Response.json({ success: true, meta: {} });
    });

    const registration = { username: "ada", firstName: "Ada", lastName: "Lovelace", groupIds: [id] };

    await expect(sdk.users.create(registration)).resolves.toMatchObject({ ok: true, value: { data: { id } } });
    await expect(sdk.users.delete({ id })).resolves.toMatchObject({ ok: true });

    expect(requests().map((url) => url.pathname)).toEqual(["/api/bff/v0/users", `/api/bff/v0/users/${id}`]);
  },
);

test(
  "update patches one escaped User id with only the changed fields",
  { tags: [Features.Access, Features.People, Features.Search], meta: { requirement: ["USER-FR-0008"] } },
  async () => {
    const sent: { method: string; body: unknown }[] = [];

    const { sdk, requests } = open((request) => {
      sent.push({ method: request.method, body: undefined });

      void request
        .clone()
        .json()
        .then((body) => (sent[0]!.body = body));

      return Response.json({ success: true, meta: {} });
    });

    await expect(sdk.users.update({ id, lastName: "King", groupIds: [id] })).resolves.toMatchObject({ ok: true });

    expect(requests().map((url) => url.pathname)).toEqual([`/api/bff/v0/users/${id}`]);
    expect(sent[0]?.method).toBe("PATCH");
    await vi.waitFor(() => expect(sent[0]?.body).toEqual({ lastName: "King", groupIds: [id] }));
  },
);

test(
  "failed create and delete report the HTTP status",
  { tags: [Features.Access, Features.People, Features.Search] },
  async () => {
    const { sdk } = open(() => new Response("{}", { status: 409 }));

    await expect(sdk.users.create({ username: "ada", firstName: "Ada", lastName: "L" })).resolves.toEqual({
      ok: false,
      status: 409,
    });

    await expect(sdk.users.delete({ id })).resolves.toEqual({ ok: false, status: 409 });
  },
);

test(
  "details and effective Statements are read for one escaped User id",
  {
    tags: [Features.Access, Features.People, Features.Search],
    meta: { requirement: ["USER-UI-0003", "USER-UI-0004"] },
  },
  async () => {
    const { sdk, requests } = open((request) =>
      request.url.endsWith("/effective-statements")
        ? Response.json({
            success: true,
            data: { statements: [{ code: "read_all" }] },
            meta: {},
          })
        : Response.json({ success: true, data: { id, displayName: "Ada Lovelace", status: "ACTIVE" }, meta: {} }),
    );

    await expect(sdk.users.get({ id })).resolves.toMatchObject({ ok: true, value: { data: { id } } });

    await expect(sdk.users.effectiveStatements({ id })).resolves.toMatchObject({
      ok: true,
      value: { data: { statements: [{ code: "read_all" }] } },
    });

    expect(requests().map((url) => url.pathname)).toEqual([
      `/api/bff/v0/users/${id}`,
      `/api/bff/v0/users/${id}/effective-statements`,
    ]);
  },
);

test(
  "denied effective Statements report the HTTP status",
  { tags: [Features.Access, Features.People, Features.Search], meta: { requirement: ["USER-UI-0004"] } },
  async () => {
    const { sdk } = open(() => new Response("{}", { status: 403 }));

    await expect(sdk.users.effectiveStatements({ id })).resolves.toEqual({ ok: false, status: 403 });
  },
);

test(
  "password permission and replacement use the dedicated User credential route",
  { tags: [Features.Access, Features.People, Features.Search] },
  async () => {
    const methods: string[] = [];
    const bodies: Promise<unknown>[] = [];

    const { sdk, requests } = open((request) => {
      methods.push(request.method);
      if (request.method === "POST") {
        bodies.push(request.clone().json());
      }

      return Response.json({ success: true });
    });

    await sdk.users.passwordPermission({ id });

    await sdk.users.setPassword({
      id,
      password: "test-target-password",
      changeRequired: true,
    });

    expect(methods).toEqual(["GET", "POST"]);

    expect(requests().map((url) => url.pathname)).toEqual([
      `/api/bff/v0/users/${id}/password`,
      `/api/bff/v0/users/${id}/password`,
    ]);

    expect(await Promise.all(bodies)).toEqual([{ password: "test-target-password", changeRequired: true }]);
  },
);

const requestBody = (request: Request) => (request.method === "GET" ? undefined : request.clone().text());

test(
  "Groups and Roles are read, changed and deleted one at a time with only the sent fields",
  {
    tags: [Features.Access, Features.People, Features.Search],
    meta: { requirement: ["GROUP-FR-0003", "AUTHORIZATION-FR-0016"] },
  },
  async () => {
    const sent: [string, Promise<string> | undefined][] = [];
    const access = { assigned: [], inherited: [] };

    const { sdk, requests } = open((request) => {
      sent.push([request.method, requestBody(request)]);

      return Response.json({
        success: true,
        data: { id, groups: access, roles: access, statements: access },
        meta: {},
      });
    });

    await expect(sdk.groups.get({ id })).resolves.toMatchObject({ ok: true, value: { data: { id } } });
    await expect(sdk.groups.update({ id, description: "", roleIds: [] })).resolves.toMatchObject({ ok: true });
    await expect(sdk.groups.delete({ id })).resolves.toMatchObject({ ok: true });
    await expect(sdk.roles.get({ id })).resolves.toMatchObject({ ok: true, value: { data: { id } } });
    await expect(sdk.roles.update({ id, statementIds: [id] })).resolves.toMatchObject({ ok: true });
    await expect(sdk.roles.delete({ id })).resolves.toMatchObject({ ok: true });

    expect(requests().map((url) => url.pathname)).toEqual([
      ...Array.from({ length: 3 }, () => `/api/bff/v0/groups/${id}`),
      ...Array.from({ length: 3 }, () => `/api/bff/v0/roles/${id}`),
    ]);

    expect(sent.map(([method]) => method)).toEqual(["GET", "PATCH", "DELETE", "GET", "PATCH", "DELETE"]);
    expect(JSON.parse((await sent[1]?.[1]) ?? "")).toEqual({ description: "", roleIds: [] });
    expect(JSON.parse((await sent[4]?.[1]) ?? "")).toEqual({ statementIds: [id] });
  },
);

test(
  "Statement search covers description and code",
  { tags: [Features.Access, Features.People, Features.Search], meta: { requirement: ["AUTHORIZATION-UI-0002"] } },
  async () => {
    const { sdk, requests } = open(list);

    await sdk.statements.list({ page: 1, pageSize: 10, search: "ticket" });

    expect(requests()[0]?.searchParams.get("filterBy")).toBe(
      'contains(object.code, "ticket") || contains(object.description, "ticket")',
    );
  },
);
