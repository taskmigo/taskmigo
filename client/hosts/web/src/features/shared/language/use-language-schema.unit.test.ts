import { QueryClient } from "@tanstack/react-query";
import { expect, test } from "vitest";
import { cachedLanguageSchema, denyLanguageSchema } from "./use-language-schema";
import { Features } from "../../../../../../test/tags";

test(
  "denial removes shared metadata until an authorized refresh succeeds",
  { tags: [Features.Access, Features.Search] },
  async () => {
    const client = new QueryClient();
    const key = ["languageSchema", 1, "tickets.list"] as const;
    const otherKey = ["languageSchema", 2, "tickets.list"] as const;
    const schema = { revision: "a".repeat(64), fields: [] };

    try {
      client.setQueryData(key, schema);
      client.setQueryData(otherKey, schema);

      await denyLanguageSchema(client, key);

      expect(client.getQueryData(key)).toBeNull();
      expect(client.getQueryState(key)?.isInvalidated).toBe(true);
      expect(cachedLanguageSchema(client, key)).toBeUndefined();
      expect(cachedLanguageSchema(client, otherKey)).toEqual(schema);

      await client.query({ queryKey: key, queryFn: () => Promise.resolve({ ...schema }) });

      expect(cachedLanguageSchema(client, key)).toEqual(schema);
      expect(cachedLanguageSchema(client, key)).not.toBe(schema);
    } finally {
      client.clear();
    }
  },
);

test(
  "denial cancels an in-flight schema refresh before clearing its metadata",
  { tags: [Features.Access, Features.Search] },
  async () => {
    const client = new QueryClient();
    const key = ["languageSchema", 1, "tickets.list"] as const;
    const schema = { revision: "b".repeat(64), fields: [] };
    const response = Promise.withResolvers<typeof schema>();

    try {
      client.setQueryData(key, schema);
      const refresh = client.query({ queryKey: key, staleTime: 0, queryFn: () => response.promise }).catch(() => {});

      await denyLanguageSchema(client, key);
      response.resolve(schema);
      await refresh;

      expect(client.getQueryData(key)).toBeNull();
      expect(cachedLanguageSchema(client, key)).toBeUndefined();
    } finally {
      client.clear();
    }
  },
);
