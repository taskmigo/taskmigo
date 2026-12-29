"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSDK } from "@taskmigo/sdk-react";
import { unwrapSdkResult } from "#/internal/shared/resources/sdk-result.ts";
import { deleteEach } from "#/features/shared/list/delete-each.ts";
import { creationBody, updateBody, type AccessResourceValues } from "./access-resource-form.ts";
import { readAccessResource, type AccessResourceKind } from "./access-resource.ts";

/** Never reuses a cached Group or Role: its access can change between visits. */
export function useAccessResource(kind: AccessResourceKind, id: string) {
  const sdk = useSDK();

  return useQuery({
    queryKey: [kind, id],
    gcTime: 0,
    retry: false,
    queryFn: ({ signal }) => readAccessResource(sdk, kind, id, signal),
  });
}

export function useCreateAccessResource(kind: AccessResourceKind) {
  const client = useQueryClient();
  const sdk = useSDK();

  return useMutation({
    mutationFn: async (values: AccessResourceValues) => {
      const { profile, groupIds, roleIds, statementIds } = creationBody(values);

      return unwrapSdkResult(
        kind === "groups"
          ? await sdk.groups.create({ ...profile, ...groupIds, ...roleIds })
          : await sdk.roles.create({ ...profile, ...roleIds, ...statementIds }),
      );
    },
    onSuccess: () => client.invalidateQueries({ queryKey: [kind] }),
  });
}

/** Saves the changes, then drops every cached read of the kind so details and lists show the new values. */
export function useUpdateAccessResource(kind: AccessResourceKind, id: string, original: AccessResourceValues) {
  const client = useQueryClient();
  const sdk = useSDK();

  return useMutation({
    mutationFn: async (values: AccessResourceValues) => {
      const { profile, groupIds, roleIds, statementIds } = updateBody(original, values);

      return unwrapSdkResult(
        kind === "groups"
          ? await sdk.groups.update({ id, ...profile, ...groupIds, ...roleIds })
          : await sdk.roles.update({ id, ...profile, ...roleIds, ...statementIds }),
      );
    },
    onSuccess: () => client.invalidateQueries({ queryKey: [kind] }),
  });
}

/**
 * Deletion is not atomic: the mutation resolves with a report of what was and was not deleted.
 * `openId` names the Group or Role whose page deletes: reading it again would replace the page before the result is read.
 */
export function useDeleteAccessResources(kind: AccessResourceKind, openId?: string) {
  const client = useQueryClient();
  const sdk = useSDK();

  return useMutation({
    mutationFn: (ids: readonly string[]) => {
      // Each deletion rebuilds the whole hierarchy on the server, so they run one after another.
      let previous: Promise<unknown> = Promise.resolve();

      return deleteEach(ids, (id) => {
        const deletion = previous.then(async () => {
          unwrapSdkResult(await sdk[kind].delete({ id }));
        });

        previous = deletion.catch(() => {});

        return deletion;
      });
    },
    onSettled: () =>
      client.invalidateQueries({ queryKey: [kind], predicate: ({ queryKey }) => queryKey[1] !== openId }),
  });
}
