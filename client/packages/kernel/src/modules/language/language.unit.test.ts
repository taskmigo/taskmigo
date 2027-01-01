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
  "analysis sends even incomplete expressions to the backend and preserves its authoritative revision and diagnostics",
  { tags: [Features.Access, Features.Search] },
  async () => {
    const expression = "object.sc";

    const analysis = {
      valid: false,
      schemaRevision: "a".repeat(64),
      diagnostics: [
        {
          category: "BindingError",
          message: "Unknown field",
          span: { startLine: 1, startColumn: 0, endLine: 1, endColumn: 9 },
        },
      ],
    };

    const fetcher = vi.fn<typeof fetch>().mockImplementation(async (request) => {
      if (!(request instanceof Request)) {
        throw new TypeError("Expected a native Request");
      }

      expect(new URL(request.url).pathname).toBe("/api/bff/v0/language/analyze");
      expect(request.method).toBe("POST");
      expect(await request.json()).toEqual({ context: "tickets.list", source: expression });

      return Response.json({ success: true, data: analysis, meta: {} });
    });

    vi.stubGlobal("fetch", fetcher);
    const sdk = open();

    await expect(sdk.language.analyze({ context: "tickets.list", source: expression })).resolves.toMatchObject({
      ok: true,
      value: { data: analysis },
    });

    expect(fetcher).toHaveBeenCalledOnce();
  },
);

test(
  "schema retrieval is an authorized list read with no draft compilation request",
  { tags: [Features.Access, Features.Search] },
  async () => {
    const schema = { revision: "b".repeat(64), fields: [] };

    const fetcher = vi.fn<typeof fetch>().mockImplementation(async (request) => {
      if (!(request instanceof Request)) {
        throw new TypeError("Expected a native Request");
      }

      expect(request.method).toBe("GET");
      expect(new URL(request.url).pathname).toBe("/api/bff/v0/language/schema");
      expect(new URL(request.url).searchParams.get("context")).toBe("tickets.list");
      expect(request.bodyUsed).toBe(false);

      return Response.json({ success: true, data: schema, meta: {} });
    });

    vi.stubGlobal("fetch", fetcher);
    const sdk = open();

    await expect(sdk.language.schema({ context: "tickets.list" })).resolves.toMatchObject({
      ok: true,
      value: { data: schema },
    });

    expect(fetcher).toHaveBeenCalledOnce();
  },
);
