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

test("analysis sends even incomplete expressions to the backend and preserves its diagnostics and completions", async () => {
  const expression = "object.sc";

  const analysis = {
    valid: false,
    fields: [
      {
        path: "score",
        reference: "object.score",
        valueType: "NUMBER",
        nullable: true,
        sortable: true,
        operators: ["==", ">="],
      },
    ],
    completions: [
      { label: "object.score", detail: "NUMBER", insertText: "object.score", start: 0, end: expression.length },
    ],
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
    expect(await request.json()).toEqual({ context: "tickets.list", source: expression, cursor: expression.length });

    return Response.json({ success: true, data: analysis, meta: {} });
  });

  vi.stubGlobal("fetch", fetcher);
  const sdk = open();

  await expect(
    sdk.language.analyze({ context: "tickets.list", source: expression, cursor: expression.length }),
  ).resolves.toMatchObject({
    ok: true,
    value: { data: analysis },
  });

  expect(fetcher).toHaveBeenCalledOnce();
});
