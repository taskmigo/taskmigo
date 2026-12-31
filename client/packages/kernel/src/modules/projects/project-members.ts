import {
  accessMutationEnvelope,
  foundProjectMemberEnvelope,
  projectMemberEnvelope,
  projectMemberListEnvelope,
  projectMembershipEnvelope,
  projectRepresentationEnvelope,
  type HandlerInput,
  type projectMembersContract,
} from "@taskmigo/protocol";
import type { ContractHandler, HandlerContext } from "#/contract-handler.ts";
import { personFilter } from "#/modules/identity/identity-query.ts";
import { inAccessScope, listQuery } from "#/modules/page-query.ts";
import { http } from "#/transport/http/index.ts";

type Contract = typeof projectMembersContract;
type Input<M extends keyof Contract> = HandlerInput<Contract[M]>;

const byUsername = [{ field: "username", direction: "asc" }] as const;

const member = (userId: string): `/${string}` => `/project-members/${encodeURIComponent(userId)}`;

const membership = (userId: string, recordId: string): `/${string}` =>
  `${member(userId)}/memberships/${encodeURIComponent(recordId)}`;

const representation = (userId: string, recordId: string): `/${string}` =>
  `${member(userId)}/representations/${encodeURIComponent(recordId)}`;

/** The members of a Project. A membership gives no access. */
export class ProjectMembers implements ContractHandler<Contract> {
  list({ search, ...page }: Input<"list">, { signal }: HandlerContext) {
    const query = listQuery({ ...page, sorts: byUsername, filterBy: personFilter(search) });

    return http.get(`/project-members?${query}`, { signal, schema: projectMemberListEnvelope });
  }

  get({ userId, accessScope }: Input<"get">, { signal }: HandlerContext) {
    return http.get(inAccessScope(member(userId), accessScope), { signal, schema: projectMemberEnvelope });
  }

  lookup({ username, accessScope }: Input<"lookup">, { signal }: HandlerContext) {
    const path: `/${string}` = `/project-members-lookup?${new URLSearchParams({ username })}`;

    return http.get(inAccessScope(path, accessScope), { signal, schema: foundProjectMemberEnvelope });
  }

  addMembership({ userId, accessScope, ...body }: Input<"addMembership">, { signal }: HandlerContext) {
    const path = inAccessScope(`${member(userId)}/memberships`, accessScope);

    return http.post(path, { signal, schema: projectMembershipEnvelope, body });
  }

  updateMembership({ userId, recordId, accessScope, ...body }: Input<"updateMembership">, { signal }: HandlerContext) {
    const path = inAccessScope(membership(userId, recordId), accessScope);

    return http.patch(path, { signal, schema: projectMembershipEnvelope, body });
  }

  removeMembership({ userId, recordId, accessScope }: Input<"removeMembership">, { signal }: HandlerContext) {
    const path = inAccessScope(membership(userId, recordId), accessScope);

    return http.delete(path, { signal, schema: accessMutationEnvelope });
  }

  addRepresentation({ userId, accessScope, ...body }: Input<"addRepresentation">, { signal }: HandlerContext) {
    const path = inAccessScope(`${member(userId)}/representations`, accessScope);

    return http.post(path, { signal, schema: projectRepresentationEnvelope, body });
  }

  updateRepresentation(
    { userId, recordId, accessScope, ...body }: Input<"updateRepresentation">,
    { signal }: HandlerContext,
  ) {
    const path = inAccessScope(representation(userId, recordId), accessScope);

    return http.patch(path, { signal, schema: projectRepresentationEnvelope, body });
  }

  removeRepresentation({ userId, recordId, accessScope }: Input<"removeRepresentation">, { signal }: HandlerContext) {
    const path = inAccessScope(representation(userId, recordId), accessScope);

    return http.delete(path, { signal, schema: accessMutationEnvelope });
  }
}
