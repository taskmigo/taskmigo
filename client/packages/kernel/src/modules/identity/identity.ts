import {
  userListEnvelope,
  userDetailEnvelope,
  effectiveStatementsEnvelope,
  userCreationEnvelope,
  userDeletionEnvelope,
  userUpdateEnvelope,
  accessCreationEnvelope,
  accessMutationEnvelope,
  grantHolderListEnvelope,
  grantsDetailEnvelope,
  groupDetailEnvelope,
  groupListEnvelope,
  type HandlerInput,
  type grantsContract,
  type usersContract,
  type groupsContract,
} from "@taskmigo/protocol";
import type { ContractHandler, HandlerContext } from "#/contract-handler.ts";
import { http } from "#/transport/http/index.ts";
import { inAccessScope, listQuery } from "#/modules/page-query.ts";
import { assignableFilter, literal, personFilter, userFilter } from "./identity-query.ts";

type UserContract = typeof usersContract;

/** People operations: search, details, effective Statements, registration, update and deletion. */
export class Users implements ContractHandler<UserContract> {
  list(input: HandlerInput<UserContract["list"]>, { signal }: HandlerContext) {
    return http.get(`/users?${listQuery({ ...input, filterBy: userFilter(input) })}`, {
      signal,
      schema: userListEnvelope,
    });
  }

  get({ id }: HandlerInput<UserContract["get"]>, { signal }: HandlerContext) {
    return http.get(`/users/${encodeURIComponent(id)}`, { signal, schema: userDetailEnvelope });
  }

  effectiveStatements({ id }: HandlerInput<UserContract["effectiveStatements"]>, { signal }: HandlerContext) {
    return http.get(`/users/${encodeURIComponent(id)}/effective-statements`, {
      signal,
      schema: effectiveStatementsEnvelope,
    });
  }

  create(input: HandlerInput<UserContract["create"]>, { signal }: HandlerContext) {
    return http.post("/users", { signal, schema: userCreationEnvelope, body: input });
  }

  update({ id, ...changes }: HandlerInput<UserContract["update"]>, { signal }: HandlerContext) {
    return http.patch(`/users/${encodeURIComponent(id)}`, { signal, schema: userUpdateEnvelope, body: changes });
  }

  passwordPermission({ id }: HandlerInput<UserContract["passwordPermission"]>, { signal }: HandlerContext) {
    return http.get(`/users/${encodeURIComponent(id)}/password`, { signal, schema: userUpdateEnvelope });
  }

  setPassword({ id, ...body }: HandlerInput<UserContract["setPassword"]>, { signal }: HandlerContext) {
    return http.post(`/users/${encodeURIComponent(id)}/password`, { signal, schema: userUpdateEnvelope, body });
  }

  setManagingOrganization(
    { id, ...body }: HandlerInput<UserContract["setManagingOrganization"]>,
    { signal }: HandlerContext,
  ) {
    return http.put(`/users/${encodeURIComponent(id)}/managing-organization`, {
      signal,
      schema: userUpdateEnvelope,
      body,
    });
  }

  delete({ id }: HandlerInput<UserContract["delete"]>, { signal }: HandlerContext) {
    return http.delete(`/users/${encodeURIComponent(id)}`, { signal, schema: userDeletionEnvelope });
  }
}

type GroupContract = typeof groupsContract;

/** Group operations: search, details, creation, update and deletion. */
export class Groups implements ContractHandler<GroupContract> {
  list({ search, managed, ...page }: HandlerInput<GroupContract["list"]>, { signal }: HandlerContext) {
    const filterBy = managed ? "object.managed == true" : assignableFilter(search);
    const query = listQuery({ ...page, filterBy });

    return http.get(`/groups?${query}`, { signal, schema: groupListEnvelope });
  }

  get({ id, accessScope }: HandlerInput<GroupContract["get"]>, { signal }: HandlerContext) {
    return http.get(inAccessScope(`/groups/${encodeURIComponent(id)}`, accessScope), {
      signal,
      schema: groupDetailEnvelope,
    });
  }

  create({ accessScope, ...body }: HandlerInput<GroupContract["create"]>, { signal }: HandlerContext) {
    return http.post(inAccessScope("/groups", accessScope), { signal, schema: accessCreationEnvelope, body });
  }

  update({ id, accessScope, ...body }: HandlerInput<GroupContract["update"]>, { signal }: HandlerContext) {
    return http.patch(inAccessScope(`/groups/${encodeURIComponent(id)}`, accessScope), {
      signal,
      schema: accessMutationEnvelope,
      body,
    });
  }

  delete({ id, accessScope }: HandlerInput<GroupContract["delete"]>, { signal }: HandlerContext) {
    return http.delete(inAccessScope(`/groups/${encodeURIComponent(id)}`, accessScope), {
      signal,
      schema: accessMutationEnvelope,
    });
  }
}

type GrantContract = typeof grantsContract;

const byUsername = [{ field: "username", direction: "asc" }] as const;

/** What people have in an Organization or a Project. */
export class Grants implements ContractHandler<GrantContract> {
  list({ search, userId, ...page }: HandlerInput<GrantContract["list"]>, { signal }: HandlerContext) {
    const filterBy = userId ? `object.id == ${literal(userId)}` : personFilter(search);
    const query = listQuery({ ...page, sorts: byUsername, filterBy });

    return http.get(`/grants/users?${query}`, { signal, schema: grantHolderListEnvelope });
  }

  get({ userId, accessScope }: HandlerInput<GrantContract["get"]>, { signal }: HandlerContext) {
    return http.get(inAccessScope(`/grants/users/${encodeURIComponent(userId)}`, accessScope), {
      signal,
      schema: grantsDetailEnvelope,
    });
  }

  update({ userId, accessScope, ...body }: HandlerInput<GrantContract["update"]>, { signal }: HandlerContext) {
    return http.patch(inAccessScope(`/grants/users/${encodeURIComponent(userId)}`, accessScope), {
      signal,
      schema: accessMutationEnvelope,
      body,
    });
  }
}
