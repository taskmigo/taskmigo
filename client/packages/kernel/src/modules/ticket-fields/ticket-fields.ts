import {
  fieldDetailEnvelope,
  fieldListEnvelope,
  type HandlerInput,
  type ticketFieldsContract,
} from "@taskmigo/protocol";
import type { ContractHandler, HandlerContext } from "#/contract-handler.ts";
import { http } from "#/transport/http/index.ts";

type Contract = typeof ticketFieldsContract;

const detailSchema = fieldDetailEnvelope.transform(({ data }) => data);

/** Ticket Field Registry operations backed by the existing authorized BFF routes. */
export class TicketFields implements ContractHandler<Contract> {
  list(_input: HandlerInput<Contract["list"]>, { signal }: HandlerContext) {
    return http.get("/ticket-fields", { signal, schema: fieldListEnvelope });
  }

  get({ id }: HandlerInput<Contract["get"]>, { signal }: HandlerContext) {
    return http.get(`/ticket-fields/${encodeURIComponent(id)}`, { signal, schema: detailSchema });
  }

  create(input: HandlerInput<Contract["create"]>, { signal }: HandlerContext) {
    return http.post("/ticket-fields", { signal, schema: detailSchema, body: input });
  }

  updateLabels({ id, labels }: HandlerInput<Contract["updateLabels"]>, { signal }: HandlerContext) {
    return http.patch(`/ticket-fields/${encodeURIComponent(id)}`, { signal, schema: detailSchema, body: { labels } });
  }

  archive({ id }: HandlerInput<Contract["archive"]>, { signal }: HandlerContext) {
    return http.patch(`/ticket-fields/${encodeURIComponent(id)}`, {
      signal,
      schema: detailSchema,
      body: { status: "ARCHIVED" },
    });
  }
}
