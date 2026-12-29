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
  list({ organizationId }: HandlerInput<Contract["list"]>, { signal }: HandlerContext) {
    return http.get("/ticket-fields", { signal, organizationId, schema: fieldListEnvelope });
  }

  get({ organizationId, id }: HandlerInput<Contract["get"]>, { signal }: HandlerContext) {
    return http.get(`/ticket-fields/${encodeURIComponent(id)}`, { signal, organizationId, schema: detailSchema });
  }

  create({ organizationId, ...input }: HandlerInput<Contract["create"]>, { signal }: HandlerContext) {
    return http.post("/ticket-fields", { signal, organizationId, schema: detailSchema, body: input });
  }

  updateLabels({ organizationId, id, labels }: HandlerInput<Contract["updateLabels"]>, { signal }: HandlerContext) {
    return http.patch(`/ticket-fields/${encodeURIComponent(id)}`, {
      signal,
      organizationId,
      schema: detailSchema,
      body: { labels },
    });
  }

  archive({ organizationId, id }: HandlerInput<Contract["archive"]>, { signal }: HandlerContext) {
    return http.patch(`/ticket-fields/${encodeURIComponent(id)}`, {
      signal,
      organizationId,
      schema: detailSchema,
      body: { status: "ARCHIVED" },
    });
  }
}
