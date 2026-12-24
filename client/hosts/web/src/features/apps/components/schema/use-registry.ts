"use client";

import { useQuery } from "@tanstack/react-query";
import { useSDK } from "@taskmigo/sdk-react";
import { z } from "zod";
import type { DataSource } from "../../definition.ts";
import { readRows } from "../../operations.ts";
import { registeredField } from "./schema-draft.ts";

/** Reads the fields that a schema can have. */
export function useRegistry({ operation, input }: DataSource) {
  const sdk = useSDK();

  return useQuery({
    queryKey: ["apps", operation, "registry", input ?? {}],
    gcTime: 0,
    queryFn: async ({ signal }) => {
      const { rows } = await readRows(sdk, { operation, input }, signal);

      return z.array(registeredField).parse(rows);
    },
  });
}
