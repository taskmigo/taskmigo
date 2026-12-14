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

function open() {
  const kernel = connectKernel();
  const client = createClient(kernel.port);

  cleanups.push(client.close, kernel.close);

  return client.sdk;
}

test("navigation probes preserve fixed routes and transfer only the readable result", async () => {
  const fetcher = vi
    .fn<typeof fetch>()
    .mockImplementation(() => Promise.resolve(Response.json({ success: true, data: "x".repeat(300_000), meta: {} })));

  vi.stubGlobal("fetch", fetcher);
  const sdk = open();

  const destinations = [
    "tickets",
    "users",
    "groups",
    "ticketTypes",
    "ticketFields",
    "roles",
    "statements",
    "configuration",
    "audit",
  ] as const;

  for (const destination of destinations) {
    await expect(sdk.workspace.canRead({ destination })).resolves.toEqual({ ok: true, value: true });
  }

  expect(
    fetcher.mock.calls.map(([request]) => {
      if (!(request instanceof Request)) {
        throw new TypeError("Expected a native Request");
      }

      return request.url.replace("https://taskmigo.test/api/bff/v0", "");
    }),
  ).toEqual([
    "/tickets?pageSize=1",
    "/users?pageSize=1",
    "/groups?pageSize=1",
    "/ticket-types",
    "/ticket-fields",
    "/roles?pageSize=1",
    "/statements?pageSize=1",
    "/configuration",
    "/audit/user/logs?pageSize=1",
  ]);
});

test.each([401, 403, 500])("navigation preserves backend status %s", async (status) => {
  const fetcher = vi.fn<typeof fetch>().mockResolvedValue(Response.json({}, { status }));
  vi.stubGlobal("fetch", fetcher);
  const sdk = open();

  await expect(sdk.workspace.canRead({ destination: "users" })).resolves.toEqual({ ok: false, status });
});

test("unknown destinations never reach HTTP", async () => {
  const fetcher = vi.fn<typeof fetch>();
  vi.stubGlobal("fetch", fetcher);
  const sdk = open();

  // @ts-expect-error Exercise the runtime boundary against an invalid caller.
  await expect(sdk.workspace.canRead({ destination: "unknown" })).rejects.toMatchObject({ code: "INVALID_REQUEST" });
  expect(fetcher).not.toHaveBeenCalled();
});
