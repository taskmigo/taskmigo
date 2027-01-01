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

function open() {
  const kernel = connectKernel();
  const client = createClient(kernel.port);

  cleanups.push(client.close, kernel.close);

  return client.sdk;
}

test(
  "read operations use the authorized routes and preserve offset pagination",
  { tags: [Features.Platform] },
  async () => {
    const pagination = { offset: { currentPage: 2, pageSize: 20, totalItems: 30, totalPages: 2 } };

    const fetcher = vi.fn<typeof fetch>(async (input) => {
      if (!(input instanceof Request)) {
        throw new TypeError("Expected a native Request");
      }
      const path = new URL(input.url).pathname;

      return Response.json({
        success: true,
        data: path.endsWith("/configuration") ? { retention: { user: "P30D" } } : [{ id: "one" }],
        meta: path.endsWith("/configuration") ? {} : { pagination },
      });
    });

    vi.stubGlobal("fetch", fetcher);
    const sdk = open();
    const page = { page: 2, pageSize: 20 };

    for (const call of [sdk.users.list, sdk.groups.list, sdk.roles.list, sdk.statements.list, sdk.audit.listUserLogs]) {
      await expect(call(page)).resolves.toMatchObject({
        ok: true,
        value: { data: [{ id: "one" }], meta: { pagination } },
      });
    }

    await expect(sdk.configuration.get()).resolves.toMatchObject({
      ok: true,
      value: { data: { retention: { user: "P30D" } } },
    });

    const requests = fetcher.mock.calls.map(([request]) => {
      if (!(request instanceof Request)) {
        throw new TypeError("Expected a native Request");
      }

      return [request.method, request.url];
    });

    expect(requests).toEqual([
      ...["users", "groups", "roles", "statements", "audit/user/logs"].map((path) => [
        "GET",
        "https://taskmigo.test/api/bff/v0/" + path + "?page=2&pageSize=20",
      ]),
      ["GET", "https://taskmigo.test/api/bff/v0/configuration"],
    ]);
  },
);

test(
  "invalid pagination never dispatches and authorization failures preserve status",
  { tags: [Features.Platform] },
  async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(Response.json({}, { status: 401 }));
    vi.stubGlobal("fetch", fetcher);
    const sdk = open();

    await expect(sdk.users.list({ page: 0, pageSize: 20 })).rejects.toMatchObject({ code: "INVALID_REQUEST" });
    expect(fetcher).not.toHaveBeenCalled();
    await expect(sdk.users.list({ page: 1, pageSize: 20 })).resolves.toEqual({ ok: false, status: 401 });
  },
);
