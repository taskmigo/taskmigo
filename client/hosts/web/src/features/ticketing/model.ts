import type { z } from "zod";
import type { templateField } from "@taskmigo/protocol";

export { ticket, ticketType, templateField, type Ticket, type TicketType } from "@taskmigo/protocol";

/** The installed Task template declares description as a STRING custom field. */
export function isMarkdownDescription(field: z.infer<typeof templateField>) {
  return field.key === "description" && field.dataType === "STRING";
}
