import { createClient } from "@taskmigo/sdk";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { connectKernel } from "#/index.ts";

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

test("basic filters become one escaped AND expression and sorts keep priority", async () => {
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
});

test("an expression replaces the basic fields", async () => {
  const { sdk, requests } = open(list);

  await sdk.users.list({ page: 1, pageSize: 20, basic: { username: "x" }, expression: 'object.status == "ACTIVE"' });

  expect(requests()[0]?.searchParams.get("filterBy")).toBe('object.status == "ACTIVE"');
});

test("Group and Role search covers display name and code", async () => {
  const { sdk, requests } = open(list);

  await sdk.groups.list({ page: 1, pageSize: 10, search: "qa" });
  await sdk.roles.list({ page: 1, pageSize: 10 });

  expect(requests()[0]?.searchParams.get("filterBy")).toBe(
    'contains(object.displayName, "qa") || contains(object.code, "qa")',
  );

  expect(requests()[1]?.searchParams.has("filterBy")).toBe(false);
});

test("create sends the registration body and delete targets one User", async () => {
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
});

test("failed create and delete report the HTTP status", async () => {
  const { sdk } = open(() => new Response("{}", { status: 409 }));

  await expect(sdk.users.create({ username: "ada", firstName: "Ada", lastName: "L" })).resolves.toEqual({
    ok: false,
    status: 409,
  });

  await expect(sdk.users.delete({ id })).resolves.toEqual({ ok: false, status: 409 });
});
