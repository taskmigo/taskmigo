import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { HttpClient } from "#/transport/http/http-client.ts";
import { Features } from "../../../../../test/tags";

beforeEach(() => vi.stubGlobal("location", new URL("https://taskmigo.test")));
afterEach(() => vi.unstubAllGlobals());

const schema = { parse: (value: unknown) => value };
const methods = ["get", "postQuery", "post", "put", "patch", "delete"] as const;

test.each(methods)(
  "%s forwards cancellation only for read-only requests",
  { tags: [Features.Access, Features.Platform] },
  async (method) => {
    const response = Promise.withResolvers<Response>();

    const fetcher = vi.fn<typeof fetch>((input) => {
      if (!(input instanceof Request)) {
        throw new TypeError("Expected a native Request");
      }
      const request = input;

      request.signal.addEventListener("abort", () => response.reject(new DOMException("Aborted", "AbortError")), {
        once: true,
      });

      return response.promise;
    });

    vi.stubGlobal("fetch", fetcher);
    const controller = new AbortController();
    const client = new HttpClient();
    const pending = client[method]("/example", { signal: controller.signal, schema });

    const readOnly = method === "get" || method === "postQuery";

    const settled = readOnly
      ? expect(pending).rejects.toMatchObject({ name: "AbortError" })
      : expect(pending).resolves.toEqual({ ok: true, value: {} });

    await expect.poll(() => fetcher.mock.calls.length).toBe(1);

    const request = fetcher.mock.calls[0]?.[0];

    if (!(request instanceof Request)) {
      throw new TypeError("Expected a native Request");
    }
    controller.abort();

    expect(request.signal.aborted).toBe(readOnly);
    response.resolve(Response.json({}));
    await settled;
    expect(fetcher).toHaveBeenCalledOnce();
  },
);

test.each(methods)(
  "pre-aborted %s never dispatches",
  { tags: [Features.Access, Features.Platform] },
  async (method) => {
    const fetcher = vi.fn<typeof fetch>();
    const controller = new AbortController();
    const client = new HttpClient();

    vi.stubGlobal("fetch", fetcher);
    controller.abort();

    await expect(client[method]("/example", { signal: controller.signal, schema })).rejects.toMatchObject({
      name: "AbortError",
    });

    expect(fetcher).not.toHaveBeenCalled();
  },
);

test.each(methods)(
  "%s preserves HTTP errors without retry",
  { tags: [Features.Access, Features.Platform] },
  async (method) => {
    const response = Response.json({ detail: "private" }, { status: 503 });
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(response);
    const client = new HttpClient();

    vi.stubGlobal("fetch", fetcher);

    await expect(client[method]("/example", { signal: new AbortController().signal, schema })).resolves.toEqual({
      ok: false,
      status: 503,
    });

    expect(fetcher).toHaveBeenCalledOnce();
    expect(response.bodyUsed).toBe(true);
  },
);

test(
  "rejects an invalid successful response using the supplied schema",
  { tags: [Features.Access, Features.Platform] },
  async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(Response.json({}));
    const client = new HttpClient();

    vi.stubGlobal("fetch", fetcher);

    const invalid = {
      parse() {
        throw new TypeError("Invalid response");
      },
    };

    await expect(client.get("/example", { signal: new AbortController().signal, schema: invalid })).rejects.toThrow(
      "Invalid response",
    );

    expect(fetcher).toHaveBeenCalledOnce();
  },
);

test(
  "a failure keeps the Request ID, which leads an administrator to the reason",
  { tags: [Features.Access, Features.Platform], meta: { requirement: ["AUTHORIZATION-FR-0014"] } },
  async () => {
    const requestId = "0198b1c2-0000-7000-8000-000000000001";
    const response = Response.json({ detail: "private" }, { status: 403, headers: { "X-Request-Id": requestId } });

    vi.stubGlobal("fetch", vi.fn<typeof fetch>().mockResolvedValue(response));

    await expect(new HttpClient().get("/example", { signal: new AbortController().signal, schema })).resolves.toEqual({
      ok: false,
      status: 403,
      requestId,
    });
  },
);
