import {
  roleListEnvelope,
  statementListEnvelope,
  type HandlerInput,
  type OffsetPage,
  type rolesContract,
  type statementsContract,
} from "@taskmigo/protocol";
import type { ContractHandler, HandlerContext } from "#/contract-handler.ts";
import { http } from "#/transport/http/index.ts";
import { pageQuery } from "#/modules/page-query.ts";
import { assignableFilter } from "#/modules/identity/identity-query.ts";

/** Existing authorized roles read operations. */
export class Roles implements ContractHandler<typeof rolesContract> {
  list(input: HandlerInput<(typeof rolesContract)["list"]>, { signal }: HandlerContext) {
    const query = new URLSearchParams(pageQuery(input));
    const filterBy = assignableFilter(input.search);
    if (filterBy) {
      query.set("filterBy", filterBy);
    }

    return http.get(`/roles?${query}`, { signal, schema: roleListEnvelope });
  }
}

/** Existing authorized statements read operations. */
export class Statements implements ContractHandler<typeof statementsContract> {
  list(input: OffsetPage, { signal }: HandlerContext) {
    return http.get(`/statements?${pageQuery(input)}`, { signal, schema: statementListEnvelope });
  }
}
