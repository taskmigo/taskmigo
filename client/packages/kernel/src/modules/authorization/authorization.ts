import {
  aclLogDetailEnvelope,
  aclLogListEnvelope,
  aclLogStatementsEnvelope,
  playgroundOperationsEnvelope,
  playgroundRunEnvelope,
  roleListEnvelope,
  statementCreationEnvelope,
  statementListEnvelope,
  type aclLogsContract,
  type HandlerInput,
  type OffsetPage,
  type rolesContract,
  type statementPlaygroundContract,
  type statementsContract,
} from "@taskmigo/protocol";
import type { ContractHandler, HandlerContext } from "#/contract-handler.ts";
import { http } from "#/transport/http/index.ts";
import { listQuery, pageQuery } from "#/modules/page-query.ts";
import { assignableFilter } from "#/modules/identity/identity-query.ts";
import { aclLogFilter, aclLogStatementFilter } from "./acl-log-query.ts";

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

type AclLogContract = typeof aclLogsContract;

/** Why requests were allowed or refused. */
export class AclLogs implements ContractHandler<AclLogContract> {
  list(input: HandlerInput<AclLogContract["list"]>, { signal }: HandlerContext) {
    const query = listQuery({ ...input, filterBy: aclLogFilter(input) });

    return http.get(`/acl-logs?${query}`, { signal, schema: aclLogListEnvelope });
  }

  get({ id }: HandlerInput<AclLogContract["get"]>, { signal }: HandlerContext) {
    return http.get(`/acl-logs/${encodeURIComponent(id)}`, { signal, schema: aclLogDetailEnvelope });
  }

  statements({ id, tookPart, ...input }: HandlerInput<AclLogContract["statements"]>, { signal }: HandlerContext) {
    const query = listQuery({ ...input, filterBy: aclLogStatementFilter(input.basic) });
    query.set("tookPart", String(tookPart));

    return http.get(`/acl-logs/${encodeURIComponent(id)}/statements?${query}`, {
      signal,
      schema: aclLogStatementsEnvelope,
    });
  }
}
