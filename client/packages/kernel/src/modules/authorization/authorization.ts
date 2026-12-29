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
import { inAccessScope, listQuery } from "#/modules/page-query.ts";
import { assignableFilter, statementFilter } from "#/modules/identity/identity-query.ts";
import { aclLogFilter, aclLogStatementFilter } from "./acl-log-query.ts";

type RoleContract = typeof rolesContract;

/** Role operations: search, details, creation, update and deletion. */
export class Roles implements ContractHandler<RoleContract> {
  list({ search, ...page }: HandlerInput<RoleContract["list"]>, { signal }: HandlerContext) {
    const query = listQuery({ ...page, filterBy: assignableFilter(search) });

    return http.get(`/roles?${query}`, { signal, schema: roleListEnvelope });
  }

  get({ id, accessScope }: HandlerInput<RoleContract["get"]>, { signal }: HandlerContext) {
    return http.get(inAccessScope(`/roles/${encodeURIComponent(id)}`, accessScope), {
      signal,
      schema: roleDetailEnvelope,
    });
  }

  create({ accessScope, ...body }: HandlerInput<RoleContract["create"]>, { signal }: HandlerContext) {
    return http.post(inAccessScope("/roles", accessScope), { signal, schema: accessCreationEnvelope, body });
  }

  update({ id, accessScope, ...body }: HandlerInput<RoleContract["update"]>, { signal }: HandlerContext) {
    return http.patch(inAccessScope(`/roles/${encodeURIComponent(id)}`, accessScope), {
      signal,
      schema: accessMutationEnvelope,
      body,
    });
  }

  delete({ id, accessScope }: HandlerInput<RoleContract["delete"]>, { signal }: HandlerContext) {
    return http.delete(inAccessScope(`/roles/${encodeURIComponent(id)}`, accessScope), {
      signal,
      schema: accessMutationEnvelope,
    });
  }
}

/** Statement operations: search and creation. */
export class Statements implements ContractHandler<typeof statementsContract> {
  list({ search, ...page }: HandlerInput<(typeof statementsContract)["list"]>, { signal }: HandlerContext) {
    const query = listQuery({ ...page, filterBy: statementFilter(search) });

    return http.get(`/statements?${query}`, { signal, schema: statementListEnvelope });
  }

  create({ accessScope, ...body }: HandlerInput<(typeof statementsContract)["create"]>, { signal }: HandlerContext) {
    return http.post(inAccessScope("/statements", accessScope), { signal, schema: statementCreationEnvelope, body });
  }
}

type PlaygroundContract = typeof statementPlaygroundContract;

/** Tests of draft Statements, and creation of a tested draft. */
export class StatementPlayground implements ContractHandler<PlaygroundContract> {
  operations({ organizationId }: HandlerInput<PlaygroundContract["operations"]>, { signal }: HandlerContext) {
    return http.get(
      inAccessScope("/statement-playground/operations", organizationId ? { organizationId } : undefined),
      {
        signal,
        schema: playgroundOperationsEnvelope,
      },
    );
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
