import type { AccessScope } from "@taskmigo/protocol";
import type { SdkClient } from "@taskmigo/sdk";
import { queryOptions } from "@tanstack/react-query";
import { unwrapSdkResult } from "#/internal/shared/resources/sdk-result.ts";

/** One member of a Project, as the page and its dialogs read them. */
export const projectMemberQuery = (sdk: SdkClient, accessScope: AccessScope, userId: string) =>
  queryOptions({
    queryKey: ["project-members", userId, "projectId" in accessScope ? accessScope.projectId : undefined],
    gcTime: 0,
    retry: false,
    queryFn: async ({ signal }) =>
      unwrapSdkResult(await sdk.projectMembers.get({ userId, accessScope }, { signal })).data,
  });
