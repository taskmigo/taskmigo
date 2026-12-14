"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSDK } from "@taskmigo/sdk-react";
import { useSessionFailure } from "#/internal/runtime/session/session-recovery.ts";
import { WorkspaceRequestError } from "#/internal/shared/resources/workspace-api.ts";
import type { FieldDataType, FieldDetails } from "./ticket-field-management-model";

const endpoint = "ticket-fields";
const listKey = [endpoint] as const;
const detailKey = (id: string) => [endpoint, id] as const;
// Registry authorization is rechecked when returning to an unobserved resource.
const queryPolicy = { gcTime: 0 } as const;

function unwrap<T>(result: { ok: true; value: T } | { ok: false; status: number }): T {
  if (!result.ok) {
    throw new WorkspaceRequestError(result.status);
  }

  return result.value;
}

export function useTicketFields() {
  const sdk = useSDK();

  const query = useQuery({
    queryKey: listKey,
    ...queryPolicy,
    queryFn: async ({ signal }) => unwrap(await sdk.ticketFields.list({ signal })),
  });

  useSessionFailure(query.error);

  return query;
}

export function useTicketField(id: string) {
  const sdk = useSDK();

  const query = useQuery({
    queryKey: detailKey(id),
    ...queryPolicy,
    queryFn: async ({ signal }) => {
      const field = unwrap(await sdk.ticketFields.get({ id }, { signal }));
      if (field.id !== id) {
        throw new Error("Unexpected Ticket Field identity.");
      }

      return field;
    },
  });

  useSessionFailure(query.error);

  return query;
}

export function useCreateTicketField() {
  const client = useQueryClient();
  const sdk = useSDK();

  const mutation = useMutation({
    mutationFn: async (input: { key: string; label: string; dataType: FieldDataType }) =>
      unwrap(await sdk.ticketFields.create(input)),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: listKey, exact: true });
    },
  });

  useSessionFailure(mutation.error);

  return mutation;
}

export function useRenameTicketField(saved: FieldDetails) {
  const client = useQueryClient();
  const sdk = useSDK();

  const mutation = useMutation({
    mutationFn: async (label: string) => {
      const updated = unwrap(await sdk.ticketFields.rename({ id: saved.id, label }));
      if (updated.id !== saved.id || updated.key !== saved.key || updated.dataType !== saved.dataType) {
        throw new Error("Unexpected Ticket Field identity.");
      }

      return updated;
    },
    onMutate: async () => {
      await client.cancelQueries({ queryKey: detailKey(saved.id), exact: true });
    },
    onSuccess: async (updated) => {
      client.setQueryData(detailKey(saved.id), updated);
      await client.invalidateQueries({ queryKey: listKey, exact: true });
    },
  });

  useSessionFailure(mutation.error);

  return mutation;
}

export function useArchiveTicketField(saved: FieldDetails) {
  const client = useQueryClient();
  const sdk = useSDK();

  const mutation = useMutation({
    mutationFn: async () => {
      const updated = unwrap(await sdk.ticketFields.archive({ id: saved.id }));
      if (
        updated.id !== saved.id ||
        updated.key !== saved.key ||
        updated.dataType !== saved.dataType ||
        updated.status !== "ARCHIVED"
      ) {
        throw new Error("Unexpected Ticket Field identity or status.");
      }

      return updated;
    },
    onMutate: async () => {
      await client.cancelQueries({ queryKey: detailKey(saved.id), exact: true });
    },
    onSuccess: async (updated) => {
      client.setQueryData(detailKey(saved.id), updated);
      await client.invalidateQueries({ queryKey: listKey, exact: true });
    },
  });

  useSessionFailure(mutation.error);

  return mutation;
}
