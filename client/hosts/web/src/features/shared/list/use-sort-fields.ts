"use client";

import type { LanguageContext } from "@taskmigo/protocol";
import type { SortFieldsModel } from "@taskmigo/ui/DataTable";
import { useLanguageSchema } from "#/features/shared/language/use-language-schema.ts";

/** The sortable fields of a server query schema, labelled with their path and value type. */
export function useSchemaSortFields(context: LanguageContext, enabled = true): SortFieldsModel {
  const schema = useLanguageSchema(context, enabled);

  if (schema.isError || schema.data === null) {
    return { fields: [], state: "unavailable", retry: () => void schema.refetch() };
  }

  const ready = schema.isSuccess && !schema.isFetching;

  const fields = schema.isSuccess
    ? (schema.data?.fields ?? [])
        .filter((field) => field.sortable)
        .map((field) => ({ id: field.path, label: field.path + " · " + field.valueType }))
    : [];

  return { fields, state: ready ? "ready" : "loading", retry: () => void schema.refetch() };
}
