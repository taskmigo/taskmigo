import type { paths } from "./generated.js";

/** Shared types for deterministic scenario fixtures, derived from the committed API contract. */
export type TicketListResponse = paths["/api/v0/tickets"]["get"]["responses"][200]["content"]["application/json"];
