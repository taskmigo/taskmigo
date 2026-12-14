import { createClient } from "@taskmigo/sdk";
import { afterEach, expect, test, vi } from "vitest";
import { connectKernel } from "../../index";

const cleanups: (() => void)[] = [];

afterEach(() => {
  for (const cleanup of cleanups.splice(0)) {
    cleanup();
  }
  vi.unstubAllGlobals();
});

const field = {
  id: "field-one",
  key: "hours",
  label: "Hours",
  dataType: "NUMBER",
  status: "ACTIVE",
  operators: ["EQ"],
  sortable: true,
  nullable: true,
};

function open() {
  const kernel = connectKernel();

  const client = createClient(kernel.port);

  cleanups.push(client.close, kernel.close);

  return client.sdk;
}

function envelope(data: unknown) {
  return Response.json({ success: true, data, meta: {} });
}

test("registry operations cross the native channel and use only the existing BFF routes", async () => {
  const fetcher = vi.fn<typeof fetch>();
  fetcher.mockResolvedValueOnce(envelope([field]));
  fetcher.mockResolvedValueOnce(envelope(field));
  fetcher.mockResolvedValueOnce(envelope(field));
  fetcher.mockResolvedValueOnce(envelope({ ...field, label: "Estimated hours" }));
  vi.stubGlobal("fetch", fetcher);
  const sdk = open();

  await expect(sdk.ticketFields.list()).resolves.toEqual({
    ok: true,
    value: {
      success: true,
      data: [{ id: field.id, key: field.key, label: field.label, dataType: "NUMBER", status: "ACTIVE" }],
      meta: {},
    },
  });

  await expect(sdk.ticketFields.get({ id: field.id })).resolves.toEqual({ ok: true, value: field });

  await expect(sdk.ticketFields.create({ key: field.key, label: field.label, dataType: "NUMBER" })).resolves.toEqual({
    ok: true,
    value: field,
  });

  await expect(sdk.ticketFields.rename({ id: field.id, label: "Estimated hours" })).resolves.toEqual({
    ok: true,
    value: { ...field, label: "Estimated hours" },
  });

  expect(fetcher).toHaveBeenNthCalledWith(
    1,
    "/api/bff/v0/ticket-fields",
    expect.objectContaining({ method: "GET", cache: "no-store", signal: expect.any(AbortSignal) }),
  );

  expect(fetcher).toHaveBeenNthCalledWith(
    2,
    "/api/bff/v0/ticket-fields/field-one",
    expect.objectContaining({ method: "GET" }),
  );

  expect(fetcher).toHaveBeenNthCalledWith(
    3,
    "/api/bff/v0/ticket-fields",
    expect.objectContaining({
      method: "POST",
      body: JSON.stringify({ key: "hours", label: "Hours", dataType: "NUMBER" }),
    }),
  );

  expect(fetcher).toHaveBeenNthCalledWith(
    4,
    "/api/bff/v0/ticket-fields/field-one",
    expect.objectContaining({ method: "PATCH", body: JSON.stringify({ label: "Estimated hours" }) }),
  );
  expect(fetcher.mock.calls[2]?.[1]?.signal).toBeUndefined();
  expect(fetcher.mock.calls[3]?.[1]?.signal).toBeUndefined();
});

test("archive sends only the terminal status through the native channel", async () => {
  const archived = { ...field, status: "ARCHIVED" };
  const fetcher = vi.fn<typeof fetch>().mockResolvedValue(envelope(archived));

  vi.stubGlobal("fetch", fetcher);
  const sdk = open();

  await expect(sdk.ticketFields.archive({ id: field.id })).resolves.toEqual({ ok: true, value: archived });

  expect(fetcher).toHaveBeenCalledExactlyOnceWith(
    "/api/bff/v0/ticket-fields/field-one",
    expect.objectContaining({
      method: "PATCH",
      body: JSON.stringify({ status: "ARCHIVED" }),
      cache: "no-store",
    }),
  );
  expect(fetcher.mock.calls[0]?.[1]?.signal).toBeUndefined();
});

