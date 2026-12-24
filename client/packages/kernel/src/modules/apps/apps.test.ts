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

const metadata = { meta: { requirement: ["WORKSPACE-UI-0002"], issue: ["taskmigo/taskmigo#617"] } };

test("lists the visible apps with one request", metadata, async () => {
  const data = [
    {
      code: "tickets",
      links: [{ label: "Ticket", path: "/work/tickets", group: "workspace", icon: "clipboard-list" }],
    },
    { code: "notKnownYet", links: [] },
  ];

  const fetcher = vi
    .fn<typeof fetch>()
    .mockImplementation(() => Promise.resolve(Response.json({ success: true, data, meta: {} })));

  vi.stubGlobal("fetch", fetcher);

  await expect(open().apps.list({ locale: "vi" })).resolves.toEqual({
    ok: true,
    value: expect.objectContaining({ data }),
  });

  expect(fetcher).toHaveBeenCalledTimes(1);
  expect((fetcher.mock.calls[0]?.[0] as Request).url).toBe("https://taskmigo.test/api/bff/v0/apps?locale=vi");
});

test.each([401, 403, 500])("the app list preserves backend status %s", async (status) => {
  vi.stubGlobal("fetch", vi.fn<typeof fetch>().mockResolvedValue(Response.json({}, { status })));

  await expect(open().apps.list({ locale: "vi" })).resolves.toEqual({ ok: false, status });
});
