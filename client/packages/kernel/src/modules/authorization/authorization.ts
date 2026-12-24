import {
  playgroundOperationsEnvelope,
  playgroundRunEnvelope,
  roleListEnvelope,
  statementCreationEnvelope,
  statementListEnvelope,
  type HandlerInput,
  type OffsetPage,
  type rolesContract,
  type statementPlaygroundContract,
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

type PlaygroundContract = typeof statementPlaygroundContract;

/** Tests of draft Statements, and creation of a tested draft. */
export class StatementPlayground implements ContractHandler<PlaygroundContract> {
  operations(_input: HandlerInput<PlaygroundContract["operations"]>, { signal }: HandlerContext) {
    return http.get("/statement-playground/operations", { signal, schema: playgroundOperationsEnvelope });
  }

  run(input: HandlerInput<PlaygroundContract["run"]>, { signal }: HandlerContext) {
    return http.postQuery("/statement-playground/runs", { signal, schema: playgroundRunEnvelope, body: input });
  }

  createStatement(input: HandlerInput<PlaygroundContract["createStatement"]>, { signal }: HandlerContext) {
    return http.post("/statement-playground/statements", { signal, schema: statementCreationEnvelope, body: input });
  }
}
