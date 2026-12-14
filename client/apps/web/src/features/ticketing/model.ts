import { z } from "zod";

export const ticket = z.object({
  id: z.string(),
  ticketTypeId: z.string(),
  title: z.string(),
  status: z.string(),
  updatedAt: z.iso.datetime({ offset: true }),
  customFields: z.record(z.string(), z.unknown()).optional(),
});

export const templateField = z.object({
  key: z.string(),
  label: z.string(),
  dataType: z.enum(["STRING", "NUMBER", "BOOLEAN", "DATE", "DATETIME", "UUID", "ENUM"]),
  required: z.boolean(),
  constraints: z.record(z.string(), z.unknown()).optional(),
});

const appearanceString = z
  .unknown()
  .transform((value) => (typeof value === "string" ? value : undefined))
  .optional();

export const ticketType = z.object({
  id: z.string(),
  name: z.string(),
  status: z.string(),
  color: appearanceString,
  icon: appearanceString,
  currentTemplate: z.object({ id: z.string(), fields: z.array(templateField) }).nullish(),
});

export type Ticket = z.infer<typeof ticket>;
export type TicketType = z.infer<typeof ticketType>;

/** The installed Task template declares description as a STRING custom field. */
export function isMarkdownDescription(field: z.infer<typeof templateField>) {
  return field.key === "description" && field.dataType === "STRING";
}
