import {
  accessMutationEnvelope,
  affiliationEnvelope,
  foundPersonEnvelope,
  organizationPersonEnvelope,
  organizationPersonListEnvelope,
  type HandlerInput,
  type organizationPeopleContract,
} from "@taskmigo/protocol";
import type { ContractHandler, HandlerContext } from "#/contract-handler.ts";
import { http } from "#/transport/http/index.ts";
import { inAccessScope, listQuery } from "#/modules/page-query.ts";
import { personFilter } from "./identity-query.ts";

type PeopleContract = typeof organizationPeopleContract;
type Input<M extends keyof PeopleContract> = HandlerInput<PeopleContract[M]>;

const byUsername = [{ field: "username", direction: "asc" }] as const;

const person = (userId: string): `/${string}` => `/organization-people/${encodeURIComponent(userId)}`;

/** The people of an Organization, with their memberships and engagements. */
export class OrganizationPeople implements ContractHandler<PeopleContract> {
  list({ search, ...page }: Input<"list">, { signal }: HandlerContext) {
    const query = listQuery({ ...page, sorts: byUsername, filterBy: personFilter(search) });

    return http.get(`/organization-people?${query}`, { signal, schema: organizationPersonListEnvelope });
  }

  get({ userId, accessScope }: Input<"get">, { signal }: HandlerContext) {
    return http.get(inAccessScope(person(userId), accessScope), { signal, schema: organizationPersonEnvelope });
  }

  lookup({ username, accessScope }: Input<"lookup">, { signal }: HandlerContext) {
    const path: `/${string}` = `/organization-people-lookup?${new URLSearchParams({ username })}`;

    return http.get(inAccessScope(path, accessScope), { signal, schema: foundPersonEnvelope });
  }

  addMembership({ userId, accessScope, ...body }: Input<"addMembership">, { signal }: HandlerContext) {
    const path = inAccessScope(`${person(userId)}/memberships`, accessScope);

    return http.post(path, { signal, schema: affiliationEnvelope, body });
  }

  updateMembership({ userId, recordId, accessScope, ...body }: Input<"updateMembership">, { signal }: HandlerContext) {
    const path = inAccessScope(`${person(userId)}/memberships/${encodeURIComponent(recordId)}`, accessScope);

    return http.patch(path, { signal, schema: affiliationEnvelope, body });
  }

  removeMembership({ userId, recordId, accessScope }: Input<"removeMembership">, { signal }: HandlerContext) {
    const path = inAccessScope(`${person(userId)}/memberships/${encodeURIComponent(recordId)}`, accessScope);

    return http.delete(path, { signal, schema: accessMutationEnvelope });
  }

  addEngagement({ userId, accessScope, ...body }: Input<"addEngagement">, { signal }: HandlerContext) {
    const path = inAccessScope(`${person(userId)}/engagements`, accessScope);

    return http.post(path, { signal, schema: affiliationEnvelope, body });
  }

  updateEngagement({ userId, recordId, accessScope, ...body }: Input<"updateEngagement">, { signal }: HandlerContext) {
    const path = inAccessScope(`${person(userId)}/engagements/${encodeURIComponent(recordId)}`, accessScope);

    return http.patch(path, { signal, schema: affiliationEnvelope, body });
  }

  removeEngagement({ userId, recordId, accessScope }: Input<"removeEngagement">, { signal }: HandlerContext) {
    const path = inAccessScope(`${person(userId)}/engagements/${encodeURIComponent(recordId)}`, accessScope);

    return http.delete(path, { signal, schema: accessMutationEnvelope });
  }
}
