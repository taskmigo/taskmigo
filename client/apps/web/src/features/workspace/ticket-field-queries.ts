"use client";

import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { requestWorkspace, WorkspaceRequestError } from "./api";
import { fieldDetails, registeredFields, type FieldDataType, type FieldDetails } from "./ticket-field-management-model";

const endpoint = "ticket-fields";
const listKey = [endpoint] as const;
const detailKey = (id: string) => [endpoint, id] as const;
const detailPath = (id: string) => endpoint + "/" + encodeURIComponent(id);
const queryPolicy = {
  retry: false,
  gcTime: 0,
  refetchOnWindowFocus: false,
  refetchOnReconnect: false,
} as const;

function useSessionFailure(error: Error | null) {
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (error instanceof WorkspaceRequestError && error.status === 401) {
      router.replace("/api/auth/login?returnTo=" + encodeURIComponent(pathname));
    }
  }, [error, pathname, router]);
}

const listOptions = queryOptions({
  queryKey: listKey,
  ...queryPolicy,
  queryFn: async ({ signal }) => {
    const result = await requestWorkspace(endpoint, { signal });

    return { ...result, data: registeredFields.parse(result.data) };
  },
});

export function useTicketFields() {
  const query = useQuery(listOptions);
  useSessionFailure(query.error);

  return query;
}

export function useTicketField(id: string) {
  const query = useQuery({
    queryKey: detailKey(id),
    ...queryPolicy,
    queryFn: async ({ signal }) => {
      const result = await requestWorkspace(detailPath(id), { signal });
      const field = fieldDetails.parse(result.data);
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

  const mutation = useMutation({
    retry: false,
    mutationFn: async (input: { key: string; label: string; dataType: FieldDataType }) => {
      const response = await requestWorkspace(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      });

      return fieldDetails.parse(response.data);
    },
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: listKey, exact: true });
    },
  });
  useSessionFailure(mutation.error);

  return mutation;
}

export function useRenameTicketField(saved: FieldDetails) {
  const client = useQueryClient();

  const mutation = useMutation({
    retry: false,
    mutationFn: async (label: string) => {
      const response = await requestWorkspace(detailPath(saved.id), {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ label }),
      });

      const updated = fieldDetails.parse(response.data);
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
