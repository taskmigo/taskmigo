import type { OperationTypes, operations } from "../../../generated/client.operations.js";

/** Shared types for deterministic scenario fixtures, derived from the committed API contract. */
type TicketListOperation = {
  [Name in keyof typeof operations]: (typeof operations)[Name] extends {
    method: "GET";
    path: "/api/v0/tickets";
  }
    ? Name
    : never;
}[keyof typeof operations];

export type TicketListResponse = OperationTypes[TicketListOperation]["responsesByStatus"][200];
