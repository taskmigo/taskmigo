import { fieldDetailEnvelope, fieldListEnvelope, ticketFieldsContract } from "@taskmigo/protocol";
import { defineServiceHandlers } from "../../define-service-handlers";

const detailSchema = fieldDetailEnvelope.transform(({ data }) => data);

export const ticketFieldService = defineServiceHandlers(ticketFieldsContract, {
  list: (_input, { http, signal }) => http.get("/ticket-fields", { signal, schema: fieldListEnvelope }),
  get: ({ id }, { http, signal }) =>
    http.get(`/ticket-fields/${encodeURIComponent(id)}`, { signal, schema: detailSchema }),
  create: (input, { http, signal }) =>
    http.post("/ticket-fields", { signal, schema: detailSchema, body: input }),
  rename: ({ id, label }, { http, signal }) =>
    http.patch(`/ticket-fields/${encodeURIComponent(id)}`, { signal, schema: detailSchema, body: { label } }),
  archive: ({ id }, { http, signal }) =>
    http.patch(`/ticket-fields/${encodeURIComponent(id)}`, {
      signal,
      schema: detailSchema,
      body: { status: "ARCHIVED" },
    }),
});