test.each([403, 404, 409])("archive preserves HTTP %s without exposing error details", async (status) => {
  const fetcher = vi.fn<typeof fetch>().mockResolvedValue(Response.json({ detail: "private detail" }, { status }));

  vi.stubGlobal("fetch", fetcher);
  const sdk = open();

  await expect(sdk.ticketFields.archive({ id: field.id })).resolves.toEqual({ ok: false, status });
});

test.each([400, 401, 403, 404, 409, 422, 500])(
  "HTTP %s survives the typed boundary without the response body",
  async (status) => {
    const response = Response.json({ detail: "private error detail" }, { status });
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(response);

    vi.stubGlobal("fetch", fetcher);
    const sdk = open();

    await expect(sdk.ticketFields.get({ id: field.id })).resolves.toEqual({ ok: false, status });
    expect(response.bodyUsed).toBe(true);
  },
);

test("invalid path segments never reach the BFF", async () => {
  const fetcher = vi.fn<typeof fetch>();
  vi.stubGlobal("fetch", fetcher);
  const sdk = open();

  await expect(sdk.ticketFields.get({ id: ".." })).rejects.toMatchObject({ code: "INVALID_REQUEST" });
  expect(fetcher).not.toHaveBeenCalled();
});

test("cancellation reaches the actual BFF request signal", async () => {
  let requestSignal: AbortSignal | undefined;

  const fetcher = vi.fn<typeof fetch>((_path, options) => {
    requestSignal = options?.signal ?? undefined;

    return new Promise<Response>((_resolve, reject) => {
      requestSignal?.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")), { once: true });
    });
  });

  vi.stubGlobal("fetch", fetcher);
  const sdk = open();
  const controller = new AbortController();
  const pending = sdk.ticketFields.list({ signal: controller.signal });
  const rejection = expect(pending).rejects.toMatchObject({ name: "AbortError" });

  await expect.poll(() => requestSignal).toBeDefined();
  controller.abort();
  await rejection;
  await expect.poll(() => requestSignal?.aborted).toBe(true);
});

test.each(["cancel", "shutdown"] as const)("only GET HTTP requests abort on %s", async (action) => {
  const read = Promise.withResolvers<Response>();
  const write = Promise.withResolvers<Response>();
  const response = envelope(field);

  const fetcher = vi.fn<typeof fetch>((_path, options) => {
    if (options?.method === "GET") {
      options.signal?.addEventListener("abort", () => read.reject(new DOMException("Aborted", "AbortError")), {
        once: true,
      });

      return read.promise;
    }

    return write.promise;
  });

  vi.stubGlobal("fetch", fetcher);
  const kernel = connectKernel();
  const client = createClient(kernel.port);
  const controller = new AbortController();

  cleanups.push(client.close, kernel.close);

  const options = { signal: controller.signal };
  const query = client.sdk.ticketFields.get({ id: field.id }, options);
  const mutation = client.sdk.ticketFields.create({ key: field.key, label: field.label, dataType: "NUMBER" }, options);
  const expectedError = action === "cancel" ? { name: "AbortError" } : { code: "CLOSED" };

  const rejected = Promise.all([
    expect(query).rejects.toMatchObject(expectedError),
    expect(mutation).rejects.toMatchObject(expectedError),
  ]);

  await expect.poll(() => fetcher.mock.calls.length).toBe(2);

  const getOptions = fetcher.mock.calls.find(([, request]) => request?.method === "GET")?.[1];
  const postOptions = fetcher.mock.calls.find(([, request]) => request?.method === "POST")?.[1];

  expect(getOptions?.signal).toBeInstanceOf(AbortSignal);
  expect(postOptions?.signal).toBeUndefined();

  let shutdown: Promise<void> | undefined;
  let drained = false;

  try {
    if (action === "cancel") {
      controller.abort();
    } else {
      client.close();

      shutdown = kernel.shutdown().then(() => {
        drained = true;
      });
    }

    await rejected;
    await expect.poll(() => getOptions?.signal?.aborted).toBe(true);
    expect(response.bodyUsed).toBe(false);
    expect(drained).toBe(false);
  } finally {
    write.resolve(response);
  }
  await expect.poll(() => response.bodyUsed).toBe(true);
  await shutdown;
  expect(fetcher).toHaveBeenCalledTimes(2);
  if (action === "shutdown") {
    expect(drained).toBe(true);
  }
});
