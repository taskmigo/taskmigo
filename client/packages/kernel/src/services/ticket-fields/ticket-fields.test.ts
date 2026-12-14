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
      signal: expect.any(AbortSignal),
    }),
  );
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
