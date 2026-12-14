import { fieldDetailEnvelope, fieldListEnvelope, ticketFieldsContract } from "@taskmigo/protocol";
import { defineServiceHandlers } from "../../define-service-handlers";
import { fetchHttp } from "../../transport/http";

async function request<T>(
  path: string,
  signal: AbortSignal,
  parse: (value: unknown) => T,
  method = "GET",
  body?: string,
): Promise<{ ok: true; value: T } | { ok: false; status: number }> {
  const headers = new Headers({ Accept: "application/json" });
  if (body !== undefined) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetchHttp("/api/bff/v0/ticket-fields" + path, signal, {
    method,
    headers,
    ...(body === undefined ? {} : { body }),
    cache: "no-store",
  });

  if (!response.ok) {
    // Complete the HTTP response without exposing its potentially sensitive error body.
    await response.text();

    return { ok: false, status: response.status };
  }

  return { ok: true, value: parse(await response.json()) };
}

function parseDetail(value: unknown) {
  return fieldDetailEnvelope.parse(value).data;
}

export const ticketFieldService = defineServiceHandlers(ticketFieldsContract, {
  list: (_input, { signal }) => request("", signal, (value) => fieldListEnvelope.parse(value)),
  get: ({ id }, { signal }) => request("/" + encodeURIComponent(id), signal, parseDetail),
  create: (input, { signal }) => request("", signal, parseDetail, "POST", JSON.stringify(input)),
  rename: ({ id, label }, { signal }) =>
    request("/" + encodeURIComponent(id), signal, parseDetail, "PATCH", JSON.stringify({ label })),
  archive: ({ id }, { signal }) =>
    request("/" + encodeURIComponent(id), signal, parseDetail, "PATCH", JSON.stringify({ status: "ARCHIVED" })),
});
