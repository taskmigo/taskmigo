import { createClient } from "@taskmigo/sdk";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { attachKernel, connectKernel } from "#/index.ts";
import { Features } from "../../../../../test/tags";

const cleanups: (() => void)[] = [];

beforeEach(() => vi.stubGlobal("location", new URL("https://taskmigo.test")));

afterEach(() => {
  for (const cleanup of cleanups.splice(0)) {
    cleanup();
  }
  vi.unstubAllGlobals();
});

const field = {
  id: "field-one",
  key: "hours",
  labels: { en: "Hours", vi: "Số giờ" },
  dataType: "NUMBER",
  status: "ACTIVE",
  operators: ["EQ"],
  sortable: true,
  nullable: true,
  publishedOptions: [],
};

function open() {
  const kernel = connectKernel();

  const client = createClient(kernel.port);

  cleanups.push(client.close, kernel.close);

  return client.sdk;
}

function asRequest(input: RequestInfo | URL): Request {
  if (!(input instanceof Request)) {
    throw new TypeError("Expected a native Request");
  }

  return input;
}

function envelope(data: unknown) {
  return Response.json({ success: true, data, meta: {} });
}

test(
  "registry operations cross the native channel and use only the existing BFF routes",
  { tags: [Features.TicketFields] },
  async () => {
    const bodies: unknown[] = [];

    const responses = [
      envelope([field]),
      envelope(field),
      envelope(field),
      envelope({ ...field, labels: { en: "Hours" } }),
    ];

    const fetcher = vi.fn<typeof fetch>(async (input) => {
      const request = asRequest(input);
      if (request.body) {
        bodies.push(await request.json());
      }
      const response = responses.shift();
      if (!response) {
        throw new Error("Unexpected BFF request");
      }

      return response;
    });

    vi.stubGlobal("fetch", fetcher);
    const sdk = open();

    await expect(sdk.ticketFields.list({})).resolves.toEqual({
      ok: true,
      value: {
        success: true,
        data: [
          {
            id: field.id,
            key: field.key,
            labels: field.labels,
            dataType: "NUMBER",
            status: "ACTIVE",
            publishedOptions: [],
          },
        ],
        meta: {},
      },
    });

    await expect(sdk.ticketFields.get({ id: field.id })).resolves.toEqual({ ok: true, value: field });

    await expect(
      sdk.ticketFields.create({ key: field.key, labels: field.labels, dataType: "NUMBER" }),
    ).resolves.toEqual({
      ok: true,
      value: field,
    });

    // The PATCH contract uses null to remove one translation and keeps omitted languages.
    // oxlint-disable-next-line unicorn/no-null
    await expect(sdk.ticketFields.updateLabels({ id: field.id, labels: { vi: null } })).resolves.toEqual({
      ok: true,
      value: { ...field, labels: { en: "Hours" } },
    });

    const requests = fetcher.mock.calls.map(([request]) => asRequest(request));

    expect(requests.map((request) => [request.method, new URL(request.url).pathname])).toEqual([
      ["GET", "/api/bff/v0/ticket-fields"],
      ["GET", "/api/bff/v0/ticket-fields/field-one"],
      ["POST", "/api/bff/v0/ticket-fields"],
      ["PATCH", "/api/bff/v0/ticket-fields/field-one"],
    ]);

    expect(requests.every((request) => request.cache === "no-store")).toBe(true);
    expect(requests.every((request) => request.headers.get("accept") === "application/json")).toBe(true);
    expect(requests[2]?.headers.get("content-type")).toBe("application/json");

    expect(bodies).toEqual([
      { key: "hours", labels: field.labels, dataType: "NUMBER" },
      // oxlint-disable-next-line unicorn/no-null
      { labels: { vi: null } },
    ]);
  },
);

test(
  "archive sends only the terminal status through the native channel",
  { tags: [Features.TicketFields] },
  async () => {
    const archived = { ...field, status: "ARCHIVED" };
    let body: unknown;

    const fetcher = vi.fn<typeof fetch>(async (input) => {
      body = await asRequest(input).json();

      return envelope(archived);
    });

    vi.stubGlobal("fetch", fetcher);
    const sdk = open();

    await expect(sdk.ticketFields.archive({ id: field.id })).resolves.toEqual({ ok: true, value: archived });

    expect(fetcher).toHaveBeenCalledOnce();
    const request = fetcher.mock.calls[0]?.[0];

    expect(request).toBeInstanceOf(Request);
    if (!(request instanceof Request)) {
      throw new TypeError("Expected a native Request");
    }
    expect(new URL(request.url).pathname).toBe("/api/bff/v0/ticket-fields/field-one");
    expect(request.method).toBe("PATCH");
    expect(request.cache).toBe("no-store");
    expect(body).toEqual({ status: "ARCHIVED" });
  },
);

test.each([403, 404, 409])(
  "archive preserves HTTP %s without exposing error details",
  { tags: [Features.TicketFields] },
  async (status) => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(Response.json({ detail: "private detail" }, { status }));

    vi.stubGlobal("fetch", fetcher);
    const sdk = open();

    await expect(sdk.ticketFields.archive({ id: field.id })).resolves.toEqual({ ok: false, status });
  },
);

test.each([400, 401, 403, 404, 409, 422, 500])(
  "HTTP %s survives the typed boundary without the response body",
  { tags: [Features.TicketFields] },
  async (status) => {
    const response = Response.json({ detail: "private error detail" }, { status });
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(response);

    vi.stubGlobal("fetch", fetcher);
    const sdk = open();

    await expect(sdk.ticketFields.get({ id: field.id })).resolves.toEqual({ ok: false, status });
    expect(response.bodyUsed).toBe(true);
  },
);

