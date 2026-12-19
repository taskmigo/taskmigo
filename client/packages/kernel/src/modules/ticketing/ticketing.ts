import {
  ticketCreationEnvelope,
  ticketDetailEnvelope,
  ticketEnvelope,
  ticketHistoryEnvelope,
  ticketListEnvelope,
  ticketTypeEnvelope,
  ticketTypeListEnvelope,
  templateHistoryEnvelope,
  templateVersionEnvelope,
  type HandlerInput,
  type ticketsContract,
  type ticketTypesContract,
} from "@taskmigo/protocol";
import type { ContractHandler, HandlerContext } from "#/contract-handler.ts";
import { pageQuery } from "#/modules/page-query.ts";
import { http } from "#/transport/http/index.ts";

type TicketContract = typeof ticketsContract;
type TypeContract = typeof ticketTypesContract;

/** Existing Ticket operations, including historical Template reads. */
export class Tickets implements ContractHandler<TicketContract> {
  list(input: HandlerInput<TicketContract["list"]>, { signal }: HandlerContext) {
    const query = new URLSearchParams(pageQuery(input));
    if (input.sortBy) {
      query.set("sortBy", input.sortBy);
    }
    for (const rule of input.sorts ?? []) {
      query.append("sortBy", (rule.direction === "desc" ? "-" : "") + rule.field);
    }
    if (input.ticketTypeId) {
      query.set("ticketTypeId", input.ticketTypeId);
    }

    const filters = [
      input.search ? `contains(object.title, ${JSON.stringify(input.search)})` : "",
      input.status ? `object.status == ${JSON.stringify(input.status)}` : "",
    ].filter(Boolean);

    if (input.expression?.trim()) {
      query.set("filterBy", input.expression);
      if (filters.length > 0) {
        query.set("quickFilterBy", filters.join(" && "));
      }
    } else if (filters.length > 0) {
      query.set("filterBy", filters.join(" && "));
    }

    return http.get(`/tickets?${query}`, { signal, schema: ticketListEnvelope });
  }

  get({ id }: HandlerInput<TicketContract["get"]>, { signal }: HandlerContext) {
    return http.get(`/tickets/${encodeURIComponent(id)}`, { signal, schema: ticketDetailEnvelope });
  }

  history({ id, ...page }: HandlerInput<TicketContract["history"]>, { signal }: HandlerContext) {
    return http.get(`/tickets/${encodeURIComponent(id)}/history?${pageQuery(page)}`, {
      signal,
      schema: ticketHistoryEnvelope,
    });
  }

  create(input: HandlerInput<TicketContract["create"]>, { signal }: HandlerContext) {
    return http.post("/tickets", { signal, schema: ticketCreationEnvelope, body: input });
  }

  update({ id, patch }: HandlerInput<TicketContract["update"]>, { signal }: HandlerContext) {
    return http.patch(`/tickets/${encodeURIComponent(id)}`, { signal, schema: ticketEnvelope, body: patch });
  }
}

/** Existing Type settings and appearance operations. */
export class TicketTypes implements ContractHandler<TypeContract> {
  list(_input: HandlerInput<TypeContract["list"]>, { signal }: HandlerContext) {
    return http.get("/ticket-types", { signal, schema: ticketTypeListEnvelope });
  }

  listTemplates({ id }: HandlerInput<TypeContract["listTemplates"]>, { signal }: HandlerContext) {
    return http.get(`/ticket-types/${encodeURIComponent(id)}/templates`, { signal, schema: templateHistoryEnvelope });
  }

  getTemplate({ id, templateVersionId }: HandlerInput<TypeContract["getTemplate"]>, { signal }: HandlerContext) {
    return http.get(`/ticket-types/${encodeURIComponent(id)}/templates/${encodeURIComponent(templateVersionId)}`, {
      signal,
      schema: templateVersionEnvelope,
    });
  }

  createTemplate({ id, ...body }: HandlerInput<TypeContract["createTemplate"]>, { signal }: HandlerContext) {
    return http.post(`/ticket-types/${encodeURIComponent(id)}/templates`, {
      signal,
      schema: templateVersionEnvelope,
      body,
    });
  }

  get({ id }: HandlerInput<TypeContract["get"]>, { signal }: HandlerContext) {
    return http.get(`/ticket-types/${encodeURIComponent(id)}`, { signal, schema: ticketTypeEnvelope });
  }

  create(input: HandlerInput<TypeContract["create"]>, { signal }: HandlerContext) {
    return http.post("/ticket-types", { signal, schema: ticketTypeEnvelope, body: input });
  }

  update({ id, patch }: HandlerInput<TypeContract["update"]>, { signal }: HandlerContext) {
    return http.patch(`/ticket-types/${encodeURIComponent(id)}`, { signal, schema: ticketTypeEnvelope, body: patch });
  }
}
