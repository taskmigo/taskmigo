import {
  userListEnvelope,
  userCreationEnvelope,
  userDeletionEnvelope,
  groupListEnvelope,
  type HandlerInput,
  type usersContract,
  type groupsContract,
} from "@taskmigo/protocol";
import type { ContractHandler, HandlerContext } from "#/contract-handler.ts";
import { http } from "#/transport/http/index.ts";
import { pageQuery } from "#/modules/page-query.ts";
import { assignableFilter, userFilter, userSortQuery } from "./identity-query.ts";

type UserContract = typeof usersContract;

/** People operations: search, registration and deletion. */
export class Users implements ContractHandler<UserContract> {
  list(input: HandlerInput<UserContract["list"]>, { signal }: HandlerContext) {
    const query = new URLSearchParams(pageQuery(input));
    for (const sort of userSortQuery(input.sorts)) {
      query.append("sortBy", sort);
    }
    const filterBy = userFilter(input);
    if (filterBy) {
      query.set("filterBy", filterBy);
    }

    return http.get(`/users?${query}`, { signal, schema: userListEnvelope });
  }

  create(input: HandlerInput<UserContract["create"]>, { signal }: HandlerContext) {
    return http.post("/users", { signal, schema: userCreationEnvelope, body: input });
  }

  delete({ id }: HandlerInput<UserContract["delete"]>, { signal }: HandlerContext) {
    return http.delete(`/users/${encodeURIComponent(id)}`, { signal, schema: userDeletionEnvelope });
  }
}

/** Group list used by People registration. */
export class Groups implements ContractHandler<typeof groupsContract> {
  list(input: HandlerInput<(typeof groupsContract)["list"]>, { signal }: HandlerContext) {
    const query = new URLSearchParams(pageQuery(input));
    const filterBy = assignableFilter(input.search);
    if (filterBy) {
      query.set("filterBy", filterBy);
    }

    return http.get(`/groups?${query}`, { signal, schema: groupListEnvelope });
  }
}
