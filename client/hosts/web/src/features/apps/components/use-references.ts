"use client";

import { useQueries } from "@tanstack/react-query";
import { useSDK } from "@taskmigo/sdk-react";
import { readRows, type AppRecord } from "../operations.ts";
import type { Reference } from "./table-schema.ts";

/** The records that values name by id: by the field of the value, then by id. */
export type References = ReadonlyMap<string, ReadonlyMap<string, AppRecord>>;

/** Reads the records that some values name by id. Nothing waits for them. */
export function useReferences(columns: readonly { field: string; reference?: Reference | undefined }[]): References {
  const sdk = useSDK();
  const referring = columns.flatMap(({ field, reference }) => (reference ? [{ field, source: reference.data }] : []));

  return useQueries({
    queries: referring.map(({ source: { operation, input } }) => ({
      queryKey: ["apps", operation, input ?? {}],
      gcTime: 0,
      queryFn: ({ signal }: { signal: AbortSignal }) => readRows(sdk, { operation, input }, signal),
    })),
    combine: (results) =>
      new Map(
        referring.map(({ field }, index) => [
          field,
          new Map((results[index]?.data?.rows ?? []).map((record) => [String(record["id"]), record])),
        ]),
      ),
  });
}
