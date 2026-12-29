import type * as models from "#/generated/models.ts";

/** The contract marks the fields of an answer as optional, although the server sends them. */
type Complete<Value> = Value extends (infer Item)[]
  ? Complete<Item>[]
  : Value extends object
    ? { [Key in keyof Value]-?: Complete<Value[Key]> }
    : Value;

/** The answer to creating a Ticket, a User or a Group. Creating a Field or a Type returns all of it. */
export interface Created {
  id: string;
}

export type Ticket = Complete<models.TicketInfo>;
export type TicketDetail = Complete<models.TicketDetail>;
export type TicketField = Complete<models.RegisteredTicketField>;
export type TicketTemplate = Complete<models.TicketTemplateVersion>;
export type TicketType = Complete<models.TicketTypeInfo>;
export type { CreateTicketFieldRequest, OffsetMeta } from "#/generated/models.ts";
