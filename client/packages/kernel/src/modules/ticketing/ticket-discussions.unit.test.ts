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

const summary = {
  id: "topic",
  title: "Root cause",
  author: { id: "jane", displayName: "Jane Miller" },
  createdAt: "2026-12-25T02:00:00Z",
  lastActivityAt: "2026-12-25T03:00:00.123Z",
  commentCount: 1,
};

const comment = {
  id: "comment",
  author: { id: "erased" },
  body: "Same **here**",
  createdAt: summary.lastActivityAt,
  version: 0,
  permissions: { edit: true, delete: false, restore: false },
};

test(
  "discussions and comments cross the typed channel",
  { tags: [Features.Tickets], meta: { requirement: ["TICKET-FR-0008", "TICKET-FR-0009"] } },
  async () => {
    const requests: unknown[] = [];

    const fetcher = vi.fn<typeof fetch>(async (request) => {
      if (!(request instanceof Request)) {
        throw new TypeError("Expected a native Request");
      }
      const url = new URL(request.url);

      requests.push([
        request.method,
        url.pathname.replace(/^.*\/tickets/, "") + url.search,
        request.body ? await request.json() : undefined,
      ]);

      let data: unknown = { ...summary, description: "Seen twice" };
      if (request.method === "POST") {
        data = { id: "created" };
      } else if (url.pathname.endsWith("/discussions")) {
        data = [summary];
      } else if (url.pathname.endsWith("/comments")) {
        data = [comment];
      }

      return Response.json({ success: true, data, meta: {} });
    });

    vi.stubGlobal("fetch", fetcher);
    const kernel = connectKernel();
    const { sdk, close } = createClient(kernel.port);
    cleanups.push(close, kernel.close);
    const discussion = { ticketId: "one", discussionId: "topic" };
    const page = { page: 2, pageSize: 20 };

    await expect(sdk.ticketDiscussions.list({ ticketId: "one", ...page, order: "desc" })).resolves.toMatchObject({
      ok: true,
      value: { data: [summary] },
    });

    await expect(sdk.ticketDiscussions.get(discussion)).resolves.toMatchObject({
      ok: true,
      value: { data: { description: "Seen twice" } },
    });

    await expect(sdk.ticketDiscussions.listComments({ ...discussion, ...page, order: "asc" })).resolves.toMatchObject({
      ok: true,
      value: { data: [comment] },
    });

    await expect(
      sdk.ticketDiscussions.create({ ticketId: "one", title: "Topic", description: "Text" }),
    ).resolves.toMatchObject({ ok: true, value: { data: { id: "created" } } });

    await expect(sdk.ticketDiscussions.addComment({ ...discussion, body: "Me too" })).resolves.toMatchObject({
      ok: true,
      value: { data: { id: "created" } },
    });

    expect(requests).toEqual([
      ["GET", "/one/discussions?page=2&pageSize=20&order=desc", undefined],
      ["GET", "/one/discussions/topic", undefined],
      ["GET", "/one/discussions/topic/comments?page=2&pageSize=20&order=asc", undefined],
      ["POST", "/one/discussions", { title: "Topic", description: "Text" }],
      ["POST", "/one/discussions/topic/comments", { body: "Me too" }],
    ]);
  },
);