test("invalid path segments never reach the BFF", { tags: [Features.TicketFields] }, async () => {
  const fetcher = vi.fn<typeof fetch>();
  vi.stubGlobal("fetch", fetcher);
  const sdk = open();

  await expect(sdk.ticketFields.get({ id: ".." })).rejects.toMatchObject({ code: "INVALID_REQUEST" });
  expect(fetcher).not.toHaveBeenCalled();
});

test("cancellation reaches the actual BFF request signal", { tags: [Features.TicketFields] }, async () => {
  let requestSignal: AbortSignal | undefined;

  const fetcher = vi.fn<typeof fetch>((request) => {
    requestSignal = asRequest(request).signal;

    return new Promise<Response>((_resolve, reject) => {
      requestSignal?.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")), { once: true });
    });
  });

  vi.stubGlobal("fetch", fetcher);
  const sdk = open();
  const controller = new AbortController();
  const pending = sdk.ticketFields.list({}, { signal: controller.signal });
  const rejection = expect(pending).rejects.toMatchObject({ name: "AbortError" });

  await expect.poll(() => requestSignal).toBeDefined();
  controller.abort();
  await rejection;
  await expect.poll(() => requestSignal?.aborted).toBe(true);
});

test.each(["cancel", "disconnect"] as const)(
  "only GET HTTP requests abort on %s",
  { tags: [Features.TicketFields] },
  async (action) => {
    const read = Promise.withResolvers<Response>();
    const write = Promise.withResolvers<Response>();
    const response = envelope(field);

    const fetcher = vi.fn<typeof fetch>((input) => {
      const request = asRequest(input);

      if (request.method === "GET") {
        request.signal.addEventListener("abort", () => read.reject(new DOMException("Aborted", "AbortError")), {
          once: true,
        });

        return read.promise;
      }

      return write.promise;
    });

    vi.stubGlobal("fetch", fetcher);
    const { port1, port2 } = new MessageChannel();
    const kernel = attachKernel(port2);
    const client = createClient(port1);
    const controller = new AbortController();

    cleanups.push(client.close, kernel.close);

    const options = { signal: controller.signal };
    const query = client.sdk.ticketFields.get({ id: field.id }, options);

    const mutation = client.sdk.ticketFields.create(
      { key: field.key, labels: field.labels, dataType: "NUMBER" },
      options,
    );

    const expectedError = action === "cancel" ? { name: "AbortError" } : { code: "CLOSED" };

    const rejected = Promise.all([
      expect(query).rejects.toMatchObject(expectedError),
      expect(mutation).rejects.toMatchObject(expectedError),
    ]);

    await expect.poll(() => fetcher.mock.calls.length).toBe(2);

    const requests = fetcher.mock.calls.map(([request]) => asRequest(request));
    const getRequest = requests.find((request) => request.method === "GET");
    const postRequest = requests.find((request) => request.method === "POST");

    expect(getRequest?.signal.aborted).toBe(false);
    expect(postRequest?.signal.aborted).toBe(false);

    try {
      if (action === "cancel") {
        controller.abort();
      } else {
        client.close();

        // A new connection can operate while the old mutation remains in flight.
        const next = open();

        await expect(next.runtime.ping()).resolves.toBe("ready");
      }

      await rejected;
      await expect.poll(() => getRequest?.signal.aborted).toBe(true);
      expect(postRequest?.signal.aborted).toBe(false);
      expect(response.bodyUsed).toBe(false);
    } finally {
      write.resolve(response);
    }

    await expect.poll(() => response.bodyUsed).toBe(true);
    await kernel.shutdown();
    expect(fetcher).toHaveBeenCalledTimes(2);
  },
);

test("draining mutations retain capacity without blocking readiness", { tags: [Features.TicketFields] }, async () => {
  const pendingResponse = Promise.withResolvers<void>();

  const fetcher = vi.fn<typeof fetch>(async () => {
    await pendingResponse.promise;

    return envelope(field);
  });

  vi.stubGlobal("fetch", fetcher);
  const firstPorts = new MessageChannel();
  const first = attachKernel(firstPorts.port2);
  const firstClient = createClient(firstPorts.port1, { timeoutMs: 30_000 });
  const nextPorts = new MessageChannel();
  const next = attachKernel(nextPorts.port2);
  const nextClient = createClient(nextPorts.port1);

  cleanups.push(firstClient.close, first.close, nextClient.close, next.close);

  const pending = Array.from({ length: 64 }, () =>
    firstClient.sdk.ticketFields.create({ key: field.key, labels: field.labels, dataType: "NUMBER" }),
  );

  const rejected = Promise.allSettled(pending);

  try {
    await expect.poll(() => fetcher.mock.calls.length).toBe(64);
    firstClient.close();

    await expect(nextClient.sdk.runtime.ping()).resolves.toBe("ready");
    await expect(nextClient.sdk.ticketFields.get({ id: field.id })).rejects.toMatchObject({ code: "RESOURCE_LIMIT" });
    expect(fetcher).toHaveBeenCalledTimes(64);
    expect(fetcher.mock.calls.every(([request]) => !asRequest(request).signal.aborted)).toBe(true);
  } finally {
    pendingResponse.resolve();
    await rejected;
    await first.shutdown();
  }

  await expect(nextClient.sdk.ticketFields.get({ id: field.id })).resolves.toEqual({ ok: true, value: field });
  expect(fetcher).toHaveBeenCalledTimes(65);
});
