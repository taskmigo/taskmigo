import {
  userListEnvelope,
  groupListEnvelope,
  type OffsetPage,
  type usersContract,
  type groupsContract,
} from "@taskmigo/protocol";
import type { ContractHandler, HandlerContext } from "#/contract-handler.ts";
import { http } from "#/transport/http/index.ts";
import { pageQuery } from "#/modules/page-query.ts";

/** Existing authorized users read operations. */
export class Users implements ContractHandler<typeof usersContract> {
  list(input: OffsetPage, { signal }: HandlerContext) {
    return http.get(`/users?${pageQuery(input)}`, { signal, schema: userListEnvelope });
  }
}

/** Existing authorized groups read operations. */
export class Groups implements ContractHandler<typeof groupsContract> {
  list(input: OffsetPage, { signal }: HandlerContext) {
    return http.get(`/groups?${pageQuery(input)}`, { signal, schema: groupListEnvelope });
  }
}
