"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useSDK } from "@taskmigo/sdk-react";
import { unwrapSdkResult } from "#/internal/shared/resources/sdk-result.ts";
import { deletePeople } from "./delete-people.ts";
import type { updateBody } from "./person-update.ts";
import type { registrationBody } from "./registration-form.ts";

const usersKey = ["users"] as const;

export function useCreatePerson() {
  const client = useQueryClient();
  const sdk = useSDK();

  return useMutation({
    mutationFn: async (input: ReturnType<typeof registrationBody>) => unwrapSdkResult(await sdk.users.create(input)),
    onSuccess: () => client.invalidateQueries({ queryKey: usersKey }),
  });
}

/** Deletion is not atomic: the mutation resolves with a report of what was and was not deleted. */
export function useDeletePeople() {
  const client = useQueryClient();
  const sdk = useSDK();

  return useMutation({
    mutationFn: (ids: readonly string[]) =>
      deletePeople(ids, async (id) => {
        const outcome = await sdk.users.delete({ id });

        return outcome.ok ? { ok: true } : { ok: false, status: outcome.status };
      }),
    onSettled: () => client.invalidateQueries({ queryKey: usersKey }),
  });
}

/** Saves a person's changes, then drops every cached read of people so details and lists show the new values. */
export function useUpdatePerson(id: string) {
  const client = useQueryClient();
  const sdk = useSDK();

  return useMutation({
    mutationFn: async (changes: ReturnType<typeof updateBody>) =>
      unwrapSdkResult(await sdk.users.update({ id, ...changes })),
    onSuccess: () => client.invalidateQueries({ queryKey: usersKey }),
  });
}
