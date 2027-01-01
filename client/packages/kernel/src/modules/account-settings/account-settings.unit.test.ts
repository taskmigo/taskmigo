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

const settings = {
  language: "ja",
  themeColor: "blue",
  commentOrder: "desc",
  discussionOrder: "asc",
  timeZone: "Asia/Ho_Chi_Minh",
  timeZoneRules: { name: "Asia/Ho_Chi_Minh", initialOffset: 25_590, changes: [{ at: 171_820_800, offset: 25_200 }] },
};

const envelope = { success: true, data: settings, meta: {} };

test(
  "reads every account setting with one request",
  { tags: [Features.General], meta: { requirement: ["GENERAL-AC-0003", "GENERAL-AC-0005"] } },
  async () => {
    const fetcher = vi.fn<typeof fetch>().mockImplementation(() => Promise.resolve(Response.json(envelope)));

    vi.stubGlobal("fetch", fetcher);

    await expect(open().accountSettings.get()).resolves.toEqual({
      ok: true,
      value: expect.objectContaining({ data: settings }),
    });

    expect(fetcher).toHaveBeenCalledTimes(1);
    expect((fetcher.mock.calls[0]?.[0] as Request).url).toBe("https://taskmigo.test/api/bff/v0/me/settings");
  },
);

test(
  "lists the time zones to choose from",
  { tags: [Features.General], meta: { requirement: ["GENERAL-FR-0004"] } },
  async () => {
    const zones = [{ name: "Asia/Ho_Chi_Minh", formerNames: ["Asia/Saigon"], offset: 25_200 }];
    const answer = () => Promise.resolve(Response.json({ success: true, data: zones, meta: {} }));
    const fetcher = vi.fn<typeof fetch>().mockImplementation(answer);

    vi.stubGlobal("fetch", fetcher);

    await expect(open().accountSettings.timeZones()).resolves.toEqual({
      ok: true,
      value: expect.objectContaining({ data: zones }),
    });

    expect((fetcher.mock.calls[0]?.[0] as Request).url).toBe("https://taskmigo.test/api/bff/v0/me/settings/time-zones");
  },
);

test(
  "changes only the settings it carries",
  { tags: [Features.General], meta: { requirement: ["GENERAL-AC-0003", "GENERAL-AC-0005"] } },
  async () => {
    const sent: { method?: string; body?: string } = {};

    const fetcher = vi.fn<typeof fetch>().mockImplementation(async (input) => {
      const request = input as Request;

      sent.method = request.method;
      sent.body = await request.text();

      return Response.json(envelope);
    });

    vi.stubGlobal("fetch", fetcher);

    await open().accountSettings.change({ themeColor: "blue" });

    expect(sent).toEqual({ method: "PATCH", body: JSON.stringify({ themeColor: "blue" }) });
  },
);

test(
  "rejects an empty or unsupported change before any request",
  { tags: [Features.General], meta: { requirement: ["GENERAL-FR-0003"] } },
  async () => {
    const fetcher = vi.fn<typeof fetch>();

    vi.stubGlobal("fetch", fetcher);
    const sdk = open();

    await expect(sdk.accountSettings.change({})).rejects.toBeDefined();
    await expect(sdk.accountSettings.change({ themeColor: "pink" } as never)).rejects.toBeDefined();
    expect(fetcher).not.toHaveBeenCalled();
  },
);
