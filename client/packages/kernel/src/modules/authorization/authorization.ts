import {
  accessCreationEnvelope,
  accessMutationEnvelope,
  aclLogDetailEnvelope,
  aclLogListEnvelope,
  aclLogStatementsEnvelope,
  playgroundOperationsEnvelope,
  playgroundRunEnvelope,
  roleDetailEnvelope,
  roleListEnvelope,
  statementCreationEnvelope,
  statementListEnvelope,
  type aclLogsContract,
  type HandlerInput,
  type rolesContract,
  type statementPlaygroundContract,
  type statementsContract,
} from "@taskmigo/protocol";
import type { ContractHandler, HandlerContext } from "#/contract-handler.ts";
import { http } from "#/transport/http/index.ts";
import { listQuery } from "#/modules/page-query.ts";
import { assignableFilter, statementFilter } from "#/modules/identity/identity-query.ts";
import { aclLogFilter, aclLogStatementFilter } from "./acl-log-query.ts";

type RoleContract = typeof rolesContract;

/** Role operations: search, details, creation, update and deletion. */
export class Roles implements ContractHandler<RoleContract> {
  list({ search, ...page }: HandlerInput<RoleContract["list"]>, { signal }: HandlerContext) {
    const query = listQuery({ ...page, filterBy: assignableFilter(search) });

    return http.get(`/roles?${query}`, { signal, schema: roleListEnvelope });
  }

  get({ id }: HandlerInput<RoleContract["get"]>, { signal }: HandlerContext) {
    return http.get(`/roles/${encodeURIComponent(id)}`, { signal, schema: roleDetailEnvelope });
  }

  create(input: HandlerInput<RoleContract["create"]>, { signal }: HandlerContext) {
    return http.post("/roles", { signal, schema: accessCreationEnvelope, body: input });
  }

  update({ id, ...changes }: HandlerInput<RoleContract["update"]>, { signal }: HandlerContext) {
    return http.patch(`/roles/${encodeURIComponent(id)}`, { signal, schema: accessMutationEnvelope, body: changes });
  }

  delete({ id }: HandlerInput<RoleContract["delete"]>, { signal }: HandlerContext) {
    return http.delete(`/roles/${encodeURIComponent(id)}`, { signal, schema: accessMutationEnvelope });
  }
}

/** Existing authorized statements read operations. */
export class Statements implements ContractHandler<typeof statementsContract> {
  list({ search, ...page }: HandlerInput<(typeof statementsContract)["list"]>, { signal }: HandlerContext) {
    const query = listQuery({ ...page, filterBy: statementFilter(search) });

    return http.get(`/statements?${query}`, { signal, schema: statementListEnvelope });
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
