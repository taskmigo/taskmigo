"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSDK } from "@taskmigo/sdk-react";
import type { LocalizedLabels } from "@taskmigo/protocol";
import { languageSchemaKey } from "#/features/shared/language/use-language-schema.ts";
import { unwrapSdkResult } from "#/internal/shared/resources/sdk-result.ts";
import type { FieldDataType, FieldDetails } from "./ticket-field-management-model";

const listKey = ["ticketFields"] as const;
const detailKey = (id: string) => [...listKey, id] as const;
// Registry authorization is rechecked when returning to an unobserved resource.
const queryPolicy = { gcTime: 0 } as const;

export function useTicketFields() {
  const sdk = useSDK();

  return useQuery({
    queryKey: listKey,
    ...queryPolicy,
    queryFn: async ({ signal }) => unwrapSdkResult(await sdk.ticketFields.list({}, { signal })),
  });
}

export function useTicketField(id: string) {
  const sdk = useSDK();

  return useQuery({
    queryKey: detailKey(id),
    ...queryPolicy,
    queryFn: async ({ signal }) => {
      const field = unwrapSdkResult(await sdk.ticketFields.get({ id }, { signal }));
      if (field.id !== id) {
        throw new Error("Unexpected Ticket Field identity.");
      }

      return field;
    },
  });
}

export function useCreateTicketField() {
  const client = useQueryClient();
  const sdk = useSDK();

  return useMutation({
    mutationFn: async (input: { key: string; labels: LocalizedLabels; dataType: FieldDataType }) =>
      unwrapSdkResult(await sdk.ticketFields.create(input)),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: listKey, exact: true });
      await client.invalidateQueries({ queryKey: languageSchemaKey("tickets.list", sdk.language), exact: true });
    },
  });
}

export function useUpdateFieldLabels(saved: FieldDetails) {
  const client = useQueryClient();
  const sdk = useSDK();

  return useMutation({
    mutationFn: async (labels: Record<string, string | null>) => {
      const updated = unwrapSdkResult(await sdk.ticketFields.updateLabels({ id: saved.id, labels }));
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
      await client.invalidateQueries({ queryKey: languageSchemaKey("tickets.list", sdk.language), exact: true });
    },
  });
}

export function useArchiveTicketField(saved: FieldDetails) {
  const client = useQueryClient();
  const sdk = useSDK();

  return useMutation({
    mutationFn: async () => {
      const updated = unwrapSdkResult(await sdk.ticketFields.archive({ id: saved.id }));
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
      await client.invalidateQueries({ queryKey: languageSchemaKey("tickets.list", sdk.language), exact: true });
    },
  });
}
