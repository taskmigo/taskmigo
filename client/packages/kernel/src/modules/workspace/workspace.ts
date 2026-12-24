import {
  workspaceProbeEnvelope,
  type HandlerInput,
  type WorkspaceDestination,
  type workspaceContract,
} from "@taskmigo/protocol";
import type { ContractHandler, HandlerContext } from "#/contract-handler.ts";
import { http } from "#/transport/http/index.ts";

const paths = {
  tickets: "/tickets?pageSize=1",
  users: "/users?pageSize=1",
  groups: "/groups?pageSize=1",
  ticketTypes: "/ticket-types",
  ticketFields: "/ticket-fields",
  roles: "/roles?pageSize=1",
  statements: "/statements?pageSize=1",
  configuration: "/configuration",
  aclLogs: "/acl-logs?pageSize=1",
  audit: "/audit/user/logs?pageSize=1",
} as const satisfies Record<WorkspaceDestination, `/${string}`>;

/** Discover readable destinations without interpreting backend authorization policy. */
export class Workspace implements ContractHandler<typeof workspaceContract> {
  canRead({ destination }: HandlerInput<typeof workspaceContract.canRead>, { signal }: HandlerContext) {
    return http.get(paths[destination], { signal, schema: workspaceProbeEnvelope });
  }
}
