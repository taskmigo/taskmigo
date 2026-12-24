import { z } from "zod";
import { defineService } from "#/define-service.ts";
import { httpResult, resourceEnvelope } from "#/contracts/resource.ts";

// Codes stay open so that a client ignores an app it does not know yet.
export const appListEnvelope = resourceEnvelope(
  z.array(
    z.object({
      code: z.string(),
      links: z.array(
        z.object({
          label: z.string(),
          description: z.string().nullish(),
          path: z.string(),
          group: z.string(),
          icon: z.string(),
        }),
      ),
    }),
  ),
);

/** A page of an app in the navigation, with its texts in the requested language. */
export type AppLink = z.infer<typeof appListEnvelope>["data"][number]["links"][number];

/** A page of an app. The web host reads it while it renders the page; the definition is checked against the catalog. */
export const appPageEnvelope = resourceEnvelope(
  z.object({
    app: z.string(),
    version: z.string(),
    id: z.string(),
    title: z.string(),
    parents: z.array(z.object({ title: z.string(), path: z.string() })),
    pages: z.record(z.string(), z.string()),
    params: z.record(z.string(), z.string()),
    operations: z.array(z.string()),
    definition: z.record(z.string(), z.unknown()),
    messages: z.record(z.string(), z.unknown()),
  }),
);

export type AppPage = z.infer<typeof appPageEnvelope>["data"];

export const appsContract = defineService({
  list: { input: z.object({ locale: z.string() }), output: httpResult(appListEnvelope) },
});
