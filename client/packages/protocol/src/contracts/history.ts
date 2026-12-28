import { z } from "zod";
import { resourceEnvelope } from "#/contracts/resource.ts";

const historyChange = z.object({
  field: z.string(),
  before: z.unknown().nullish(),
  after: z.unknown().nullish(),
  sensitive: z.boolean(),
});

export const historyEvent = z.object({
  id: z.string(),
  operation: z.enum(["CREATE", "UPDATE", "DELETE"]),
  actor: z.object({ id: z.string(), username: z.string(), type: z.string() }),
  occurredAt: z.iso.datetime({ offset: true }),
  changes: z.array(historyChange),
});

/** One audited change in the history of a single object. */
export type HistoryEvent = z.infer<typeof historyEvent>;
export type HistoryChange = z.infer<typeof historyChange>;
export const historyEnvelope = resourceEnvelope(z.array(historyEvent));
