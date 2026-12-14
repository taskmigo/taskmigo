import { afterEach, expect, test, vi } from "vitest";
import { fetchHttp } from "./http";

afterEach(() => vi.unstubAllGlobals());

test.each(["GET", "POST", "PUT", "PATCH", "DELETE"] as const)(
  "%s only receives a cancellation signal for GET",
  async (method) => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(Response.json({}));
    const controller = new AbortController();

    vi.stubGlobal("fetch", fetcher);
    await fetchHttp("/api/bff/v0/example", controller.signal, { method });
    expect(fetcher).toHaveBeenCalledOnce();
    expect(fetcher.mock.calls[0]?.[1]?.signal).toBe(method === "GET" ? controller.signal : undefined);
  },
);

test.each(["GET", "POST", "PUT", "PATCH", "DELETE"] as const)(
  "a pre-aborted %s is never dispatched",
  (method) => {
    const fetcher = vi.fn<typeof fetch>();
    const controller = new AbortController();

    vi.stubGlobal("fetch", fetcher);
    controller.abort();
    expect(() => fetchHttp("/api/bff/v0/example", controller.signal, { method })).toThrow(DOMException);
    expect(fetcher).not.toHaveBeenCalled();
  },
);
